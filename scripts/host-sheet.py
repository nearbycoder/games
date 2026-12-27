#!/usr/bin/env python3
"""Build the optional print-and-play score sheet. See i-had-it/README.md."""

# SPDX-License-Identifier: MIT
import json
import os
import re
import subprocess
from argparse import ArgumentParser
from io import BytesIO
from pathlib import Path

from pypdf import PdfReader
from reportlab import rl_config
from reportlab.lib import colors
from reportlab.lib.utils import ImageReader
from reportlab.pdfbase import pdfmetrics as fm
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfgen import canvas

root = Path(__file__).resolve().parents[1]
parser = ArgumentParser(description=__doc__)
parser.add_argument(
    "--covers",
    type=Path,
    help="Optional directory of full-resolution <game-id>.jpg covers",
)
parser.add_argument(
    "--fonts",
    type=Path,
    default=Path("/usr/share/fonts/TTF"),
    help="Directory of Fira Sans, Fira Sans Condensed and DejaVu Sans Mono TTFs",
)
parser.add_argument("--output", type=Path, default=root / "i-had-it/host-sheet.pdf")
args = parser.parse_args()
script = "require('./i-had-it/lineup.js');process.stdout.write(JSON.stringify(globalThis.gameNightLineup))"
games = json.loads(subprocess.check_output(["node", "-e", script], cwd=root))
if len(games) != 8:
    raise ValueError("The host sheet has eight slots")
home = "https://games.nearbycoder.com/i-had-it/"
credits = "https://github.com/nearbycoder/games/tree/main/i-had-it"
out = args.output
# Let identical copies of these covers, fonts and scripts produce the same PDF.
os.environ.setdefault("SOURCE_DATE_EPOCH", "1798368346")
rl_config.useA85 = 0
for alias, f in [
    ("head", "FiraSansCondensed-Heavy"),
    ("body", "FiraSans-Regular"),
    ("label", "FiraSans-Bold"),
    ("hero", "FiraSansCondensed-HeavyItalic"),
    ("num", "DejaVuSansMono-Bold"),
]:
    fm.registerFont(TTFont(alias, str(args.fonts / (f + ".ttf"))))
H = 792
W = 612
buf = BytesIO()
c = canvas.Canvas(buf, pagesize=(W, H), pageCompression=1, lang="en-US")
c.setTitle("I Had It.  /  The game night host sheet")
c.setAuthor("nearbycoder")
c.setCreator("I Had It.  /  Nearby Arcade")
c.setSubject(
    "Eight solo challenges, direct game links, trailer cues and a fillable score sheet"
)
ink = "#172129"
slate = "#415360"
line = "#bbc5c7"
blue = "#155071"
green = "#def266"
rgb = colors.HexColor


def rect(x, t, w, h, color):
    c.setFillColor(rgb(color))
    c.rect(x, H - t - h, w, h, stroke=0, fill=1)


def link(x, t, w, h, url):
    c.linkURL(url, (x, H - t - h, x + w, H - t), relative=0, thickness=0)


def rule(x, t, w, color=ink, th=0.7):
    rect(x, t, w, th, color)


def txt(x, t, s, f="body", sz=10, color=ink, limit=None, right=False):
    w = fm.stringWidth(s, f, sz)
    if limit and w > limit + 0.12:
        raise ValueError(("too wide", s, round(w, 2), limit))
    c.setFillColor(rgb(color))
    c.setFont(f, sz)
    (c.drawRightString if right else c.drawString)(x, H - t, s)
    return w


def para(x, t, s, w, sz=11, dy=13, f="body", color=ink, maxlines=2):
    a = []
    for wd in s.split():
        if not a or fm.stringWidth(a[-1] + " " + wd, f, sz) > w:
            a.append(wd)
        else:
            a[-1] += " " + wd
    if len(a) > maxlines:
        raise ValueError(("too long", len(a), a))
    if len(a) == 2:
        words = s.split()
        options = [
            (" ".join(words[:k]), " ".join(words[k:])) for k in range(1, len(words))
        ]

        def balance(pair):
            a, b = (fm.stringWidth(z, f, sz) for z in pair)
            return abs(a - b) + (8 if a < b else 0) if max(a, b) <= w else float("inf")

        a = min(options, key=balance)
    for i, v in enumerate(a):
        txt(x, t + dy * i, v, f, sz, color, w)
    return len(a)


def stamp(n):
    return f"{n // 60:02}:{n % 60:02}"


