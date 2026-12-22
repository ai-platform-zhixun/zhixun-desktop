"""Create a new OOXML file with one bounded, verified office revision."""
import json
import posixpath
import re
import sys
from decimal import Decimal
from pathlib import Path
from zipfile import BadZipFile, ZipFile

from lxml import etree

W = "http://schemas.openxmlformats.org/wordprocessingml/2006/main"
P = "http://schemas.openxmlformats.org/presentationml/2006/main"
A = "http://schemas.openxmlformats.org/drawingml/2006/main"
S = "http://schemas.openxmlformats.org/spreadsheetml/2006/main"
R = "http://schemas.openxmlformats.org/officeDocument/2006/relationships"
XML_SPACE = "{http://www.w3.org/XML/1998/namespace}space"
MAX_INPUT = 32 * 1024 * 1024
MAX_EXPANDED = 160 * 1024 * 1024
WORKBOOK = "xl/workbook.xml"
FORMULA = f"{{{S}}}f"
VALUE = f"{{{S}}}v"


def tag(namespace, local):
    return f"{{{namespace}}}{local}"


def read_xml(archive, part):
    parser = etree.XMLParser(resolve_entities=False, no_network=True, remove_blank_text=False)
    return etree.fromstring(archive.read(part), parser)


def relation_part(archive, source, identity, expected):
    directory, leaf = posixpath.split(source)
    relations = read_xml(archive, posixpath.join(directory, "_rels", leaf + ".rels"))
    matches = [node for node in relations if node.get("Id") == identity]
    if len(matches) != 1 or matches[0].get("TargetMode") == "External":
        raise ValueError("The selected Office part is unavailable")
    target = matches[0].get("Target", "")
    result = posixpath.normpath(target.lstrip("/") if target.startswith("/") else posixpath.join(directory, target))
    if not result.startswith(expected) or not result.endswith(".xml"):
        raise ValueError("The Office relationship does not identify the selected part")
    return result


def text_style(node, namespace):
    run = node.getparent()
    props = run.find(tag(namespace, "rPr"))
    return b"" if props is None else etree.tostring(props, method="c14n")


def text_runs(paragraph, namespace):
    runs = []
    for child in paragraph:
        if child.tag == tag(namespace, "r"):
            for part in child:
                if part.tag == tag(namespace, "t"):
                    runs.append(part)
                elif part.tag != tag(namespace, "rPr"):
                    if runs:
                        yield runs
                        runs = []
        elif child.tag != tag(namespace, "pPr"):
            if runs:
                yield runs
                runs = []
    if runs:
        yield runs


def replace_text(root, namespace, before, after):
    if not isinstance(before, str) or not before or len(before) > 2000:
        raise ValueError("The original text must contain 1 to 2000 characters")
    if not isinstance(after, str) or len(after) > 10000 or any(value in after for value in "\r\n\t"):
        raise ValueError("Replacement must be ordinary inline text")
    if before == after:
        raise ValueError("The requested replacement would not change the text")
    matches = []
    for paragraph in root.iter(tag(namespace, "p")):
        for nodes in text_runs(paragraph, namespace):
            text = "".join(node.text or "" for node in nodes)
            start = text.find(before)
            if start >= 0:
                matches.append((nodes, start))
                if text.find(before, start + 1) >= 0:
                    raise ValueError("The selected text occurs more than once")
                if len(matches) > 1:
                    raise ValueError("The selected text occurs more than once")
    if not matches:
        raise ValueError("The selected text was not found as ordinary inline text")
    nodes, start = matches[0]
    end = start + len(before)
    cursor = 0
    selected = []
    for node in nodes:
        value = node.text or ""
        if start < cursor + len(value) and end > cursor:
            selected.append((node, value, max(0, start - cursor), min(len(value), end - cursor)))
        cursor += len(value)
    styles = {text_style(node, namespace) for node, _, _, _ in selected}
    if len(styles) != 1:
        raise ValueError("The selection crosses different text formatting")
    for index, (node, value, lower, upper) in enumerate(selected):
        node.text = value[:lower] + (after if index == 0 else "") + value[upper:]
        if node.text and (node.text[0].isspace() or node.text[-1].isspace()):
            node.set(XML_SPACE, "preserve")
    return {"before": before, "after": after}


