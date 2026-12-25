"""Print a character map of Warren's idle frame in each direction."""
from pathlib import Path
from png_io import read_png

ROOT = Path(__file__).resolve().parent.parent
sheet = read_png(ROOT / "PortfolioProject" / "Warren.png")
symbols = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789"
palette = {}
for row, name in enumerate(["DOWN", "UP", "LEFT", "RIGHT"]):
    print(f"=== {name} (row {row}, column 0) ===")
    for y in range(8, 32):
        line = ""
        for x in range(16):
            r, g, b, a = sheet[row * 32 + y][x]
            if a < 128:
                line += "."
                continue
            key = f"{r:02X}{g:02X}{b:02X}"
            palette.setdefault(key, symbols[len(palette)])
            line += palette[key]
        print(f"{y:2} {line}")
print("=== PALETTE ===")
for key, symbol in sorted(palette.items(), key=lambda item: item[1]):
    print(f"{symbol} = #{key}")