def qr(x, t, w, url):
    mat = (
        subprocess.check_output(
            ["qrencode", "-t", "ASCII", "-l", "M", "-m", "4", "-o", "-", url]
        )
        .decode()
        .splitlines()
    )
    n = len(mat)
    if not n or not all(len(row) == n * 2 for row in mat):
        raise ValueError("Unexpected qrencode output")
    cell = w / n
    path = c.beginPath()
    for i, row in enumerate(mat):
        for m in re.finditer("(?:##)+", row):
            first = m.start() // 2
            path.rect(
                x + first * cell,
                H - t - (i + 1) * cell,
                (m.end() - m.start()) / 2 * cell + 0.04,
                cell + 0.04,
            )
    c.setFillColor(rgb(ink))
    c.drawPath(path, fill=1, stroke=0, fillMode=1)
    link(x, t, w, w, url)


def ticket(x, t):
    c.saveState()
    c.translate(x, H - t)
    c.scale(0.67, -0.67)
    c.setFillColor(rgb(ink))
    p = c.beginPath()
    p.moveTo(8, 0)
    for pt in [(47, 0), (44, 9), (52, 10), (49, 28)]:
        p.lineTo(*pt)
    p.curveTo(47, 44, 38, 51, 21, 53)
    for pt in [(6, 49), (9, 27), (0, 26), (2, 15), (10, 15)]:
        p.lineTo(*pt)
    p.close()
    c.drawPath(p, fill=1, stroke=0)
    c.setFillColor(rgb(green))
    for j in [16, 31]:
        p = c.beginPath()
        p.moveTo(j, 15)
        p.lineTo(j + 6, 15)
        p.lineTo(j + 4, 24)
        p.lineTo(j - 2, 24)
        p.close()
        c.drawPath(p, fill=1, stroke=0)
    c.setStrokeColor(rgb(green))
    c.setLineWidth(4)
    c.bezier(16, 37, 21, 30, 29, 30, 34, 37)
    c.restoreState()


def fields(i, y):
    key = f"game{i + 1}"
    label = games[i]["title"]
    c.acroForm.textfield(
        name=key + "-misses",
        tooltip=label + " | " + words[i].lower(),
        x=76,
        y=H - y - 15,
        width=37,
        height=16,
        borderColor=rgb(slate),
        borderStyle="underlined",
        borderWidth=0.9,
        fillColor=colors.white,
        textColor=rgb(ink),
        fontName="Helvetica-Bold",
        fontSize=10,
        maxlen=5,
    )
    c.acroForm.checkbox(
        name=key + "-clear",
        tooltip=label + " | Challenge cleared",
        x=151,
        y=H - y - 14,
        size=13,
        fillColor=colors.white,
        borderColor=rgb(slate),
        textColor=rgb(ink),
        checked=False,
        borderWidth=1,
        fieldFlags="",
    )
    txt(31, y + 11, words[i], "num", 8.35, slate, 45)
    txt(119, y + 11, "CLEAR", "num", 8.35, slate, 29)


words = ["FALLS", "RECOILS", "BITES", "SKIDS", "REJECTS", "FALLS", "POPS", "SPILLS"]
controls = [
    "Hold D to jog. Charge Space and release to hop. Hold A and Shift together to catch a slide.",
    "W and S tilt. Hold Space to feed. Brake with Shift and lower the case to press the button.",
    "Hold Z or X for a prop. Steer with the arrows. Transfer the weight before the pad peels off.",
    "Hold A or D to turn, both to drive. Let go to coast. Space digs in both heels and costs clean panels.",
    "Hold A, S and D to bend. Squeeze and release Space. Both ears and the nose have to stay framed.",
    "Roll with A and D. Space kicks out the rays. Turn in the air to choose which ray lands first.",
    "Aim with arrows. Pinch with A and D. Roll with W and S. Shift finds the fold. R lets go.",
    "Select with arrows. Hold Enter and trace. Add Shift for sideways moves. Space blocks a spill.",
]
call = [
    "Count with me. Do we have all six, or is the last dad still in the air?",
    "The tape has twenty spare centimeters. How much did that mug handle just cost us?",
    "Which tooth should we trust now that we’re carrying the popcorn back?",
    "Point to the last patch of dull wood. Can we still turn around when it’s gone?",
    "Which ear is going to ruin this photograph? You have three ticks to call it.",
    "Pick a balcony on the way down. Can we catch it before the bakery goes dark?",
    "Which head is about to lose an ear? Watch where the twist goes when I let go.",
    "The line forks here. We have one glove. Which half of the city do we save?",
]
if not len(words) == len(call) == len(controls) == len(games):
    raise ValueError("Each challenge needs a counter, prompt and control guide")

