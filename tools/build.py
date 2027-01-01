"""Bundle src/ into one self-contained index.html.

Usage: python3 tools/build.py

Every file in src/ is an ES module. The build sorts them by their imports, strips
the import and export keywords and puts them in one script. That only works if
top-level names are unique across all files, so the build checks that.
"""

import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "src"
IMPORT = re.compile(r"^import\s+(?:\{[^}]*\}\s+from\s+)?'([^']+)';\n", re.M)
TOP_LEVEL = re.compile(r"^(?:export )?(?:const|let|function\*?|class|async function) ([A-Za-z_$][\w$]*)", re.M)


def collect(path, ordered, visiting=()):
    if path in visiting:
        sys.exit(f"Import cycle: {' -> '.join(p.name for p in (*visiting, path))}")
    if path in ordered:
        return
    text = path.read_text(encoding="utf-8")
    for target in IMPORT.findall(text):
        collect((path.parent / target).resolve(), ordered, (*visiting, path))
    ordered[path] = text


def main():
    modules = {}
    collect(SRC / "main.js", modules)

    owners = {}
    for path, text in modules.items():
        for name in TOP_LEVEL.findall(text):
            if name in owners:
                sys.exit(f"'{name}' is defined in both {owners[name].name} and {path.name}")
            owners[name] = path

    unused = {p.resolve() for p in SRC.rglob("*.js")} - set(modules)
    if unused:
        print("Not imported:", ", ".join(sorted(p.name for p in unused)))

    script = "\n".join(
        f"// ---- {path.relative_to(SRC)}\n" + re.sub(r"^export ", "", IMPORT.sub("", text), flags=re.M)
        for path, text in modules.items()
    )
    page = (SRC / "template.html").read_text(encoding="utf-8")
    page = page.replace("/* STYLE */", (SRC / "style.css").read_text(encoding="utf-8"))
    page = page.replace("/* SCRIPT */", script)
    (ROOT / "index.html").write_text(page, encoding="utf-8")
    print(f"Wrote index.html: {len(page.encode()) / 1024:.0f} KB from {len(modules)} modules")


if __name__ == "__main__":
    main()
