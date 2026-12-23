"""Verify offline DSH plugin archives without extracting or installing them."""

import argparse
from fnmatch import fnmatchcase
import hashlib
import json
import os
import re
import sys
import tarfile
from pathlib import Path


MIB = 1024 * 1024
WORKSPACE = Path(__file__).resolve().parents[1]
PLUGIN_PROJECTS = Path(os.environ.get("DSH_DESKTOP_PLUGIN_ROOT") or WORKSPACE / "plugin-project")
if not PLUGIN_PROJECTS.is_absolute():
    raise ValueError("DSH_DESKTOP_PLUGIN_ROOT must be an absolute plugin source directory")
DESKTOP_MANIFEST = (
    WORKSPACE
    / "apps/desktop/config/windows-packaging/pilot-preinstalled-plugins.json"
)


def literal_targets(value):
    if isinstance(value, str):
        if "*" not in value:
            yield value
    elif isinstance(value, dict):
        for item in value.values():
            yield from literal_targets(item)
    elif isinstance(value, list):
        for item in value:
            yield from literal_targets(item)


def verify_archive(path, expected=None, required=(), require_layout=False, *, runtime_dir="dist"):
    if path.stat().st_size > 100 * MIB:
        raise ValueError("archive exceeds 100 MiB")
    members = {}
    manifest = None
    expanded_size = 0
    with tarfile.open(path, "r:gz") as archive:
        for member in archive:
            name = member.name.rstrip("/")
            parts = name.split("/")
            if parts[0] != "package" or "\\" in name or any(
                part in {"", ".", ".."} or ":" in part for part in parts
            ):
                raise ValueError(f"invalid archive path {name}")
            if name in members:
                raise ValueError(f"duplicate archive path {name}")
            if member.type not in {tarfile.REGTYPE, tarfile.AREGTYPE, tarfile.DIRTYPE}:
                raise ValueError(f"entry is not a regular file or directory: {name}")
            members[name] = member.isfile()
            expanded_size += member.size
            if len(members) > 100_000 or expanded_size > 512 * MIB:
                raise ValueError("archive exceeds the entry count or expanded size limit")
            if name == "package/package.json":
                if not member.isfile() or member.size > MIB:
                    raise ValueError("package.json must be a regular file up to 1 MiB")
                with archive.extractfile(member) as stream:
                    manifest = json.load(stream)

    if not isinstance(manifest, dict) or any(
        not isinstance(manifest.get(field), str) or not manifest[field]
        for field in ("name", "version")
    ):
        raise ValueError("package.json must declare a package name and version")
    if expected and (manifest["name"], manifest["version"]) != expected:
        raise ValueError(f"package identity differs from the manifest: {expected}")
    patch = manifest.get("dsh", {}).get("bundle", {}).get("patch")
    if require_layout:
        if not members.get("package/README.md"):
            raise ValueError("release package is missing README.md")
        forbidden_dirs = {"src", "scripts", "release", "lib", "dist"} - {runtime_dir}
        if any(name.split("/")[1] in forbidden_dirs for name in members if "/" in name):
            raise ValueError("release package contains a source, build, release or unexpected runtime directory")
        if not any(name.startswith(f"package/{runtime_dir}/") and regular for name, regular in members.items()):
            raise ValueError(f"release package is missing compiled {runtime_dir} files")
        exports = manifest.get("exports", {})
        entries = [manifest.get("main"), exports.get("."), exports.get("./client")] if isinstance(exports, dict) else [
            manifest.get("main"), exports
        ]
        for target in literal_targets(entries):
            if not target.removeprefix("./").startswith(f"{runtime_dir}/"):
                raise ValueError(f"runtime entry must point into {runtime_dir}: {target}")
        locale = exports.get("./locale/*.json") if isinstance(exports, dict) else None
        for resource in (manifest.get("icon"), locale):
            if resource is None:
                continue
            target = resource.removeprefix("./")
            resource_dir = f"{runtime_dir}/assets"
            if not target.startswith(f"{resource_dir}/") or not any(
                regular and fnmatchcase(name, f"package/{target}") for name, regular in members.items()
            ):
                raise ValueError(f"runtime resource is missing from {resource_dir}: {resource}")
    entries = {
        *required,
        *literal_targets(manifest.get("main")),
        *literal_targets(manifest.get("bin")),
        *literal_targets(manifest.get("exports")),
        *literal_targets(patch),
    }
    for entry in sorted(entries):
        if not members.get("package/" + entry.removeprefix("./")):
            raise ValueError(f"declared entry is missing: {entry}")

    with path.open("rb") as stream:
        digest = hashlib.file_digest(stream, "sha512").hexdigest()
    print(f"{manifest['name']}@{manifest['version']} SHA512 {digest}")
    return manifest


PINS = json.loads(DESKTOP_MANIFEST.with_name("pilot-inputs.json").read_text(encoding="utf-8"))


def verify_input(path):
    with path.open("rb") as stream:
        if hashlib.file_digest(stream, "sha256").hexdigest() != PINS["sha256"].get(path.name):
            raise ValueError(f"{path.name}: unapproved SHA256")