def slide_part(archive, page):
    deck = "ppt/presentation.xml"
    slides = read_xml(archive, deck).find(tag(P, "sldIdLst"))
    if type(page) is not int or slides is None or not 1 <= page <= len(slides):
        raise ValueError("The slide number is outside the presentation")
    return relation_part(archive, deck, slides[page - 1].get(tag(R, "id")), "ppt/slides/")


def coordinates(cell):
    match = re.fullmatch(r"([A-Z]{1,3})([1-9]\d{0,6})", cell)
    if match is None:
        raise ValueError("Invalid cell address")
    column = 0
    for character in match[1]:
        column = column * 26 + ord(character) - ord("A") + 1
    row = int(match[2])
    if row > 1048576 or column > 16384:
        raise ValueError("Cell address outside Excel limits")
    return row, column


def worksheet_part(archive, requested):
    for sheet in workbook_sheets(archive):
        if sheet.get("name") == requested:
            return sheet_part(archive, sheet)
    raise ValueError("The selected worksheet was not found")


def workbook_sheets(archive):
    return read_xml(archive, WORKBOOK).findall(f"{tag(S, 'sheets')}/{tag(S, 'sheet')}")


def sheet_part(archive, sheet, *, worksheet_only=True):
    part = relation_part(archive, WORKBOOK, sheet.get(tag(R, "id")), "xl/")
    if part.startswith("xl/worksheets/"):
        return part
    if worksheet_only:
        raise ValueError("The selected part is not a worksheet")
    return None


def shared_strings(archive):
    if "xl/sharedStrings.xml" not in archive.namelist():
        return []
    return [
        "".join(text.text or "" for text in part.iter(tag(S, "t")))
        for part in read_xml(archive, "xl/sharedStrings.xml")
    ]


def worksheet_cells(root):
    return {cell.get("r"): cell for cell in root.findall(f"{tag(S, 'sheetData')}/{tag(S, 'row')}/{tag(S, 'c')}")}


def cell_value(cell, strings):
    formula = cell.find(tag(S, "f"))
    if formula is not None:
        return "=" + (formula.text or "")
    type_name = cell.get("t")
    value = cell.findtext(tag(S, "v"))
    if type_name == "inlineStr":
        return "".join(node.text or "" for node in cell.iter(tag(S, "t")))
    if value is None:
        return None
    if type_name == "s":
        return strings[int(value)]
    if type_name == "b":
        return value == "1"
    if type_name in ("str", "e", "d"):
        return value
    return json.loads(value)


def store_cell(cell, after):
    if cell.find(tag(S, "f")) is not None:
        if not isinstance(after, str) or not after.startswith("=") or len(after) < 2:
            raise ValueError("An existing formula must be replaced by a formula")
        formula = cell.find(tag(S, "f"))
        if formula.attrib:
            raise ValueError("Shared or array formulas require a dedicated edit")
        formula.text = after[1:]
        cached = cell.find(tag(S, "v"))
        if cached is not None:
            cell.remove(cached)
        cell.attrib.pop("t", None)
        return
    if isinstance(after, str) and after.startswith("="):
        raise ValueError("This edit cannot add a formula to a non-formula cell")
    for node in cell:
        if node.tag in (tag(S, "v"), tag(S, "is")):
            cell.remove(node)
    cell.attrib.pop("t", None)
    if after is None:
        return
    if type(after) is bool:
        cell.set("t", "b")
        etree.SubElement(cell, tag(S, "v")).text = "1" if after else "0"
    elif type(after) in (int, float):
        etree.SubElement(cell, tag(S, "v")).text = json.dumps(after, allow_nan=False)
    elif isinstance(after, str) and len(after) <= 32767:
        cell.set("t", "inlineStr")
        value = etree.SubElement(etree.SubElement(cell, tag(S, "is")), tag(S, "t"))
        value.set(XML_SPACE, "preserve")
        value.text = after
    else:
        raise ValueError("Unsupported cell value")


