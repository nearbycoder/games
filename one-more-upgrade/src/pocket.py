# /// script
# requires-python = ">=3.11"
# dependencies = [
#   "reportlab==5.2.0", "fonttools==4.69.1", "brotli==1.2.1",
#   "qrcode==8.3.1", "pillow==13.0.0", "pypdf==7.4.2"
# ]
# ///
"""Make the workshop cards from the same pairs, workshop IDs and art as the guide."""
from __future__ import annotations
import json
import sys
import subprocess
from io import BytesIO
from pathlib import Path
from urllib.parse import urlencode

import qrcode
from fontTools.ttLib import TTFont as WebFont
from fontTools.varLib.instancer import instantiateVariableFont
from pypdf import PdfReader
from reportlab.lib.colors import HexColor as color
from reportlab.lib.pagesizes import letter
from reportlab.lib.utils import ImageReader
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfgen.canvas import Canvas

ROOT = Path(__file__).resolve().parents[1]
GUIDE = "https://games.nearbycoder.com/one-more-upgrade/guide/"
BLUE, INK, DARK, PALE = "#112C40", "#1A3140", "#0C4256", "#CCD8D6"
PAPER, LIGHT = "#FFFFFF", "#F3F7F4"
BOOK = json.loads((ROOT / "guide/book.json").read_text())
PREVIEW = "--partial" in sys.argv
BOOK = [g for g in BOOK if not PREVIEW or (ROOT / "assets/media" / (g["slug"] + ".webp")).exists()]
if not PREVIEW:
    assert len(BOOK) == 8 and [g["id"] for g in BOOK] == list(range(1, 9))
assert BOOK
out = Path("tmp/pdfs/pocket-cards.pdf") if PREVIEW else ROOT / "guide/pocket-cards.pdf"
out.parent.mkdir(parents=True, exist_ok=True)
W, H = letter
cw, ch = 274, 349


def font(name, file, axes):
    face = WebFont(ROOT / "assets/fonts" / (file + ".woff2"))
    instance = instantiateVariableFont(face, axes)
    instance.flavor = None
    # Preserve the font's original timestamp so the same cards rebuild identically.
    instance.recalcTimestamp = False
    # ReportLab caches by embedded PostScript face name, including variable instances.
    for record in list(instance["name"].names):
        if record.nameID == 6:
            instance["name"].setName("ArcadeCards-" + name, 6, record.platformID, record.platEncID, record.langID)
    data = BytesIO()
    instance.save(data)
    data.seek(0)
    pdfmetrics.registerFont(TTFont(name, data))


font("Heading", "fraunces-latin-full-normal", dict(opsz=42, wght=790, SOFT=14, WONK=1))
font("Strong", "space-grotesk", dict(wght=700))
font("Body", "space-grotesk", dict(wght=470))
c = Canvas(str(out), pagesize=letter, invariant=True, pageCompression=1, lang="en-US")
c.setAuthor("Nearby Arcade")
c.setTitle("One More Upgrade | Workshop cards")
c.setSubject("Three combinations to try in each of eight free browser games.")
c.setCreator("Nearby Arcade • One More Upgrade")
width = pdfmetrics.stringWidth


def label(x, y, text, family="Body", size=10, ink=INK, *, align="left"):
    c.setFont(family, size)
    c.setFillColor(color(ink))
    draw = {"left": c.drawString, "right": c.drawRightString, "center": c.drawCentredString}
    draw[align](x, y, text)


def rule(x1, y1, x2, y2, ink=PALE, weight=0.55):
    c.setStrokeColor(color(ink))
    c.setLineWidth(weight)
    c.line(x1, y1, x2, y2)


def box(x, y, w, h, fill, outline=None, arc=0):
    c.setFillColor(color(fill))
    if outline:
        c.setStrokeColor(color(outline))
    c.setLineWidth(0.65)
    c.roundRect(x, y, w, h, arc, stroke=bool(outline), fill=1)


def marker(x, y, size, fill):
    c.setFillColor(color(fill))
    p = c.beginPath()
    p.moveTo(x, y + size)
    for dx, dy in [(0.22, 0.22), (1, 0), (0.22, -0.22), (0, -1), (-0.22, -0.22), (-1, 0), (-0.22, 0.22)]:
        p.lineTo(x + dx * size, y + dy * size)
    p.close()
    c.drawPath(p, stroke=0, fill=1)


