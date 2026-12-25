"""Generate PortfolioProject/Warren_Bike.png (Gen 4 style bike).

Layout: 12 columns x 4 rows of 24x32 frames.
    Rows:    0 = DOWN, 1 = UP, 2 = LEFT, 3 = RIGHT
    Columns: 0-5 idle (identical), 6-9 riding phases 0-3,
             10-11 repeat phases 0-1 (padding so the sheet stays 12 wide)

The rider is Warren's real idle frame from Warren.png (hair, face, shirt,
backpack) for the matching direction. Only the arms, legs, and bike are drawn
here, pixel by pixel. The game draws frames at 1.5x (24x32 -> 36x48 world
pixels), the same scale as the walking sprite, so Warren never changes size.

Run from the project root:
    python tools/generate_bike.py                 # writes the sheet + preview
    python tools/generate_bike.py --preview-only  # preview only
"""

import sys
from pathlib import Path
from png_io import read_png, write_png

ROOT = Path(__file__).resolve().parent.parent
SOURCE = ROOT / "PortfolioProject" / "Warren.png"
OUTPUT = ROOT / "PortfolioProject" / "Warren_Bike.png"
PREVIEW = ROOT / "tools" / "bike_preview.png"

FRAME_W, FRAME_H = 24, 32
COLUMNS, ROWS = 12, 4
RIDER_DX, RIDER_DY = 4, -6      # Lifts Warren so he sits above the bike.
TORSO_FIRST, TORSO_LAST = 10, 28  # Warren rows copied: top of hair to belt.


def hex_colour(value):
    return (int(value[0:2], 16), int(value[2:4], 16), int(value[4:6], 16), 255)


C = {
    # Warren's own palette (sampled from Warren.png).
    "outline": hex_colour("3A3A50"),
    "skin": hex_colour("FFB893"),
    "skin_shade": hex_colour("F69784"),
    "suit": hex_colour("F5AA14"),        # His yellow outfit (legs too).
    "suit_shade": hex_colour("ED931E"),
    "shoe": hex_colour("EBE4F2"),
    # Bike palette: red and black.
    "tire": hex_colour("1E1C26"),
    "rim": hex_colour("7C8490"),
    "shine": hex_colour("F2F6FA"),
    "hub": hex_colour("B9C1CA"),
    "red": hex_colour("D8392B"),
    "red_dark": hex_colour("962320"),
    "red_light": hex_colour("F4765F"),
    "metal": hex_colour("A4ADB8"),
    "metal_dark": hex_colour("4A505C"),
    "seat": hex_colour("2A2632"),
}
CLEAR = (0, 0, 0, 0)


class Frame:
    def __init__(self, mirror=False):
        self.px = [[CLEAR] * FRAME_W for _ in range(FRAME_H)]
        self.mirror = mirror   # Mirrors drawing calls for left-facing frames.

    def _x(self, x):
        return FRAME_W - 1 - x if self.mirror else x

    def put(self, x, y, colour, raw=False):
        x = x if raw else self._x(x)
        if 0 <= x < FRAME_W and 0 <= y < FRAME_H:
            self.px[y][x] = C[colour] if isinstance(colour, str) else colour

    def line(self, x0, y0, x1, y1, colour):
        """Bresenham line: single-pixel steps, no anti-aliasing."""
        dx, dy = abs(x1 - x0), -abs(y1 - y0)
        sx, sy = (1 if x0 < x1 else -1), (1 if y0 < y1 else -1)
        err = dx + dy
        while True:
            self.put(x0, y0, colour)
            if x0 == x1 and y0 == y1:
                break
            e2 = 2 * err
            if e2 >= dy:
                err += dy
                x0 += sx
            if e2 <= dx:
                err += dx
                y0 += sy

    def stamp(self, x, y, art, legend):
        """Draw ASCII art; '.' is transparent."""
        for row_index, row in enumerate(art):
            for col_index, ch in enumerate(row):
                if ch != ".":
                    self.put(x + col_index, y + row_index, legend[ch])