def update_cells(archive, root, plan):
    bounds = plan["range"].split(":")
    if len(bounds) not in (1, 2):
        raise ValueError("Use one rectangular cell range")
    top, left = coordinates(bounds[0])
    bottom, right = coordinates(bounds[-1])
    edits = plan["edits"]
    if not isinstance(edits, list) or not 1 <= len(edits) <= 200 or top > bottom or left > right:
        raise ValueError("Supply between 1 and 200 cell edits in the selected range")
    cells = worksheet_cells(root)
    if not cells:
        raise ValueError("The selected worksheet has no addressable cells")
    strings = shared_strings(archive)
    seen = set()
    changed = []
    for edit in edits:
        addr = edit["cell"]
        row, column = coordinates(addr)
        if not (top <= row <= bottom and left <= column <= right) or addr in seen:
            raise ValueError("An edit lies outside the selected range or is duplicated")
        seen.add(addr)
        cell = cells.get(addr)
        if cell is None:
            raise ValueError("Only existing cells can be revised")
        before = cell_value(cell, strings)
        expected = before if plan.get("inspectMissingBefore") is True and "before" not in edit else edit["before"]
        if before != expected or isinstance(before, bool) != isinstance(expected, bool):
            raise ValueError("A selected cell no longer matches the expected original value")
        after = edit["after"]
        if before == after and isinstance(before, bool) == isinstance(after, bool):
            raise ValueError("The requested replacement would not change the cell")
        store_cell(cell, after)
        changed.append({"cell": addr, "before": before, "after": after})
    return changed


def check_size(source):
    if not source.is_file() or source.stat().st_size > MAX_INPUT:
        raise ValueError("The source must be a regular file no larger than 32 MiB")


def archive_entries(archive):
    info = archive.infolist()
    if len(info) > 10000 or len({item.filename for item in info}) != len(info) or sum(item.file_size for item in info) > MAX_EXPANDED:
        raise ValueError("The Office package exceeds the supported archive bounds")
    return info


def write_revision(archive, info, destination, parts):
    with destination.open("xb") as handle:
        try:
            with ZipFile(handle, "w") as output:
                for item in info:
                    content = parts[item.filename] if item.filename in parts else archive.read(item.filename)
                    output.writestr(item, content)
        except Exception:
            handle.close()
            destination.unlink()
            raise


def xml_bytes(root):
    return etree.tostring(root, encoding="UTF-8", xml_declaration=True, standalone=True)


def apply_revision(source, destination, plan):
    if source.suffix.lower() not in {".docx", ".xlsx", ".pptx"} or source.suffix.lower() != destination.suffix.lower():
        raise ValueError("The revised file must keep the same Office format")
    if source.resolve() == destination.resolve() or destination.exists():
        raise ValueError("Choose a new output filename")
    check_size(source)
    with ZipFile(source) as archive:
        info = archive_entries(archive)
        if source.suffix.lower() == ".docx":
            part = "word/document.xml"
            root = read_xml(archive, part)
            change = replace_text(root, W, plan["original"], plan["replacement"])
        elif source.suffix.lower() == ".pptx":
            part = slide_part(archive, plan["slide"])
            root = read_xml(archive, part)
            change = replace_text(root, A, plan["original"], plan["replacement"])
        else:
            part = worksheet_part(archive, plan["sheet"])
            root = read_xml(archive, part)
            change = update_cells(archive, root, plan)
        write_revision(archive, info, destination, {part: xml_bytes(root)})
    return {"source": source.name, "file": destination.name, "changedPart": part, "changes": change}


def calculated_value(formula, result, strings):
    # Compare definitions because another application can rewrite formulas it cannot calculate faithfully.
    other = result.find(FORMULA) if result is not None else None
    if other is None or not formula.text or formula.text != other.text:
        return None
    # Normal formulas may carry calculation scheduling flags in LibreOffice exports.
    if any(node.get("t", "normal") != "normal" or set(node.attrib) - {"t", "aca", "ca"} for node in (formula, other)):
        return None
    kind = result.get("t", "n")
    raw = result.findtext(VALUE)
    if kind == "inlineStr" and result.find(tag(S, "is")) is not None:
        return "str", "".join(node.text or "" for node in result.iter(tag(S, "t")))
    if raw is None:
        return None
    if kind == "n" and re.fullmatch(r"[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[Ee][+-]?\d+)?", raw) and Decimal(raw).is_finite():
        return "n", raw
    if (kind == "b" and raw in {"0", "1"}) or kind in {"str", "e"}:
        return kind, raw
    if kind == "s" and raw.isdecimal() and int(raw) < len(strings):
        return "str", strings[int(raw)]
    return None