def fit(text, family, target, size, floor, rows):
    while size >= floor - 0.01:
        lines = []
        for word in text.split():
            if lines and width(lines[-1] + " " + word, family, size) <= target:
                lines[-1] += " " + word
            else:
                lines.append(word)
        if len(lines) <= rows and all(width(s, family, size) <= target for s in lines):
            return lines, size
        size -= 0.2
    raise ValueError(f"Please shorten this workshop entry: {text}")


def lines(x, y, words, family, size, step, ink=INK):
    for i, text in enumerate(words):
        label(x, y - i * step, text, family, size, ink)


def mini(url, cx, cy):
    # These two standard mask patterns also read well on a legacy scanner
    # when the whole sheet is rasterized at two pixels per module.
    mask = {"sapline-express": 6, "encore-for-one": 0}.get(url.split("/")[-3])
    code = qrcode.QRCode(error_correction=qrcode.constants.ERROR_CORRECT_M, border=4, mask_pattern=mask)
    code.add_data(url)
    code.make(fit=True)
    rows = code.get_matrix()
    # Two whole screen pixels per module at 96 dpi. Keep the four quiet
    # modules on every side even for the slightly longer museum address.
    scale = 1.5
    side = scale * len(rows)
    assert side <= 67.5
    x, y = cx - side/2, cy - side/2
    p = c.beginPath()
    for j, row in enumerate(rows):
        start = None
        for i, dark in enumerate(row + [False]):
            if dark and start is None:
                start = i
            if not dark and start is not None:
                p.rect(x + start * scale, y + side - (j + 1) * scale, scale * (i - start), scale)
                start = None
    c.setFillColor(color("#061A29"))
    c.drawPath(p, stroke=0, fill=1)


def linked(url, x, y, w, h):
    c.linkURL(url, (x, y, x + w, y + h), relative=1, thickness=0)


def artwork(game, x, y, w, h):
    file = ROOT / "assets/media" / (game["slug"] + ".webp")
    # Include only a print-sized JPEG copy at 300 dpi in the PDF.
    photo = subprocess.check_output([
        "ffmpeg", "-v", "error", "-i", str(file), "-vf",
        "scale=416:268:force_original_aspect_ratio=increase:flags=lanczos,crop=416:268",
        "-frames:v", "1", "-pix_fmt", "yuvj444p", "-q:v", "2", "-f", "mjpeg", "-"
    ])
    original = ImageReader(BytesIO(photo))
    iw, ih = original.getSize()
    zoom = max(w / iw, h / ih)
    c.saveState()
    p = c.beginPath()
    p.roundRect(x, y, w, h, 4)
    c.clipPath(p, stroke=0)
    c.drawImage(original, x + (w - iw * zoom) / 2, y + (h - ih * zoom) / 2, iw * zoom, ih * zoom)
    c.restoreState()