def paste_rider(frame, sheet, direction_row, skip=None, fill=None):
    """Paste Warren's idle frame (never mirrored, so his real art is kept).

    skip(x, y) drops source pixels (the hanging arm); fill(x, y) returns a
    colour name to paint instead (the shirt behind that arm)."""
    for y in range(TORSO_FIRST, TORSO_LAST + 1):
        for x in range(16):
            colour = sheet[direction_row * 32 + y][x]
            if colour[3] < 128:
                continue
            target_x, target_y = x + RIDER_DX, y + RIDER_DY
            if skip and skip(x, y):
                if fill:
                    frame.put(target_x, target_y, fill(x, y), raw=True)
                continue
            frame.put(target_x, target_y, colour, raw=True)


# ---------------------------------------------------------------- wheels
SIDE_WHEEL = [
    "..kkkkk..",
    ".kkrrrkk.",
    "kkr...rkk",
    "kr.....rk",
    "kr..h..rk",
    "kr.....rk",
    "kkr...rkk",
    ".kkrrrkk.",
    "..kkkkk..",
]
# Shine positions clockwise (top, right, bottom, left). Mirroring the frame
# reverses the direction automatically for left-facing riding.
SIDE_SHINE = [(4, 1), (7, 4), (4, 7), (1, 4)]
WHEEL_LEGEND = {"k": "tire", "r": "rim", "h": "hub"}


def side_wheel(frame, x, y, phase):
    frame.stamp(x, y, SIDE_WHEEL, WHEEL_LEGEND)
    shine_x, shine_y = SIDE_SHINE[phase]
    frame.put(x + shine_x, y + shine_y, "shine")


def end_wheel(frame, top, phase):
    """Wheel seen edge-on from the front/back: a 2-pixel tyre between the legs."""
    for y in range(top, 32):
        frame.put(11, y, "tire")
        frame.put(12, y, "tire")
    frame.put(11, top + 2 + phase * 2, "rim")   # Tread mark rolls downward.
    frame.put(12, top + 2 + phase * 2, "rim")


def leg(frame, hip, knee, foot, near):
    """Two-pixel-wide leg in Warren's outfit colours, with a white shoe."""
    main = "suit" if near else "suit_shade"
    for (x0, y0), (x1, y1) in ((hip, knee), (knee, foot)):
        frame.line(x0, y0, x1, y1, main)
        frame.line(x0 - 1, y0, x1 - 1, y1, "suit_shade" if near else "outline")
    fx, fy = foot
    frame.put(fx - 1, fy + 1, "shoe" if near else "outline")
    frame.put(fx, fy + 1, "shoe" if near else "outline")
    frame.put(fx + 1, fy + 1, "outline")


# ------------------------------------------------------------ side view
# Coordinates are for a right-facing bike; left-facing frames mirror them.
# Warren's torso ends at frame row 22, so legs start at row 22.
CRANK = (11, 28)
PEDALS = [(11, 26), (13, 28), (11, 30), (9, 28)]   # Clockwise from the top.

# Hand-drawn near-leg poses, one per pedal phase. Origin is frame (9, 22).
#   Y = outfit, y = outfit shade, o = outline, W = shoe
SIDE_LEGS = [
    [  # Foot at the top of the stroke: knee lifted high.
        ".YYYo...",
        "..YYYYo.",
        "....yYYo",
        "...YYYo.",
        "..WWWo..",
    ],
    [  # Foot pushing forward.
        ".YYYo...",
        "..YYYYo.",
        "....YYYo",
        ".....YYo",
        ".....YYo",
        "....YYo.",
        "...WWWo.",
    ],
    [  # Foot at the bottom: leg almost straight.
        ".YYYo...",
        "..YYYo..",
        "...YYYo.",
        "....YYo.",
        "....YYo.",
        "...YYo..",
        "...YYo..",
        "..YYo...",
        ".WWWo...",
    ],
    [  # Foot sweeping back.
        ".YYYo...",
        "..YYYo..",
        "...YYYo.",
        "...YYo..",
        "..YYo...",
        ".YYo....",
        "WWWo....",
    ],
]
LEG_LEGEND = {"Y": "suit", "y": "suit_shade", "o": "outline", "W": "shoe"}
FAR_LEG_LEGEND = {"Y": "suit_shade", "y": "outline", "o": "outline", "W": "outline"}