def set_cache(cell, formula, cache):
    current = cell.find(VALUE)
    if cache is None:
        if current is None:
            return False
        cell.remove(current)
        cell.attrib.pop("t", None)
        return True
    kind, value = cache
    if current is not None and (current.text or "") == value and cell.get("t", "n") == kind:
        return False
    if current is None:
        current = etree.Element(VALUE)
        formula.addnext(current)
    current.text = value
    if kind == "n":
        cell.attrib.pop("t", None)
    else:
        cell.set("t", kind)
    return True


def merge_formula_caches(source, calculated, destination, selected_sheet, selected_range):
    if any(path.suffix.lower() != ".xlsx" for path in (source, calculated, destination)):
        raise ValueError("Formula caches require XLSX workbooks")
    if len({path.resolve() for path in (source, calculated, destination)}) != 3 or destination.exists():
        raise ValueError("Choose a new output filename")
    bounds = selected_range.split(":")
    if len(bounds) not in {1, 2}:
        raise ValueError("Use one rectangular cell range")
    top, left = coordinates(bounds[0])
    bottom, right = coordinates(bounds[-1])
    if top > bottom or left > right:
        raise ValueError("Invalid selected range")
    check_size(source)
    check_size(calculated)
    receipt = {"file": destination.name, "verified": 0, "unverified": 0, "errors": 0, "selectedResults": []}
    with ZipFile(source) as archive, ZipFile(calculated) as computed:
        info = archive_entries(archive)
        archive_entries(computed)
        selected_part = worksheet_part(archive, selected_sheet)
        computed_sheets = {sheet.get("name"): sheet for sheet in workbook_sheets(computed)}
        strings = shared_strings(computed)
        parts = {}
        for sheet in workbook_sheets(archive):
            match = computed_sheets.get(sheet.get("name"))
            # Chart sheets are preserved by copying the original package entry.
            part = sheet_part(archive, sheet, worksheet_only=False)
            if part is None:
                continue
            match_part = sheet_part(computed, match, worksheet_only=False) if match is not None else None
            cached_cells = worksheet_cells(read_xml(computed, match_part)) if match_part else {}
            root = read_xml(archive, part)
            changed = False
            for cell in worksheet_cells(root).values():
                formula = cell.find(FORMULA)
                if formula is None:
                    continue
                address = cell.get("r")
                cache = calculated_value(formula, cached_cells.get(address), strings)
                changed |= set_cache(cell, formula, cache)
                status = "unverified" if cache is None else "errors" if cache[0] == "e" else "verified"
                receipt[status] += 1
                if status != "verified" and len(receipt.setdefault("issues", [])) < 8:
                    receipt["issues"].append(f"{sheet.get('name')}!{address}")
                if part == selected_part and len(receipt["selectedResults"]) < 200:
                    row, column = coordinates(address)
                    if top <= row <= bottom and left <= column <= right:
                        result = {"cell": address, "status": status}
                        if cache is not None:
                            result.update(type=cache[0], value=cache[1])
                        receipt["selectedResults"].append(result)
            if changed:
                parts[part] = xml_bytes(root)
        write_revision(archive, info, destination, parts)
    return receipt


def main():
    if len(sys.argv) == 7 and sys.argv[1] == "--formula-cache":
        source, calculated, destination = map(Path, sys.argv[2:5])
        result = merge_formula_caches(source, calculated, destination, sys.argv[5], sys.argv[6])
        print(json.dumps(result, ensure_ascii=True))
        return
    if len(sys.argv) != 4:
        raise ValueError("Usage: edit-office-region.py SOURCE REVISED EDITS.json | --formula-cache SOURCE CALCULATED REVISED SHEET RANGE")
    source, destination, specification = map(Path, sys.argv[1:])
    if specification.stat().st_size > 256 * 1024:
        raise ValueError("The edit plan exceeds 256 KiB")
    plan = json.loads(specification.read_text(encoding="utf-8-sig"))
    result = apply_revision(source, destination, plan)
    print(json.dumps(result, ensure_ascii=True))


if __name__ == "__main__":
    try:
        main()
    except (OSError, ValueError, KeyError, TypeError, ArithmeticError, BadZipFile, etree.XMLSyntaxError) as error:
        print(f"Office revision stopped: {error}", file=sys.stderr)
        sys.exit(1)