def workshop(g, ox, oy):
    c.saveState()
    c.translate(ox, oy)
    shade = g["color"]
    box(0, 0, cw, ch, PAPER, "#789293", 7)
    box(4, ch - 78, cw - 8, 74, BLUE, arc=4)
    artwork(g, 9, ch - 73, 99, 64)
    head, size = fit(g["title"], "Heading", 144, 19.5, 15, 3)
    if len(head) == 3:
        head, size = fit(g["title"], "Heading", 144, 16.2, 15, 3)
    shift = 2.6 if len(head) == 3 else 0
    marker(121, ch - 18 + shift, 4.3, shade)
    label(130, ch - 21 + shift, f"{g['id']:02d}   /   {len(g['parts'])} UPGRADES", "Strong", 8.2, shade)
    lead = size * .99
    lines(117, ch - (50 + size * .24) + lead * (len(head) - 1) / 2, head, "Heading", size, lead, "#FFF4D8")
    linked(g["play"], 4, ch - 78, cw - 8, 74)
    by_id = {p["id"]: p["name"] for p in g["parts"]}
    assert len(g["builds"]) == 3
    for i, combo in enumerate(g["builds"]):
        top = ch - 83 - 66 * i
        names = " + ".join(by_id[s] for s in combo["ids"])
        name_lines, name_size = fit(names, "Strong", cw - 44, 11.2, 9.2, 1)
        words, size = fit(combo["tip"], "Body", cw - 45, 9.95, 9, 4)
        box(13.5, top - 16.5, 12, 12, shade, arc=2)
        c.acroForm.checkbox(name=g["slug"] + "-" + str(i+1), tooltip="Tried " + names + " in " + g["title"],
                            x=11.8, y=top - 15.2, size=12.5, checked=False, relative=True,
                            borderWidth=0.92, borderColor=color("#355460"), fillColor=color(PAPER),
                            textColor=color(DARK), borderStyle="solid", buttonStyle="check", forceBorder=True)
        lines(32, top - 13, name_lines, "Strong", name_size, 11, DARK)
        lines(32, top - 25.7, words, "Body", size, 10.45 if len(words) == 4 else 11.35)
        linked(GUIDE + "?" + urlencode({"game": g["slug"], "pair": i + 1}), 30, top - 60, cw - 38, 59)
        if i != 2:
            rule(32, top - 62, cw - 12, top - 62)
    rule(12, 66, cw - 12, 66)
    # Snap the centre to a whole pixel on both rows at 96 dpi.
    centre_y = round((oy + 33.5) * 4 / 3) * .75 - oy
    mini(g["play"], 36.5, centre_y)
    label(72, 43, "Scan or tap to play", "Heading", 13.3, BLUE)
    label(72, 29, "Free in your browser", "Body", 9.6, INK)
    label(72, 13, "games.nearbycoder.com", "Strong", 9, DARK)
    linked(g["play"], 6, 4, cw - 12, 58)
    c.restoreState()


expected_links = []
for start in range(0, len(BOOK), 4):
    group = BOOK[start:start+4]
    label(25, H - 27, "One More Upgrade", "Heading", 16.5, BLUE)
    marker(187, H - 21, 5.3, "#BE6D29")
    label(201, H - 26, "Workshop cards", "Strong", 11.5, DARK)
    label(W - 25, H - 26, "NEARBY ARCADE     /     " + str(start // 4 + 1) + " OF " + str((len(BOOK) + 3) // 4), "Strong", 8.5, BLUE, align="right")
    linked(GUIDE, 24, H - 34, 276, 24)
    expected_links.append(GUIDE)
    for j, game in enumerate(group):
        workshop(game, 25 + (j % 2) * 288, H - 40 - ch - (j // 2) * (ch + 12))
        expected_links.extend([game["play"]] * 2)
        expected_links.extend(GUIDE + "?" + urlencode({"game": game["slug"], "pair": i}) for i in range(1, 4))
    c.setDash(2, 2)
    rule(W / 2, 42, W / 2, H - 40, "#9AAAA8", .4)
    rule(25, 397, W-25, 397, "#9AAAA8", .4)
    c.setDash()
    label(25, 22, "Cut along the dotted lines. Tap a pair to see how it works. Check it off when you’ve tried it.", "Body", 9, INK)
    label(W - 25, 22, "Full guide", "Strong", 9.6, DARK, align="right")
    rule(W - 71, 19.5, W - 25, 19.5, DARK, .65)
    linked(GUIDE, W - 86, 15, 63, 19)
    expected_links.append(GUIDE)
    c.showPage()
c.save()
doc = PdfReader(str(out))
fields = doc.get_fields()
assert len(fields) == len(BOOK) * 3
got_links, widgets = [], []
for page in doc.pages:
    for ref in page["/Annots"]:
        ann = ref.get_object()
        if ann["/Subtype"] == "/Link":
            got_links.append(ann["/A"]["/URI"])
        elif ann["/Subtype"] == "/Widget":
            assert ann["/T"] in fields
            assert ann["/V"] == ann["/AS"] == fields[ann["/T"]]["/V"] == "/Off"
            assert "/Yes" in ann["/AP"]["/N"] and "/Off" in ann["/AP"]["/N"]
            widgets.append(ann["/T"])
assert set(widgets) == set(fields)
assert sorted(got_links) == sorted(expected_links)
print(f"{out} • {len(doc.pages)} sheets • {len(widgets)} challenges • {len(got_links)} links")
