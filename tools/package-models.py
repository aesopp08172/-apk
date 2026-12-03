"""Package the published GLBs with the code needed to regenerate them."""
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

ROOT = Path(__file__).resolve().parents[1]
FILES = [*sorted((ROOT / "assets/models").glob("*.glb")),
         ROOT / "models.js", ROOT / "model-surface.js", ROOT / "tools/export-models.cjs"]

if __name__ == "__main__":
    with ZipFile(ROOT / "downloads/Models.zip", "w") as archive:
        for path in FILES:
            entry = ZipInfo(path.relative_to(ROOT).as_posix(), (2026, 1, 1, 0, 0, 0))
            entry.compress_type = ZIP_DEFLATED
            entry.external_attr = 0o100644 << 16
            archive.writestr(entry, path.read_bytes())
