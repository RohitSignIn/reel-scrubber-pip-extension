"""Draws the extension icon at every size Chrome uses (16, 32, 48, 128) into ../icons.

Design: red→orange rounded tile; white screen outline with a play triangle and a solid
Picture-in-Picture window in the bottom-right corner. Each size is drawn 8x larger and scaled
down for smooth edges; the 16px version drops the triangle and uses thicker lines so it stays crisp.

Run:  python tools/make_icons.py
"""
from pathlib import Path
from PIL import Image, ImageDraw

OUT = Path(__file__).resolve().parent.parent / "icons"
TOP_LEFT = (255, 23, 68)       # #ff1744
BOTTOM_RIGHT = (255, 106, 0)   # #ff6a00
SS = 8                         # supersampling factor


def tile_background(S):
    """Diagonal gradient clipped to a rounded square."""
    c1 = Image.new("RGBA", (S, S), TOP_LEFT + (255,))
    c2 = Image.new("RGBA", (S, S), BOTTOM_RIGHT + (255,))
    ramp = Image.linear_gradient("L").resize((S * 2, S * 2)).rotate(45)
    ramp = ramp.crop((S // 2, S // 2, S // 2 + S, S // 2 + S))
    bg = Image.composite(c2, c1, ramp)

    margin = round(S * 0.03)
    shape = Image.new("L", (S, S), 0)
    ImageDraw.Draw(shape).rounded_rectangle(
        (margin, margin, S - margin, S - margin), radius=S * 0.23, fill=255)
    out = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    out.paste(bg, (0, 0), shape)
    return out, shape


def glyph_mask(S, small):
    """White artwork as a mask: screen outline, play triangle, PiP window with a gap around it."""
    m = Image.new("L", (S, S), 0)
    d = ImageDraw.Draw(m)
    f = lambda *v: tuple(round(x * S) for x in v)

    stroke = round(S * (0.10 if small else 0.065))
    d.rounded_rectangle(f(0.17, 0.25, 0.83, 0.75), radius=S * (0.07 if small else 0.08),
                        outline=255, width=stroke)

    if not small:
        # play triangle, nudged up-left so it doesn't crowd the PiP window
        cx, cy, h = 0.42, 0.45, 0.20
        d.polygon([f(cx - h * 0.38, cy - h / 2), f(cx - h * 0.38, cy + h / 2), f(cx + h * 0.5, cy)], fill=255)

    # PiP window: clear a gap first so it reads as a separate floating window
    gap = 0.045 if not small else 0.06
    win = (0.50, 0.52, 0.88, 0.82) if not small else (0.47, 0.50, 0.90, 0.84)
    d.rounded_rectangle(f(win[0] - gap, win[1] - gap, win[2] + gap, win[3] + gap), radius=S * 0.08, fill=0)
    d.rounded_rectangle(f(*win), radius=S * 0.05, fill=255)
    return m


def make(size):
    S = size * SS
    tile, shape = tile_background(S)
    mask = glyph_mask(S, small=size <= 16)
    # keep the artwork inside the tile and paint it white
    mask = Image.composite(mask, Image.new("L", (S, S), 0), shape)
    white = Image.new("RGBA", (S, S), (255, 255, 255, 255))
    tile.paste(white, (0, 0), mask)
    return tile.resize((size, size), Image.LANCZOS)


if __name__ == "__main__":
    OUT.mkdir(exist_ok=True)
    for size in (16, 32, 48, 128):
        make(size).save(OUT / f"icon{size}.png")
        print("wrote", OUT / f"icon{size}.png")
