"""Finish the checked desktop package without loading the entire library into RAM."""
import shutil
import subprocess
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile

ROOT = Path(__file__).resolve().parent.parent
GENERATED = ROOT / "site/generated"


def package():
    subprocess.run(["node", "tools/library-lock.mjs"], cwd=ROOT, check=True)
    library = ROOT / "public/library"
    files = sorted(p for p in library.rglob("*") if p.is_file())
    output = GENERATED / "Mazat.zip"
    shutil.copyfile(GENERATED / "studio-base.zip", output)
    with ZipFile(output, "a", compression=ZIP_DEFLATED, compresslevel=4) as archive:
        for path in files:
            archive.write(path, path.relative_to(ROOT).as_posix())
    with ZipFile(output) as archive:
        for path in files:
            key = path.relative_to(ROOT).as_posix()
            if archive.read(key) != path.read_bytes():
                raise RuntimeError("Incorrect packaged asset " + key)
        for key in ("dist/index.html", "launch.py", "tools/mcp.js", "tools/create.mjs", "AGENTS.md", "tools/pieces.mjs", "examples/wardrobe.json"):
            archive.getinfo(key)
    if output.stat().st_size >= 2**31:
        raise RuntimeError("Package too large for GitHub Releases")
    print(f"Verified {len(files)} library assets in {output} ({output.stat().st_size:,} bytes)")


if __name__ == "__main__":
    package()
