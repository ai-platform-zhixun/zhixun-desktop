"""Prepare an offline web companion for the pinned v0.102 font using FontTools 4.51.0."""
from hashlib import sha256
from pathlib import Path
from io import BytesIO
import sys

from fontTools.ttLib import TTFont


def prepare(folder: Path) -> None:
    data = (folder / "InsomniaFangSong-Book.ttf").read_bytes()
    if sha256(data).hexdigest() != "4526d0b43be59840c9eaa12f73a5fb906e2bb8f9ec3edaa878b9e99b30a40126":
        raise ValueError("Expected Insomnia FangSong Book v0.102")
    font = TTFont(BytesIO(data), recalcBBoxes=False, recalcTimestamp=False)
    # Its format 4 length overflows uint16. Chromium accepts the complete
    # Unicode format 12 mapping and the existing variation selectors alone.
    cmap = font["cmap"]
    cmap.tables = [table for table in cmap.tables if table.format != 4]
    del font["DSIG"]
    for record in font["name"].names:
        new_name = {1: "ZX Document FangSong", 3: "ZXDocumentFangSong-Web-1",
                    4: "ZX Document FangSong", 6: "ZXDocumentFangSong-Web",
                    16: "ZX Document FangSong"}.get(record.nameID)
        if new_name:
            record.string = new_name.encode(record.getEncoding())
    font.flavor = "woff"
    output = BytesIO()
    font.save(output)
    result = TTFont(BytesIO(output.getvalue()))
    if result.getBestCmap() != font.getBestCmap() or not result.getBestCmap():
        raise ValueError("Unicode mapping changed")
    for name in font.reader.keys() - {"name", "head", "cmap", "DSIG"}:
        if result.reader[name] != font.reader[name]:
            raise ValueError(f"Table changed: {name}")
    dest = folder / "ZXDocumentFangSong-Web.woff"
    if dest.exists() and dest.read_bytes() != output.getvalue():
        raise FileExistsError(dest)
    if not dest.exists():
        dest.write_bytes(output.getvalue())
    print(len(result.getBestCmap()), len(output.getvalue()), sha256(output.getvalue()).hexdigest())


if __name__ == "__main__":
    prepare(Path(sys.argv[1]))
