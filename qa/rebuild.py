"""In a scratch directory, rebuild the three sets of generated files and compare."""

from __future__ import annotations

import argparse
import os
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parents[1]
DESK = (
    "vendors/desk/engine.cjs",
    "static/packs/desk/geometry.js",
    "static/packs/desk/landlord.js",
    "static/packs/desk/patterns.js",
)
KART = (
    "vendors/partyplus/race.cjs",
    "static/packs/partyplus/race.js",
    "static/packs/partyplus/LICENSE.txt",
)
ARENA = ("vendors/drones.cjs", "vendors/pool.cjs", "static/packs/arena/hex.js")


def verify(offline: bool) -> None:
    npm = shutil.which("npm.cmd" if os.name == "nt" else "npm")
    if not npm:
        raise SystemExit("Install Node.js 22+ and npm, then reopen the terminal.")
    subprocess.run([sys.executable, "notices.py", "--check"], cwd=ROOT, check=True)
    install = [npm, "ci", "--ignore-scripts", "--no-audit", "--no-fund"]
    if offline:
        install.append("--offline")
    failures = []
    checked = 0
    with tempfile.TemporaryDirectory(prefix="arcade-check-") as path:
        root = Path(path).resolve()
        for part, outputs in (("desk", DESK), ("partyplus", KART), ("arena", ARENA)):
            print(f"\n[ {part} ]", flush=True)
            if part == "arena":
                work = root / "arena"
                directory = work
                with ZipFile(ROOT / "static/packs/arena/sources.zip") as bundle:
                    for entry in bundle.namelist():
                        if "\\" in entry or not (work / entry).resolve().is_relative_to(work):
                            raise ValueError(f"Bad archive member: {entry}")
                    bundle.extractall(work)
            else:
                work = root / "tables"
                directory = work / "vendors" / part
                shutil.copytree(
                    ROOT / "vendors" / part,
                    directory,
                    ignore=shutil.ignore_patterns(
                        "node_modules", "*.log", ".git", "engine.cjs", "race.cjs"
                    ),
                )
                (work / "static/packs" / part).mkdir(parents=True, exist_ok=True)
                if part == "desk":
                    license_file = "static/packs/desk/LICENSE.txt"
                    shutil.copyfile(ROOT / license_file, work / license_file)
            subprocess.run(install, cwd=directory, check=True)
            subprocess.run([npm, "--ignore-scripts", "run", "build"], cwd=directory, check=True)
            for output in outputs:
                same = (work / output).read_bytes() == (ROOT / output).read_bytes()
                print("OK" if same else "DIFF", output)
                checked += 1
                if not same:
                    failures.append(output)
    if failures:
        raise SystemExit("Generated files need updating: " + ", ".join(failures))
    print(f"{checked} generated files verified.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--offline", action="store_true", help="only use the local npm cache")
    verify(parser.parse_args().offline)
