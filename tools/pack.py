"""Packs the built page, the guide, the read-me, the test reports and the committed sources into a ZIP.

Usage: python3 tools/pack.py <folder for the ZIP> <folder with the test reports>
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
reports = pathlib.Path(sys.argv[2])
target = pathlib.Path(sys.argv[1]) / f"{top}.zip"
source = zipfile.ZipFile(io.BytesIO(git("archive", "--format=zip", "HEAD")))
with zipfile.ZipFile(target, "w", zipfile.ZIP_DEFLATED) as out:
    for name in ("Future Simulator.html", "Guide.html"):
        out.write(root / "dist" / name, f"{top}/{name}")
    for inside, name in {"docs/zip-readme.md": "README.md", "docs/zip-result.md": "RESULT.md", "LICENSE": "LICENSE.txt", "upgrade-rules.json": "upgrade-rules.json",
                         "examples/example-student.json": "examples/Example inputs.json", "examples/Example note.md": "examples/Example note.md",
                         "examples/Example money-summary.json": "examples/Example money-summary.json"}.items():
        out.write(root / inside, f"{top}/{name}")
    for report in sorted(reports.iterdir()):
        if report.is_file():
            out.write(report, f"{top}/test-report/{report.name}")
    for name in source.namelist():
        if not name.endswith("/"):
            out.writestr(f"{top}/Source code/{name}", source.read(name))
print(f"Packed {target.name}, {target.stat().st_size // 1024} KB")
