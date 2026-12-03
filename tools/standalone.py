"""Bundle the local scripts into one offline HTML file."""
import argparse
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SCRIPT = re.compile(r"""<script\s+src=["']([\w./-]+\.js)["']\s*>\s*</script>""", re.I)


def inline_script(match):
    source = (ROOT / match[1]).resolve()
    source.relative_to(ROOT)
    js = source.read_text(encoding="utf-8")
    if "</script" in js.lower():
        raise ValueError(f"Closing script tag in {source.name}")
    return f"<script>\n{js}\n</script>"


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("output", type=Path)
    parser.add_argument("--source", default="index.html", help="Source HTML relative to project root")
    args = parser.parse_args()
    source = (ROOT / args.source).resolve()
    source.relative_to(ROOT)
    output = args.output.resolve()
    if output == source:
        parser.error("Choose a different output file from the HTML source")
    html = source.read_text(encoding="utf-8")
    html, count = SCRIPT.subn(inline_script, html)
    if not count or re.search(r"<script[^>]+\bsrc\s*=", html, re.I):
        raise ValueError("Expected all script sources to be bundled")
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_text(html, encoding="utf-8")