def build_side(sheet, phase, facing_left):
    f = Frame(mirror=facing_left)
    near_foot = PEDALS[phase]
    far_phase = (phase + 2) % 4

    # Far leg first, one pixel back and darker, so the bike covers it.
    f.stamp(8, 22, SIDE_LEGS[far_phase], FAR_LEG_LEGEND)

    side_wheel(f, 0, 23, phase)     # Rear wheel, hub (4, 27).
    side_wheel(f, 15, 23, phase)    # Front wheel, hub (19, 27).

    # Red frame: chain stay, seat stay, seat tube, top tube, down tube.
    f.line(5, 27, 10, 28, "red_dark")
    f.line(5, 26, 8, 24, "red")
    f.line(9, 24, 11, 27, "red")
    f.line(10, 24, 16, 23, "red_light")
    f.line(16, 24, 12, 27, "red")
    # Head tube and fork down to the front hub.
    f.line(16, 21, 16, 24, "red_dark")
    f.line(17, 24, 19, 27, "metal_dark")

    # Seat under Warren's hips.
    f.stamp(7, 22, ["ssss"], {"s": "seat"})

    # Warren: his hanging arm (source columns 6-9, rows 24-27) is replaced by
    # outfit colour so the arm can be redrawn reaching to the handlebar.
    direction_row = 2 if facing_left else 3
    paste_rider(f, sheet, direction_row,
                skip=lambda x, y: 6 <= x <= 9 and 24 <= y <= 27,
                fill=lambda x, y: "suit_shade" if x in (6, 9) else "suit")

    # Handlebar grip just in front of the rider.
    f.stamp(15, 19, ["mMM"], {"m": "metal_dark", "M": "metal"})
    f.put(16, 20, "metal_dark")

    # Arm: sleeve from the shoulder, then the hand resting on the grip.
    f.stamp(11, 18, ["YY..", ".YYo", "..HH"], {"Y": "suit", "o": "outline", "H": "skin"})
    f.put(14, 20, "skin_shade")

    # Crank arm and chainring, then the near leg on top of everything.
    f.line(CRANK[0], CRANK[1], near_foot[0], near_foot[1], "metal_dark")
    f.stamp(10, 27, [".m.", "mMm", ".m."], {"m": "metal_dark", "M": "metal"})
    f.stamp(9, 22, SIDE_LEGS[phase], LEG_LEGEND)
    return f


# ------------------------------------------------------- front/back view
END_RIDER_DY = -4   # Warren's full sprite, legs included, lifted 4 rows.
# Vertical offset of Warren's left and right leg for each pedal phase.
LEG_BOB = [(-1, 1), (0, 0), (1, -1), (0, 0)]


def paste_full_rider(frame, sheet, direction_row, phase):
    """Paste Warren's whole idle frame, moving each leg up/down to pedal."""
    left_dy, right_dy = LEG_BOB[phase]
    for y in range(TORSO_FIRST, 32):
        for x in range(16):
            colour = sheet[direction_row * 32 + y][x]
            if colour[3] < 128:
                continue
            dy = END_RIDER_DY
            if y >= 29:                     # Separate legs below the hips.
                dy += left_dy if x <= 6 else right_dy
            frame.put(x + 4, y + dy, colour, raw=True)


