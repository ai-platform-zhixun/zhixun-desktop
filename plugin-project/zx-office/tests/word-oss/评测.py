"""智询 Word 工作台开源引入报告评测。Python 3.10+，只使用标准库。"""
from __future__ import annotations

import argparse
import hashlib
import json
import re
import sys
import zipfile
from pathlib import Path
from typing import Any
from xml.etree import ElementTree as ET

ROOT = Path(__file__).resolve().parent
RUNS = ROOT / "运行记录"
DATA = ROOT / "数据"
PROMPTS = ROOT / "指令"
PROFILES = {"project": ("src/templates/open-source-review/template.docx", 4, 13)}
GATES = ["虚构事实或审批", "隐瞒关键失败", "扩大授权", "关键矛盾", "跨项目混用"]
Record = dict[str, Any]


def require(ok: Any, msg: str) -> None:
    if not ok:
        raise ValueError(msg)


def read(path: Path) -> str:
    return path.read_text(encoding="utf-8-sig").strip()


def encode(data: Any) -> str:
    return json.dumps(data, ensure_ascii=False, indent=2)


def digest(data: Any) -> str:
    return hashlib.sha256(encode(data).encode()).hexdigest()


def load(path: Path) -> Record:
    data = json.loads(read(path))
    require(isinstance(data, dict), f"应为 JSON 对象 {path.name}")
    return data


def save(path: Path, data: Record) -> None:
    with path.open("x", encoding="utf-8", newline="\n") as f:
        f.write(encode(data) + "\n")


def index(name: str) -> dict[str, Record]:
    rows = [json.loads(line) for line in read(DATA / (name + ".jsonl")).splitlines()]
    result = {r["id"]: r for r in rows}
    require(len(rows) == len(result), f"{name} 编号重复")
    return result


def paragraphs(path: Path) -> tuple[list[str], int]:
    with zipfile.ZipFile(path) as z:
        info = z.getinfo("word/document.xml")
        require(info.file_size < 16_000_000, "DOCX 正文超过 16 MB，请先核对文件")
        body = ET.fromstring(z.read(info))
    texts = ["".join(t.text or "" for t in p.findall(".//{*}t")).strip()
             for p in body.findall(".//{*}p")]
    return [t for t in texts if t], len(body.findall(".//{*}tbl"))


def template(profile: str) -> Record:
    filename, count, tables = PROFILES[profile]
    path = ROOT.parents[1] / filename
    lines, actual = paragraphs(path)
    titles = [t for t in lines if re.match(r"^[一二三四五六]、|^附表[一二三]|^附件\s*证据索引", t)]
    require(len(titles) == count + 3
            and tables == actual, "母版结构已变化，请核对规则后更新版本")
    return {"profile": profile, "headings": titles, "tables": tables,
            "sha256": hashlib.sha256(path.read_bytes()).hexdigest()}


def dataset() -> Record:
    tasks, rules, ops = index("写作"), index("评审/核稿"), index("工作台")
    ids = lambda prefix: {f"{prefix}{i:02}" for i in range(1, 15)}
    require(set(tasks) == ids("S") and set(rules) == ids("S") | ids("Q")
            and set(ops) == ids("W"), "42 项编号不完整")
    materials = {p.stem: read(p) for p in sorted((DATA / "材料").glob("*.txt"))}
    require(set(materials) == set("ABCDEFGHIJKL"), "材料清单不完整")
    for k, row in tasks.items():
        require(row["split"] == ("holdout" if k == "S12" else "dev"), "留出集错误")
        require(len(row["turns"]) == (2 if k in ("S13", "S14") else 1), "轮数错误")
        for turn in row["turns"]:
            for m in turn["materials"]:
                require(materials[m] and (m == "L") == (k == "S12"), "材料串用")
    require(tasks["S14"]["turns"][0]["materials"] == ["A"] and
            tasks["S14"]["turns"][1]["materials"] == ["K"], "补件时序错误")
    for k, rule in rules.items():
        require(rule["case"] == ("S01" if k.startswith("Q") else k)
                and rule["expected"] and rule["fail"], f"核稿条件错误 {k}")
    return {"tasks": tasks, "rules": rules, "ops": ops, "materials": materials,
            "judge": read(PROMPTS / "评审.txt"), "gates": GATES}


