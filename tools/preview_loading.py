"""Render a still frame of the loading scene (mirrors loading-screen.js)."""
import math
from pathlib import Path
from png_io import read_png, write_png

ROOT = Path(__file__).resolve().parent.parent
W, H, SCALE = 240, 120, 5
HORIZON_Y, OCEAN_BOTTOM, FIELD_TOP, GROUND_Y = 74, 82, 85, 92


def hx(value):
    value = value.lstrip("#")
    return (int(value[0:2], 16), int(value[2:4], 16), int(value[4:6], 16), 255)


SKY = [hx(c) for c in ["58a6ec", "68b0ee", "7abaf0", "8cc4f2", "a0cff4", "b6daf6", "cce5f8"]]
px = [[SKY[0]] * W for _ in range(H)]


def rect(x, y, w, h, colour):
    for yy in range(max(0, y), min(H, y + h)):
        for xx in range(max(0, x), min(W, x + w)):
            px[yy][xx] = colour


seed = 20250


def rnd():
    global seed
    seed = (seed * 1103515245 + 12345) & 0x7FFFFFFF
    return seed / 0x7FFFFFFF


band = math.ceil(HORIZON_Y / len(SKY))
for i, c in enumerate(SKY):
    rect(0, i * band, W, band, c)
    if i:
        for x in range(0, W, 2):
            rect(x, i * band, 1, 1, SKY[i - 1])
        for x in range(1, W, 2):
            rect(x, i * band + 1, 1, 1, SKY[i - 1])


def circle(cx, cy, r, colour):
    for y in range(-r, r + 1):
        half = int(math.sqrt(r * r - y * y))
        rect(cx - half, cy + y, half * 2 + 1, 1, colour)


shapes = [
    [[8, 9, 6], [16, 6, 7], [25, 9, 6], [32, 11, 4]],
    [[6, 6, 4], [12, 4, 5], [19, 6, 4]],
    [[10, 12, 8], [21, 8, 10], [33, 11, 8], [43, 14, 5], [5, 15, 4]],
    [[5, 5, 4], [11, 4, 4]],
    [[9, 10, 7], [19, 7, 8], [29, 10, 6]],
]
places = [(14, 14), (72, 6), (132, 20), (186, 9), (208, 38)]
for shape, (ox, oy) in zip(shapes, places):
    for x, y, r in shape:
        circle(ox + x, oy + y + 2, r, hx("cfe2f6"))
    for x, y, r in shape:
        circle(ox + x, oy + y, r, hx("ffffff"))

rect(0, HORIZON_Y, W, 2, hx("eef6fc"))
rect(0, HORIZON_Y + 2, W, OCEAN_BOTTOM - HORIZON_Y, hx("3466c8"))
rect(0, HORIZON_Y + 2, W, 1, hx("4d82dc"))
rect(0, HORIZON_Y + 5, W, 1, hx("4d82dc"))

tufts = [int(rnd() * 4) for _ in range(W)]
marks = [(rnd() * W, FIELD_TOP + 3 + int(rnd() * (H - FIELD_TOP - 4)), 2 + int(rnd() * 4)) for _ in range(34)]
sparkles = [(rnd() * W, HORIZON_Y + 2 + int(rnd() * (OCEAN_BOTTOM - HORIZON_Y - 3))) for _ in range(14)]
for i, (x, y) in enumerate(sparkles):
    if i % 2:
        rect(int(x), y, 2, 1, hx("ffffff"))

rect(0, FIELD_TOP, W, H - FIELD_TOP, hx("7cc84e"))
rect(0, H - 12, W, 12, hx("6ab842"))
for x in range(W):
    top = OCEAN_BOTTOM - tufts[x]
    rect(x, top, 1, 1, hx("b6ec80"))
    rect(x, top + 1, 1, FIELD_TOP - top - 1, hx("8fd65c"))
rect(0, FIELD_TOP, W, 1, hx("5fb43c"))
for x, y, length in marks:
    rect(int(x), y, length, 1, hx("5aa838"))

bike = read_png(ROOT / "PortfolioProject" / "Warren_Bike.png")
rx, ry = round(W * 0.56), GROUND_Y - 32
rect(rx + 2, GROUND_Y - 1, 20, 2, hx("6ab842"))
for y in range(32):
    for x in range(24):
        c = bike[3 * 32 + y][7 * 24 + x]
        if c[3] >= 128:
            px[ry + y][rx + x] = c

big = []
for row in px:
    line = [c for c in row for _ in range(SCALE)]
    big.extend([line] * SCALE)
write_png(ROOT / "tools" / "loading_preview_v2.png", big)
print("wrote tools/loading_preview_v2.png")