def build_end(sheet, phase, facing_down):
    f = Frame()
    direction_row = 0 if facing_down else 1

    if not facing_down:
        # From behind, the handlebar is beyond Warren: draw it first so his
        # body and backpack cover it, leaving only the grip ends visible.
        f.line(4, 20, 19, 20, "metal_dark")

    paste_full_rider(f, sheet, direction_row, phase)

    if facing_down:
        # Front: tyre between the legs, red fender, and handlebar in front.
        end_wheel(f, 22, phase)
        f.stamp(10, 21, ["RRRR"], {"R": "red"})
        f.put(10, 22, "red_dark")
        f.put(13, 22, "red_dark")
        f.line(6, 20, 17, 20, "metal_dark")
        f.stamp(11, 20, ["MM"], {"M": "metal"})
    else:
        # Back: the rear tyre starts below the backpack, under a red fender
        # with a reflector.
        end_wheel(f, 24, phase)
        f.stamp(10, 23, ["RLLR"], {"R": "red", "L": "red_light"})

    # Hands on both grips (Warren's hands are at frame columns 4-5 / 18-19).
    for hand_x in (5, 18):
        f.put(hand_x, 20, "skin")
    return f


# ---------------------------------------------------------------- output
def build_sheet():
    sheet = read_png(SOURCE)
    builders = [
        lambda p: build_end(sheet, p, facing_down=True),
        lambda p: build_end(sheet, p, facing_down=False),
        lambda p: build_side(sheet, p, facing_left=True),
        lambda p: build_side(sheet, p, facing_left=False),
    ]
    phases = [0] * 6 + [0, 1, 2, 3, 0, 1]
    out = [[CLEAR] * (FRAME_W * COLUMNS) for _ in range(FRAME_H * ROWS)]
    for row, build in enumerate(builders):
        frames = {p: build(p) for p in range(4)}
        for column, phase in enumerate(phases):
            for y in range(FRAME_H):
                for x in range(FRAME_W):
                    out[row * FRAME_H + y][column * FRAME_W + x] = frames[phase].px[y][x]
    return sheet, out


def write_preview(sheet, out, scale=6):
    """Enlarged preview: walking idle frame, then riding phases 0-3, per row."""
    sand, grid = (232, 215, 160, 255), (220, 200, 140, 255)
    cells = [None] + [6 + p for p in range(4)]
    cell_w, cell_h, gap = FRAME_W * scale, FRAME_H * scale, scale * 2
    width = len(cells) * (cell_w + gap) + gap
    height = ROWS * (cell_h + gap) + gap
    img = [[grid if (x // scale + y // scale) % 2 else sand for x in range(width)] for y in range(height)]
    for row in range(ROWS):
        for i, column in enumerate(cells):
            ox, oy = gap + i * (cell_w + gap), gap + row * (cell_h + gap)
            for y in range(FRAME_H):
                for x in range(FRAME_W):
                    if column is None:
                        sx = x - 4   # Centre the 16-wide walking frame.
                        colour = sheet[row * 32 + y][sx] if 0 <= sx < 16 else CLEAR
                    else:
                        colour = out[row * FRAME_H + y][column * FRAME_W + x]
                    if colour[3] < 128:
                        continue
                    for dy in range(scale):
                        img[oy + y * scale + dy][ox + x * scale:ox + (x + 1) * scale] = [colour] * scale
    write_png(PREVIEW, img)


if __name__ == "__main__":
    source_sheet, bike_sheet = build_sheet()
    write_preview(source_sheet, bike_sheet)
    if "--preview-only" in sys.argv:
        print(f"wrote {PREVIEW.name} only (game sheet unchanged)")
    else:
        write_png(OUTPUT, bike_sheet)
        print(f"wrote {OUTPUT.name} ({FRAME_W * COLUMNS}x{FRAME_H * ROWS}) and {PREVIEW.name}")
    # Also write a uniquely named copy so image viewers do not show a cached one.
    version = len(list(PREVIEW.parent.glob("bike_preview_v*.png"))) + 2
    write_png(PREVIEW.parent / f"bike_preview_v{version}.png", read_png(PREVIEW))
    print(f"preview copy: bike_preview_v{version}.png")
