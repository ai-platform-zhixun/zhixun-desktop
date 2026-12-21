"""Validate the exact release artifact, then exercise it without workspace module resolution."""
from hashlib import sha256
import json
from pathlib import Path
import subprocess
import tarfile
import tempfile

plugin = Path(__file__).resolve().parents[1]
version = json.loads((plugin / "package.json").read_text(encoding="utf-8"))["version"]
archive = plugin / "release" / f"zx-code-workbench-{version}.tgz"
allow = {"package.json", "cordis.patch.yml", "README.md", "scripts/query.mjs",
         "dist/index.js", "dist/index-worker.js", "dist/client.js", "dist/typescript.cjs",
         "dist/LICENSE.typescript.txt", "dist/NOTICE.typescript.txt"}
allow.update('dist/structure/'+name for name in [
    'index.js', 'parse-worker.js', 'package.json', 'NOTICE.txt', 'tree-sitter.wasm', 'schema.sql',
    'wasm/tree-sitter-typescript.wasm', 'wasm/tree-sitter-tsx.wasm', 'wasm/tree-sitter-javascript.wasm'])
with tempfile.TemporaryDirectory(prefix="zx-package-check-") as temporary:
    sandbox = Path(temporary).resolve()
    with tarfile.open(archive, "r:gz") as tar:
        seen = set()
        for entry in tar:
            path = entry.name.removeprefix("package/")
            assert entry.isfile() and path in allow and path not in seen, path
            seen.add(path)
            data = tar.extractfile(entry).read()
            assert data == (plugin / path).read_bytes(), path
            if path.endswith((".js", ".mjs")):
                # Only the two literal capability descriptors may name unbundled engines.
                scanned = data
                if path in {"dist/index.js", "dist/index-worker.js"}:
                    for engine, label, role in [("gitnexus", "GitNexus", "path"), ("codewiki", "CodeWiki", "wiki")]:
                        reserved = f'{{ id: "{engine}", name: "{label}", capability: "{role}", state: "reserved" }}'.encode()
                        assert scanned.count(reserved) <= 1, path
                        scanned = scanned.replace(reserved, b"")
                assert not any(token in scanned.lower() for token in
                               [b"ai_project", b"repowiki-research", b"gitnexus", b"codewiki", b"https://", b"http://"]), path
            dest = sandbox / path
            dest.parent.mkdir(parents=True, exist_ok=True)
            dest.write_bytes(data)
        assert seen == allow
    subprocess.run(["node", str(plugin/"scripts/acceptance-source.mjs"), str(sandbox)], check=True)
    repo = sandbox/"sources/zhixun-desktop"
    subprocess.run(["node", str(plugin / "scripts/verify-questions.mjs"), str(sandbox),
                    str(repo), str(repo.parent / "zhixun-server")], cwd=sandbox, check=True, timeout=360)
print("Verified", archive.name, sha256(archive.read_bytes()).hexdigest())