def verify_development_project(source, plugin):
    uses_worktable_layout = plugin["name"] == "dsh-worktable"
    if uses_worktable_layout:
        source = source / "01_content"
    build_script = "build.mjs" if uses_worktable_layout else "scripts/build.mjs"
    runtime_dir = "lib" if uses_worktable_layout else "dist"
    manifest = json.loads((source / "package.json").read_text(encoding="utf-8"))
    identity = (manifest.get("name"), manifest.get("version"))
    key = f"{plugin['name']}@{plugin['version']}"
    minimum = PINS["minimumDevelopmentVersions"].get(key)
    current = identity[1]
    # Only these two independently versioned source projects may advance beyond a verified archive.
    advanced = (minimum is not None and isinstance(current, str)
                and re.fullmatch(r"(?:0|[1-9][0-9]*)(?:\.(?:0|[1-9][0-9]*)){2}", current)
                and tuple(map(int, current.split("."))) >= tuple(map(int, minimum.split("."))))
    if identity[0] != plugin["name"] or (current != plugin["version"] and not advanced):
        raise ValueError(f"{source.name}: root package.json has a different plugin identity")
    if advanced:
        print(f"{plugin['name']}: source {current}, preinstalled {plugin['version']}")
    for required in (build_script, "README.md", plugin["patch"]):
        if not (source / required).is_file():
            raise ValueError(f"{source.name}: missing {required}")
    locale = manifest.get("exports", {}).get("./locale/*.json")
    if (manifest.get("icon") or locale) and not (source / "src/assets").is_dir():
        raise ValueError(f"{source.name}: missing src/assets/ for its runtime resources")
    entries = ["index"]
    if manifest.get("dsh", {}).get("client") is not None:
        entries.append("client")
    for entry in entries:
        source_entry = "client/index" if uses_worktable_layout and entry == "client" else entry
        if not any((source / "src" / f"{source_entry}.{ext}").is_file() for ext in ("js", "ts", "tsx")):
            raise ValueError(f"{source.name}: missing src/{source_entry} entry")
        if not (source / runtime_dir / f"{entry}.js").is_file():
            raise ValueError(f"{source.name}: missing compiled {runtime_dir}/{entry}.js")
    return runtime_dir


def verify_desktop_manifest(require_layout=False):
    selection = json.loads(DESKTOP_MANIFEST.read_text(encoding="utf-8"))
    selected_names = set()
    for plugin in selection["plugins"]:
        if plugin["name"] in selected_names:
            raise ValueError(f"duplicate preinstalled package: {plugin['name']}")
        if not re.fullmatch(r"(?:0|[1-9][0-9]*)(?:\.(?:0|[1-9][0-9]*)){2}", plugin["version"]):
            raise ValueError(f"{plugin['name']} must use an X.Y.Z release version")
        source = PLUGIN_PROJECTS / plugin["directory"]
        verify_input(source / plugin["artifact"])
        runtime_dir = verify_development_project(source, plugin) if require_layout else "dist"
        if require_layout and Path(plugin["artifact"]).parts[0] != "release":
            raise ValueError(f"{plugin['name']} must use an archive under release/")
        package = verify_archive(
            source / plugin["artifact"],
            expected=(plugin["name"], plugin["version"]),
            required=[plugin["patch"], *plugin["files"]],
            require_layout=require_layout,
            runtime_dir=runtime_dir,
        )
        selected_names.add(package["name"])
        for file in plugin.get("dependencyArtifacts", []):
            if require_layout and Path(file).parts[0] != "release":
                raise ValueError(f"{file} must be stored under release/")
            verify_input(source / file)
            dependency = verify_archive(source / file)
            if dependency["name"] in selected_names:
                raise ValueError(f"duplicate preinstalled package: {dependency['name']}")
            if package.get("dependencies", {}).get(dependency["name"]) != dependency["version"]:
                raise ValueError(f"{file} differs from the plugin's pinned dependency")
            selected_names.add(dependency["name"])
    if any(re.match(r"^dsh-mnemon(?:-|$)", name, re.I) for name in selected_names):
        raise ValueError("retired desktop memory package")
    return len(selected_names)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--desktop", action="store_true", help="verify the Windows preinstallation manifest")
    parser.add_argument("--layout", action="store_true", help="require compiled dist layout in plugin archives")
    parser.add_argument("archives", nargs="*", type=Path, help="additional npm tarballs")
    args = parser.parse_args()
    if not args.desktop and not args.archives:
        parser.error("specify --desktop or one or more archives")
    try:
        count = verify_desktop_manifest(args.layout) if args.desktop else 0
        for archive in args.archives:
            verify_archive(archive, require_layout=args.layout)
            count += 1
    except (OSError, ValueError, KeyError, AttributeError, TypeError, tarfile.TarError) as error:
        parser.exit(1, f"Archive validation failed: {error}\n")
    print(f"Verified {count} offline archive(s).")
    return 0


if __name__ == "__main__":
    sys.exit(main())
