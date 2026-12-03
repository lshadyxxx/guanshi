"""Build the self-hosted heading face for the guanshi P1 v2 prototype.

Source: Noto Sans SC variable font (SIL OFL 1.1). The script pins the
weight axis at 900, keeps only the characters the prototype uses (every
non-ASCII character in src/, data/ and index.html, plus printable ASCII and
common CJK punctuation), and renames the family to "GS Head", as the OFL
asks of Modified Versions. Output is WOFF (zlib), so no brotli is needed.

Usage:
    python -I tools/build-head-font.py [path/to/NotoSansSC-VF.ttf]

Rerun after adding new heading text; characters outside the subset fall
back to the system sans.
"""
import hashlib
import pathlib
import sys

from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

ROOT = pathlib.Path(__file__).resolve().parent.parent
SRC = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else "C:/Windows/Fonts/NotoSansSC-VF.ttf")
OUT = ROOT / "vendor" / "fonts" / "gs-head-900-subset.woff"
LICENSE = ROOT / "vendor" / "fonts" / "LICENSE-NotoSansSC-OFL.txt"
OFL_BODY = ROOT / "vendor" / "fonts" / "LICENSE-Archivo-OFL.txt"


def charset():
    chars = {chr(c) for c in range(0x20, 0x7F)}
    chars |= set("·—–…“”‘’、。，；：？！（）《》【】「」～￥→←↑↓×−")
    files = sorted((ROOT / "src").glob("*.jsx")) + sorted(p for p in (ROOT / "data").glob("*") if p.is_file()) + [ROOT / "index.html"]
    for f in files:
        chars |= {ch for ch in f.read_text(encoding="utf-8") if ord(ch) >= 0x80}
    return "".join(sorted(chars))


def main():
    sys.stdout.reconfigure(encoding="utf-8")
    font = TTFont(str(SRC))
    names = {r.nameID: r.toUnicode() for r in font["name"].names if r.platformID == 3 and r.langID == 0x409}
    if "SIL Open Font License" not in names.get(13, "") or "Noto Sans SC" not in names.get(1, ""):
        sys.exit("source is not the OFL Noto Sans SC font; stopping")

    text = charset()
    opts = subset.Options()
    opts.hinting = False
    opts.name_IDs = ["*"]
    opts.name_languages = ["*"]
    sub = subset.Subsetter(options=opts)
    sub.populate(text=text)
    sub.subset(font)

    font = instancer.instantiateVariableFont(font, {"wght": 900})
    font["OS/2"].usWeightClass = 900
    if "STAT" in font:
        del font["STAT"]  # static face; STAT would point at name records replaced below

    name = font["name"]
    name.names = []
    fields = {
        0: names[0],
        1: "GS Head",
        2: "Regular",
        3: "1.000;GSHD;GSHead-Black",
        4: "GS Head",
        5: "Version 1.000; weight-900 subset of Noto Sans SC " + names.get(5, ""),
        6: "GSHead-Black",
        7: names.get(7, ""),
        8: names.get(8, ""),
        9: names.get(9, ""),
        10: "Modified Version of Noto Sans SC under SIL OFL 1.1: weight 900 instance, subset for guanshi prototype headings.",
        11: names.get(11, ""),
        13: names[13],
        14: names.get(14, ""),
    }
    for i, s in fields.items():
        if s:
            name.setName(s, i, 3, 1, 0x409)

    font.flavor = "woff"
    OUT.parent.mkdir(parents=True, exist_ok=True)
    font.save(str(OUT))

    digest = hashlib.sha256(SRC.read_bytes()).hexdigest()
    body = OFL_BODY.read_text(encoding="utf-8")
    body = body[body.index("This Font Software is licensed"):]
    LICENSE.write_text(
        names[0] + "\n\n"
        "gs-head-900-subset.woff is a Modified Version of Noto Sans SC, family renamed to \"GS Head\".\n"
        "Changes: weight axis pinned at 900, glyphs subset to the prototype's characters, hinting removed.\n"
        "Source file: " + SRC.name + " (" + names.get(5, "") + "), SHA-256 " + digest + ".\n"
        "Built by tools/build-head-font.py with fontTools.\n\n" + body,
        encoding="utf-8",
    )
    print(f"chars {len(text)}  glyphs {font['maxp'].numGlyphs}  size {OUT.stat().st_size / 1024:.1f} KiB")


if __name__ == "__main__":
    main()