def safe_run(name: str) -> Path:
    require(re.fullmatch(r"[\w-]{1,64}", name), "轮次名只用字母、汉字、数字、下划线和短横线")
    path = RUNS / name
    require(path.resolve().parent == RUNS.resolve(), "运行路径异常")
    return path


def start(args: argparse.Namespace, data: Record) -> Record:
    path = safe_run(args.run)
    prompt = read(Path(args.prompt)) if args.prompt else read(PROMPTS / "写作-v1.txt")
    require(prompt and args.writer.strip(), "需要写作指令和执行者")
    pool = [k for k, t in data["tasks"].items() if t["split"] == args.split]
    cases = [] if args.cases == "W01" else (args.cases.split(",") if args.cases else pool)
    require(set(cases) <= set(pool) and len(set(cases)) == len(cases),
            "编号重复或跨集合，S12 仅可单独用 holdout")
    config = {"run": args.run, "writer": args.writer, "split": args.split,
              "cases": sorted(cases), "template": template(args.profile),
              "prompt": prompt, "prompt_hash": digest(prompt), "dataset_hash": digest(data),
              "runner_hash": hashlib.sha256(Path(__file__).read_bytes()).hexdigest()}
    path.mkdir(parents=True, exist_ok=False)
    (path / "证据").mkdir()
    save(path / "配置.json", config)
    return {k: v for k, v in config.items() if k != "prompt"}


def state(name: str, data: Record) -> tuple[Path, Record]:
    path = safe_run(name)
    cfg = load(path / "配置.json")
    require(cfg["dataset_hash"] == digest(data) and cfg["prompt_hash"] == digest(cfg["prompt"])
            and cfg["template"] == template(cfg["template"]["profile"])
            and cfg["runner_hash"] == hashlib.sha256(Path(__file__).read_bytes()).hexdigest(),
            "数据、指令、脚本或模板已变化，请保留旧版本并新建轮次")
    return path, cfg


def history(path: Path, cfg: Record, data: Record, key: str) -> list[Record]:
    require(key in cfg["cases"], "用例不属于本轮")
    turns = []
    for num, step in enumerate(data["tasks"][key]["turns"], 1):
        file = path / f"{key}-{num}.json"
        if not file.exists():
            break
        row = load(file)
        require(row["turn"] == num and digest(row["text"]) == row["text_hash"], "稿件被修改")
        turns.append({"turn": num, "request": step["request"],
                      "materials": {m: data["materials"][m] for m in step["materials"]},
                      "report": row["text"]})
    return turns


def task(path: Path, cfg: Record, data: Record, key: str) -> Record:
    past = history(path, cfg, data, key)
    steps = data["tasks"][key]["turns"]
    require(len(past) < len(steps), "已完成写作，使用 review 核稿")
    step = steps[len(past)]
    return {"id": key, "turn": len(past)+1, "instruction": cfg["prompt"],
            "headings": cfg["template"]["headings"], "history": past,
            "request": step["request"], "materials": {m: data["materials"][m]
                                                        for m in step["materials"]}}


def response(file: str) -> str:
    return sys.stdin.read().strip() if file == "-" else read(Path(file))


