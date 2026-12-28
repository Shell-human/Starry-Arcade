"""Refresh the public arena components from their upstream sources and current adapters.

The supplied ZIP is the source of the vendored modules. It is deliberately
self-contained. To change an upstream input, extract the ZIP to a scratch
directory, edit it, rebuild, and pass that directory to --inputs. Game adapters
and the two worker entry points are always taken from this checkout.
"""

from __future__ import annotations

import argparse
from io import BytesIO
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

ROOT = Path(__file__).resolve().parent
ARCHIVE = ROOT / "static/packs/arena/sources.zip"
UPSTREAM = ("vendors/bubble/", "vendors/drones/", "vendors/hex/", "vendors/pool/")
SUPPORT = {
    "build.cjs",
    "package.json",
    "package-lock.json",
    "README.txt",
    "vendors/hex-board.ts",
    "three-LICENSE.txt",
}
ADAPTERS = (
    "vendors/pool-worker.ts",
    "vendors/drones-worker.ts",
    *(
        "games/" + name + ".py"
        for name in "base arena arena_base participation ice_room pool_room pool_plan drones_room".split()
    ),
    *(
        "static/js/" + name + ".js"
        for name in "g_arena ice_path g_ice pool_table g_pool drone_map g_drones prints g_arcade i18n/lang i18n/common i18n/arcade i18n/tables".split()
    ),
    *("static/css/" + name + ".css" for name in "arcade arena ice pool drones toolkit i18n en_arcade en_tables".split()),
    *("docs/games/" + name + "/README.md" for name in "hex icepop billiards drones".split()),
)


def public_inputs(path):
    if path is not None:
        for name in SUPPORT:
            p = path / name
            if not p.is_file() or p.is_symlink() or not p.resolve().is_relative_to(path):
                raise ValueError(name)
        for part in UPSTREAM:
            for p in (path / part).rglob("*"):
                if not p.is_file() or p.is_symlink() or not p.resolve().is_relative_to(path):
                    continue
                pieces = p.relative_to(path).parts
                if any(
                    f.startswith(".") or f in {"__pycache__", "node_modules", "dist"} for f in pieces
                ):
                    continue
                if p.suffix not in {".ts", ".cpp", ".json", ".md"} and p.name not in {
                    "LICENSE",
                    "COPYING",
                }:
                    continue
                yield p.relative_to(path).as_posix(), p.read_bytes()
        for name in SUPPORT:
            yield name, (path / name).read_bytes()
    else:
        with ZipFile(ARCHIVE) as current:
            for name in current.namelist():
                if name.startswith(UPSTREAM) or name in SUPPORT:
                    if "\\" in name or ".." in name.split("/"):
                        raise ValueError(name)
                    yield name, current.read(name)


def build(inputs=None):
    files = dict(public_inputs(inputs))
    required = SUPPORT | {n + "LICENSE" for n in UPSTREAM[1:]} | {"vendors/bubble/COPYING"}
    if not required.issubset(files):
        raise ValueError(f"Missing arena inputs: {sorted(required - set(files))}")
    for name in ADAPTERS:
        files[name] = (ROOT / name).read_bytes()
    buf = BytesIO()
    with ZipFile(buf, "w") as out:
        for name, data in sorted(files.items()):
            info = ZipInfo(name, (2026, 12, 27, 0, 0, 0))
            info.create_system = 3
            info.external_attr = 0o100644 << 16
            out.writestr(info, data, compress_type=ZIP_DEFLATED, compresslevel=9)
    return buf.getvalue(), len(files)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--inputs", type=Path, help="directory of extracted upstream and build inputs")
    parser.add_argument("--check", action="store_true", help="check source contents without writing")
    args = parser.parse_args()
    data, count = build(args.inputs.resolve() if args.inputs else None)
    if args.check:
        with ZipFile(ARCHIVE) as before, ZipFile(BytesIO(data)) as expected:
            if sorted(before.namelist()) != sorted(expected.namelist()) or any(
                before.read(name) != expected.read(name) for name in expected.namelist()
            ):
                raise SystemExit(
                    "Outdated component archive. Run python notices.py after editing adapters."
                )
    else:
        ARCHIVE.write_bytes(data)
    print(count, "component files", len(data), "bytes")
