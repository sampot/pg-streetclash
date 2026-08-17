#!/usr/bin/env python3
"""One-off thumbnail generator (§2.4). Requires Pillow only."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "thumbnail.png"
W, H = 640, 480

img = Image.new("RGB", (W, H), "#1a1033")
draw = ImageDraw.Draw(img)

for y in range(H):
    t = y / H
    r = int(26 + 74 * t)
    g = int(16 + 25 * t)
    b = int(51 + 20 * t)
    draw.line([(0, y), (W, y)], fill=(r, g, b))

for x in range(0, W, 70):
    draw.rectangle([x, 55, x + 55, 250], fill=(247, 183, 51, 40))
    draw.rectangle([x + 8, 70, x + 40, 76], fill=(255, 79, 184))

draw.rectangle([0, 340, W, H], fill=(48, 32, 45))
draw.rectangle([0, 340, W, 346], fill=(255, 79, 184))

def paste_char(path, x, y, flip=False, scale=0.55):
    spr = Image.open(path).convert("RGBA")
    nw, nh = int(spr.width * scale), int(spr.height * scale)
    spr = spr.resize((nw, nh), Image.Resampling.NEAREST)
    if flip:
        spr = spr.transpose(Image.FLIP_LEFT_RIGHT)
    img.paste(spr, (x - nw // 2, y - nh + 10), spr)

paste_char(ROOT / "assets/sprites/jie/punch.png", 210, 350)
paste_char(ROOT / "assets/sprites/mei/hurt.png", 430, 350, flip=True)

draw.rectangle([30, 28, 250, 50], fill=(8, 17, 29))
draw.rectangle([33, 31, 33 + int(217 * 0.78), 47], fill=(78, 240, 183))
draw.rectangle([360, 28, 580, 50], fill=(8, 17, 29))
draw.rectangle([363, 31, 363 + int(217 * 0.55), 47], fill=(255, 75, 115))

try:
    font = ImageFont.truetype("/System/Library/Fonts/PingFang.ttc", 22)
    font_big = ImageFont.truetype("/System/Library/Fonts/PingFang.ttc", 34)
except OSError:
    font = ImageFont.load_default()
    font_big = font

draw.text((30, 8), "騎樓擂台", fill=(255, 255, 255), font=font)
draw.text((295, 18), "87", fill=(255, 255, 255), font=font_big)
draw.text((380, 300), "-15", fill=(255, 224, 102), font=font_big)

img.save(OUT, format="PNG", optimize=True)
print(f"wrote {OUT} ({OUT.stat().st_size} bytes)")