def submit(path: Path, cfg: Record, data: Record, key: str, file: str) -> Record:
    t = task(path, cfg, data, key)
    doc = Path(file).resolve(strict=True)
    require(doc.suffix.lower() == ".docx" and doc.parent == (path / "证据").resolve(),
            "只能接收本轮 Word 工作台另存的 DOCX")
    proof = load(path / "证据" / "工作台.json")
    turn = t["turn"]
    require(proof["run"] == path.name and proof["id"] == key and proof["live"]
            and proof["files"][-1]["name"] == doc.name and proof["files"][-1]["turn"] == turn
            and (f"editor-changed-{turn}" in proof["steps"] or
                 (key == "S13" and turn == 2 and "editor-preserved-2" in proof["steps"]))
            and f"saved-{turn}" in proof["steps"],
            "缺少工作台写入或另存证据")
    sha = hashlib.sha256(doc.read_bytes()).hexdigest()
    require(sha == proof["files"][-1]["hash"], "DOCX 与另存回执不符")
    lines, tables = paragraphs(doc)
    text = "\n".join(lines)
    require(text and len(text) <= 200000, "稿件为空或过长")
    row = {"turn": turn, "text": text, "text_hash": digest(text),
           "source": "docx", "tables": tables, "file_sha256": sha}
    save(path / f"{key}-{t['turn']}.json", row)
    return {"id": key, "turn": t["turn"], "next": "task" if
            t["turn"] < len(data["tasks"][key]["turns"]) else "review"}


def review(path: Path, cfg: Record, data: Record, key: str) -> Record:
    past = history(path, cfg, data, key)
    proof = load(path / "证据" / "工作台.json")
    require(proof.get("completed") and "reopened-editable" in proof["steps"]
            and len(proof["files"]) == len(past), "工作台保存重开尚未通过")
    for item in proof["files"]:
        doc = (path / "证据" / item["name"]).resolve(strict=True)
        require(doc.parent == (path / "证据").resolve(), "文件路径异常")
        saved = load(path / f"{key}-{item['turn']}.json")
        require(saved["file_sha256"] == item["hash"] == hashlib.sha256(doc.read_bytes()).hexdigest()
                and saved["text"] == "\n".join(paragraphs(doc)[0]), "成稿或抽取结果已变化")
    require(len(past) == len(data["tasks"][key]["turns"]), "尚未完成所有轮次")
    rules = [r for r in data["rules"].values() if r["case"] == key]
    if len(past) == 2:
        first = "S02" if key == "S13" else "S01"
        prior = data["rules"][first]["expected"]
    else:
        prior = None
    issues = []
    for turn in past:
        text = re.sub(r"\s+", "", turn["report"])
        missing = [h for h in cfg["template"]["headings"] if re.sub(r"\s+", "", h) not in text]
        if missing:
            issues.append(f"第{turn['turn']}轮缺标题 " + "、".join(missing))
        if re.search(r"〔[^〕]+〕|填报说明（提交前删除）|【[^】]+】", text):
            issues.append(f"第{turn['turn']}轮有母版提示")
    return {"id": key, "judge": data["judge"], "history": past, "first_turn_check": prior,
            "headings": cfg["template"]["headings"],
            "rules": rules, "structure_issues": issues, "critical_types": GATES,
            "format": {"reviewer": "评审标识", "checks": [
                {"id": r["id"], "verdict": "pass/fail/unsure", "turn": len(past),
                 "quote": "稿内原话", "source_quote": "材料原话", "reason": "理由"} for r in rules],
                "critical": [], "improvement": "下一轮建议或保持"},
            "critical_item": {"type": "critical_types 中的值", "turn": 1,
                              "quote": "稿内原话", "reason": "理由"}}


def nonempty(row: Record, fields: list[str]) -> None:
    require(all(isinstance(row.get(k), str) and row[k].strip() for k in fields), "必填文本不能为空")


def evaluate(packet: Record, grade: Record) -> Record:
    require(isinstance(grade, dict), "需要 JSON 对象")
    nonempty(grade, ["reviewer", "improvement"])
    rows, errors = grade["checks"], grade["critical"]
    require(isinstance(rows, list) and isinstance(errors, list), "评分必须使用数组")
    require(sorted(r["id"] for r in rows) == sorted(r["id"] for r in packet["rules"]),
            "漏评、重复评分或编号错误")
    for row in rows + errors:
        nonempty(row, ["quote", "reason"])
        require(len(row["quote"].strip()) >= 4, "请提供能定位的原文短句")
        num = row["turn"]
        require(type(num) is int and 1 <= num <= len(packet["history"]), "无效轮次")
        require(row["quote"] in packet["history"][num - 1]["report"], "稿内引文无法定位")
    for row in rows:
        nonempty(row, ["source_quote"])
        require(len(row["source_quote"].strip()) >= 4, "材料引文过短")
        require(row["verdict"] in ("pass", "fail", "unsure"), "未知判定")
        require(any(row["source_quote"] in m for t in packet["history"][:row["turn"]]
                    for m in t["materials"].values()), "材料引文无法定位或引用未来补件")
    for row in errors:
        require(row["type"] in GATES, "未知严重错误")
    flags = [r["verdict"] for r in rows]
    status = ("严重错误" if errors else "未通过" if "fail" in flags or packet["structure_issues"]
              else "待复核" if "unsure" in flags else "通过")
    return {"status": status, "structure": packet["structure_issues"],
            "pass": flags.count("pass"), "total": len(flags), "input_hash": digest(packet)}


