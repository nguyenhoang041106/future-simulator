"""Packs the built page, the read-me and the committed sources into a ZIP.

Usage: python3 tools/pack.py <folder for the ZIP>
"""
import json, pathlib, subprocess, sys, zipfile, io

root = pathlib.Path(__file__).resolve().parent.parent
git = lambda *a: subprocess.run(["git", "-C", str(root), *a], check=True, capture_output=True).stdout
if git("status", "--porcelain").strip():
    sys.exit("Commit first: the ZIP holds committed sources only.")
subprocess.run(["node", str(root / "tools/build.js")], check=True)
if git("status", "--porcelain").strip():
    sys.exit("The build changed a committed document. Commit it, then pack again.")

version = json.loads((root / "package.json").read_text())["version"]
top = f"Future Simulator {version}"
target = pathlib.Path(sys.argv[1]) / f"{top}.zip"
source = zipfile.ZipFile(io.BytesIO(git("archive", "--format=zip", "HEAD")))
with zipfile.ZipFile(target, "w", zipfile.ZIP_DEFLATED) as out:
    out.writestr(f"{top}/READ ME.txt", (root / "docs/READ ME.txt").read_text(encoding="utf-8").replace("\n", "\r\n"))
    out.write(root / "LICENSE", f"{top}/LICENSE.txt")
    out.write(root / "dist/Future Simulator.html", f"{top}/Future Simulator.html")
    out.write(root / "examples/example-student.json", f"{top}/Example inputs.json")
    for name in source.namelist():
        if not name.endswith("/"):
            out.writestr(f"{top}/Source code/{name}", source.read(name))
print(f"Packed {target.name}, {target.stat().st_size // 1024} KB")
