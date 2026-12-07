"""Export the project documents in docs/ to PDF next to their Markdown files.

Run:  python scripts/make-doc-pdfs.py            (needs Microsoft Edge or Google Chrome)
Each PDF keeps images and tables and repeats the author footer on every page.
"""

from __future__ import annotations

import subprocess
import tempfile
import time
from pathlib import Path

from markdown_it import MarkdownIt

ROOT = Path(__file__).resolve().parent.parent
DOCS = ROOT / "docs"
DOCUMENTS = ["portfolio-case-study.md", "technical-handover-guide.md", "non-technical-guide.md"]
FOOTER = "Author: Prashad Madushanka (AI and IT Team)"
BROWSERS = [
    Path("C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe"),
    Path("C:/Program Files/Microsoft/Edge/Application/msedge.exe"),
    Path("C:/Program Files/Google/Chrome/Application/chrome.exe"),
]

CSS = f"""
@page {{ size: A4; margin: 16mm 16mm 20mm;
  @bottom-left {{ content: "{FOOTER}"; font: 8.5pt Montserrat, Arial, sans-serif; color: #4a4c40; }}
  @bottom-right {{ content: "Page " counter(page) " of " counter(pages); font: 8.5pt Montserrat, Arial, sans-serif; color: #4a4c40; }} }}
body {{ font-family: Montserrat, "Segoe UI", Arial, sans-serif; color: #23251f; font-size: 10.5pt; line-height: 1.5; }}
h1 {{ background: #7d806e; color: #fff; font-style: italic; font-weight: 800; font-size: 20pt; padding: 12px 16px; border-radius: 8px; margin: 0 0 14px; }}
h2, h3 {{ break-after: avoid; page-break-after: avoid; }}
h2 {{ color: #5f6352; font-size: 13.5pt; margin: 18px 0 6px; border-bottom: 2px solid #f7ff99; padding-bottom: 2px; }}
h3 {{ color: #4a4c40; font-size: 11.5pt; margin: 14px 0 4px; }}
img {{ max-width: 140px; border-radius: 8px; display: block; margin: 6px 0 10px; }}
table {{ width: 100%; border-collapse: collapse; margin: 8px 0 12px; font-size: 9pt; page-break-inside: auto; }}
tr {{ page-break-inside: avoid; }}
th {{ background: #7d806e; color: #fff; text-align: left; padding: 5px 7px; }}
td {{ border-bottom: 1px solid #d9dbd0; padding: 5px 7px; vertical-align: top; }}
tr:nth-child(even) td {{ background: #f4f5ef; }}
code {{ font-family: Consolas, monospace; font-size: 8.5pt; background: #eceee4; padding: 0 3px; border-radius: 3px; }}
pre {{ background: #f4f5ef; border-left: 4px solid #7d806e; padding: 8px 10px; font-size: 7.2pt; line-height: 1.35; white-space: pre; overflow: hidden; page-break-inside: avoid; }}
pre code {{ background: none; padding: 0; }}
blockquote {{ border-left: 4px solid #7d806e; margin: 8px 0; padding: 2px 12px; color: #4a4c40; }}
hr {{ border: 0; border-top: 1px solid #8a8c7a; margin: 18px 0 10px; }}
a {{ color: #5f6352; }}
"""


def find_browser() -> Path:
    for browser in BROWSERS:
        if browser.exists():
            return browser
    raise SystemExit("Install Microsoft Edge or Google Chrome to make the PDFs.")


def to_html(markdown_path: Path) -> str:
    md = MarkdownIt("commonmark", {"breaks": True}).enable("table")  # single line breaks kept (profile lines)
    body = md.render(markdown_path.read_text(encoding="utf-8"))
    title = markdown_path.stem.replace("-", " ").title()
    fonts = "https://fonts.googleapis.com/css2?family=Montserrat:ital,wght@0,400;0,700;1,800&display=swap"
    return (f'<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8"><title>{title}</title>'
            f'<link href="{fonts}" rel="stylesheet"><style>{CSS}</style></head><body>{body}</body></html>')


def print_pdf(browser: Path, html_path: Path, pdf_path: Path) -> None:
    pdf_path.unlink(missing_ok=True)
    profile = Path(tempfile.gettempdir()) / "doc-pdf-print-profile"  # stops hand-off to an open browser window
    subprocess.run([str(browser), f"--user-data-dir={profile}", "--headless=new", "--disable-gpu",
                    "--no-pdf-header-footer", "--virtual-time-budget=15000", f"--print-to-pdf={pdf_path}",
                    html_path.as_uri()], check=False, timeout=180, capture_output=True)
    last = -1
    for _ in range(120):  # the launcher can return before the file is finished
        size = pdf_path.stat().st_size if pdf_path.exists() else 0
        if size > 0 and size == last:
            return
        last = size
        time.sleep(0.5)
    raise SystemExit(f"The browser did not create {pdf_path.name}.")


def main() -> None:
    browser = find_browser()
    for name in DOCUMENTS:
        md_path = DOCS / name
        html_path = md_path.with_suffix(".print.html")  # same folder, so relative image paths work
        html_path.write_text(to_html(md_path), encoding="utf-8")
        try:
            print_pdf(browser, html_path, md_path.with_suffix(".pdf"))
        finally:
            html_path.unlink(missing_ok=True)
        print("wrote", md_path.with_suffix(".pdf"))


if __name__ == "__main__":
    main()