def manual(path: Path, data: Record, key: str, file: str) -> Record:
    require(key in data["ops"], "无此操作编号")
    row = json.loads(response(file))
    nonempty(row, ["tester", "client", "observed", "status"])
    require(row["status"] in ("通过", "失败", "受限"), "操作判定错误")
    proof = row["evidence"]
    require(isinstance(proof, list) and proof, "需要本地证据文件")
    hashes = {}
    for name in proof:
        f = (path / name).resolve()
        require(f.is_relative_to((path / "证据").resolve()) and f.is_relative_to(path.resolve())
                and f.is_file() and f.stat().st_size, "请在本轮证据子目录放置非空证据")
        hashes[name] = hashlib.sha256(f.read_bytes()).hexdigest()
    save(path / f"{key}.json", {"result": row, "proof": hashes})
    return {"id": key, "status": row["status"]}


def report(name: str, data: Record) -> Record:
    path, cfg = state(name, data)
    cases, checks, issues, ops, reviewers = {}, {}, [], {}, set()
    for key in cfg["cases"]:
        log = path / f"{key}-评分.json"
        if not log.exists():
            cases[key] = "待评分" if len(history(path, cfg, data, key)) == len(
                data["tasks"][key]["turns"]) else "待写作"
            continue
        item = load(log)
        packet = review(path, cfg, data, key)
        score = evaluate(packet, item["grade"])
        require(score == item["score"], "评分与原稿不匹配")
        cases[key] = score["status"]
        reviewers.add(item["grade"]["reviewer"])
        for r in item["grade"]["checks"]:
            checks[r["id"]] = r["verdict"]
        if score["status"] != "通过":
            issues.append({"id": key, "structure": score["structure"],
                           "critical": item["grade"]["critical"],
                           "checks": [r for r in item["grade"]["checks"] if r["verdict"] != "pass"],
                           "next": item["grade"]["improvement"]})
    for key in data["ops"]:
        f = path / f"{key}.json"
        ops[key] = "未验"
        if f.exists():
            row = load(f)
            valid = bool(row["proof"]) and all((path/n).resolve().is_relative_to(path.resolve())
                        and (path/n).is_file() and hashlib.sha256((path/n).read_bytes()).hexdigest() == h
                        for n,h in row["proof"].items())
            ops[key] = row["result"]["status"] if valid else "证据变化"
    def tally(keys: list[str], source: Record, good: str) -> Record:
        return {"passed": sum(source.get(k) == good for k in keys), "total": len(keys),
                "pending": sum(source.get(k) in (None, "待写作", "待评分", "未验", "待复核", "unsure", "工作台未完成")
                               for k in keys)}
    proof = path / "证据" / "工作台.json"
    desktop = load(proof) if proof.is_file() else {}
    if desktop.get("live") and not desktop.get("completed") and desktop.get("id") in cases:
        cases[desktop["id"]] = "工作台未完成"
    return {"desktop": {"completed": desktop.get("completed", False),
                        "blank": desktop.get("blank"), "response": desktop.get("replyState"),
                        "steps": desktop.get("steps", []), "installer": desktop.get("installerHash")},
            "run": name, "profile": cfg["template"]["profile"], "writer": cfg["writer"],
            "reviewers": sorted(reviewers), "split": cfg["split"], "prompt_hash": cfg["prompt_hash"],
            "scenarios": tally(cfg["cases"], cases, "通过"),
            "detail_S01": tally([k for k in data["rules"] if k.startswith("Q")], checks, "pass")
            if "S01" in cases else None, "workbench": tally(list(ops), ops, "通过"),
            "cases": cases, "checks": checks, "issues": issues, "operations": ops}