for page in range(2):
    first = 4 * page
    c.bookmarkPage("side" + str(page + 1))
    c.addOutlineEntry(
        ("Games 01 to 04" if not page else "Games 05 to 08"), "side" + str(page + 1), 0
    )
    ticket(29, 25)
    txt(72, 55, "I HAD IT.", "hero", 37, ink, 145)
    rect(218, 26, 93, 15, green)
    txt(224, 36.8, "HOST SHEET   0" + str(page + 1), "num", 8.9, ink, 85)
    txt(219, 54, "One player. Eight chances to jinx it.", "label", 10, ink, 230)
    txt(
        582,
        36,
        "GAME NIGHT  /  " + ("01-04" if not page else "05-08"),
        "num",
        9.8,
        slate,
        150,
        right=True,
    )
    txt(582, 54, "games.nearbycoder.com/i-had-it/", "label", 9.8, blue, 187, right=True)
    link(403, 42, 181, 17, home)
    txt(
        30,
        80,
        "Open a cover or scan its code to play. Click a time to watch that trailer. Write in the count and tick each win.",
        "body",
        10.35,
        slate,
        552,
    )
    for row in range(4):
        i = first + row
        g = games[i]
        elapsed = sum(x["seconds"] for x in games[:i])
        game = g["title"]
        y = 92 + row * 151
        rule(30, y, 552, ink if row == 0 else line, 1.5 if row == 0 else 0.9)
        x = 30
        cw = 135
        ch = cw * 9 / 16
        cover = (
            args.covers / (g["id"] + ".jpg")
            if args.covers
            else root / "assets/covers" / (g["id"] + ".webp")
        )
        image = ImageReader(str(cover))
        c.drawImage(
            image,
            x,
            H - y - 13 - ch,
            width=cw,
            height=ch,
            preserveAspectRatio=True,
            anchor="c",
        )
        link(x, y + 13, cw, ch, g["play"])
        tm = stamp(elapsed) + "   /   " + str(g["seconds"]) + " SEC"
        rect(30, y + 94, 135, 17, "#ecf1f2")
        p = c.beginPath()
        p.moveTo(38, H - y - 98.5)
        p.lineTo(38, H - y - 106.5)
        p.lineTo(45, H - y - 102.5)
        p.close()
        c.setFillColor(rgb(blue))
        c.drawPath(p, stroke=0, fill=1)
        txt(52, y + 106, tm, "num", 9.25, blue, 112)
        link(30, y + 93, 135, 19, g["video"])
        fields(i, y + 120)
        rect(181, y + 13, 24, 19, g["ink"])
        txt(186, y + 26.5, f"{i + 1:02}", "num", 11.3, ink, 16)
        titlewidth = txt(212, y + 28.5, game, "head", 18.9, ink, 290)
        link(181, y + 10, titlewidth + 33, 25, g["play"])
        para(181, y + 46, g["challenge"], 322, 10.65, 12.5, "label")
        qr(504, y + 6, 82, g["play"])
        txt(181, y + 81, "ON AIR", "num", 8.8, blue, 49)
        para(231, y + 81, "“" + call[i] + "”", 270, 10.45, 13, "body", ink)
        txt(181, y + 116, "KEYS", "num", 8.8, blue, 49)
        para(231, y + 116, controls[i], 347, 10.45, 13, "body", ink)
    rule(30, 696, 552, ink, 1.5)
    txt(30, 716, "OBS", "head", 13)
    txt(
        63,
        715,
        "Add Counter.html as a local browser source at 1120 × 188. Choose Interact to use these keys.",
        "body",
        10,
        ink,
        518,
    )
    rect(30, 724, 552, 21, "#ebf0f1")
    txt(
        38,
        738,
        "1 to 8   Select game        +   Add one        -   Undo one        W   Toggle clear        Shift + R   Reset game",
        "label",
        10.35,
        ink,
        542,
    )
    txt(
        30,
        761,
        "Score here or in OBS. Each keeps its own count.",
        "body",
        9.25,
        slate,
        263,
    )
    url = home + "stream-kit.zip"
    for right, title, u in [
        (453, "Download stream kit", url),
        (582, "Art credits & source", credits),
    ]:
        tw = txt(right, 761, title, "label", 9.25, blue, 127, True)
        link(right - tw - 3, 749, tw + 6, 17, u)
    c.showPage()
c.save()

# Validate the form, the appearance streams and all destinations before replacing the file.
pdf = PdfReader(buf)
fields_by_name = pdf.get_fields()
destinations = []
widgets = set()
for page in pdf.pages:
    for ref in page["/Annots"]:
        a = ref.get_object()
        if a["/Subtype"] == "/Link":
            destinations.append(str(a["/A"]["/URI"]))
        elif a["/Subtype"] == "/Widget":
            name = a["/T"]
            widgets.add(name)
            if fields_by_name[name]["/V"] != a["/V"] or not a["/AP"]["/N"]:
                raise ValueError("Incomplete field " + name)
if len(pdf.pages) != 2 or len(widgets) != 16 or widgets != set(fields_by_name):
    raise ValueError("Missing scores or pages")
for game in games:
    if destinations.count(game["play"]) != 3 or destinations.count(game["video"]) != 1:
        raise ValueError("Missing game or trailer link for " + game["id"])
out.write_bytes(buf.getvalue())
print(
    f"Wrote {out.name} with {len(widgets)} score fields and {len(destinations)} links."
)