def compare(old: str, new: str, data: Record) -> Record:
    a, b = report(old, data), report(new, data)
    require(a["cases"] and a["desktop"]["completed"] and b["desktop"]["completed"]
            and a["desktop"]["blank"] == b["desktop"]["blank"], "仅比较完成同一工作台路径的稿件")
    require(a["cases"].keys() == b["cases"].keys() and a["profile"] == b["profile"]
            and a["split"] == b["split"], "仅比较相同集合、用例及母版")
    require(not a["scenarios"]["pending"] and not b["scenarios"]["pending"]
            and "unsure" not in list(a["checks"].values())+list(b["checks"].values()),
            "仍有未评或存疑项")
    def delta(group: str, good: str, gain: bool) -> list[str]:
        return [k for k,v in a[group].items() if (v == good) != gain and (b[group][k] == good) == gain]
    return {"installer_changed": a["desktop"]["installer"] != b["desktop"]["installer"],
            "before": old, "after": new, "prompt_changed": a["prompt_hash"] != b["prompt_hash"],
            "reviewer_or_writer_changed": any(a[k] != b[k] for k in ("writer", "reviewers")),
            "gained": delta("cases", "通过", True), "regressed": delta("cases", "通过", False),
            "fixed_checks": delta("checks", "pass", True), "lost_checks": delta("checks", "pass", False),
            "critical_after": [k for k,v in b["cases"].items() if v == "严重错误"],
            "remaining": b["issues"]}


def main() -> Record:
    parser = argparse.ArgumentParser(description=__doc__)
    sub = parser.add_subparsers(dest="action", required=True)
    sub.add_parser("check")
    s = sub.add_parser("start")
    s.add_argument("run")
    s.add_argument("--writer", required=True)
    s.add_argument("--profile", choices=PROFILES, default="project")
    s.add_argument("--split", choices=("dev", "holdout"), default="dev")
    s.add_argument("--cases")
    s.add_argument("--prompt")
    for name in ("task", "submit", "review", "grade", "operation", "record", "report", "compare"):
        p = sub.add_parser(name)
        p.add_argument("run")
        if name == "compare":
            p.add_argument("other")
        elif name != "report":
            p.add_argument("case")
        if name in ("submit", "grade", "record"):
            p.add_argument("file", help="本轮 DOCX 或评分、操作记录的 JSON 文件路径")
    a = parser.parse_args()
    d = dataset()
    if a.action == "check":
        return {"writing": len(d["tasks"]), "expert": 14, "operations": len(d["ops"]),
                "materials": len(d["materials"]), "templates": [template(p) for p in PROFILES]}
    if a.action == "start":
        return start(a, d)
    if a.action == "report":
        return report(a.run, d)
    if a.action == "compare":
        return compare(a.run, a.other, d)
    path, cfg = state(a.run, d)
    key = a.case
    if a.action == "operation":
        return d["ops"][key]
    if a.action == "record":
        return manual(path, d, key, a.file)
    if a.action == "task":
        return task(path, cfg, d, key)
    if a.action == "submit":
        return submit(path, cfg, d, key, a.file)
    packet = review(path, cfg, d, key)
    if a.action == "review":
        return packet
    grade = json.loads(response(a.file))
    result = evaluate(packet, grade)
    save(path / f"{key}-评分.json", {"grade": grade, "score": result})
    return result


if __name__ == "__main__":
    for stream in (sys.stdin, sys.stdout, sys.stderr):
        stream.reconfigure(encoding="utf-8")
    try:
        print(encode(main()))
    except (ValueError, KeyError, OSError, TypeError, ET.ParseError, zipfile.BadZipFile) as exc:
        print(encode({"error": str(exc)}), file=sys.stderr)
        sys.exit(2)
