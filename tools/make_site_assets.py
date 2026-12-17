"""Builds the homepage assets in ../site:

- demo.mp4  A 15-second vertical demo reel with a big timer and a frame counter, so seeking,
            looping and frame stepping are easy to see in the live demo.
- og.png    1200x630 preview image shown when the site link is shared.

Needs: pip install pillow imageio-ffmpeg
Run:   python tools/make_site_assets.py
"""
import math
from pathlib import Path

import imageio_ffmpeg
from PIL import Image, ImageDraw, ImageFilter, ImageFont

from make_icons import make as make_icon

ROOT = Path(__file__).resolve().parent.parent
SITE = ROOT / "site"
FONTS = Path("C:/Windows/Fonts")


def font(name, size):
    for candidate in (FONTS / name, FONTS / "arialbd.ttf"):
        if candidate.exists():
            return ImageFont.truetype(str(candidate), size)
    return ImageFont.load_default(size)


# ---------------------------------------------------------------- demo video
W, H, FPS, SECONDS = 540, 960, 30, 15
BOLD, SEMI = font("segoeuib.ttf", 120), font("seguisb.ttf", 34)
SMALL = font("seguisb.ttf", 28)


def hsl(h, s, l):
    """HSL (0-1) to an RGB tuple."""
    import colorsys
    r, g, b = colorsys.hls_to_rgb(h % 1, l, s)
    return int(r * 255), int(g * 255), int(b * 255)


def gradient(c1, c2):
    ramp = Image.linear_gradient("L").resize((W, H))
    return Image.composite(Image.new("RGB", (W, H), c2), Image.new("RGB", (W, H), c1), ramp)


def demo_frame(i):
    t = i / FPS
    p = t / SECONDS
    # slow colour drift: red → orange → magenta → violet, so every moment looks different
    img = gradient(hsl(0.98 - p * 0.25, 0.75, 0.42), hsl(0.06 - p * 0.25, 0.85, 0.30))

    # soft floating blobs
    blobs = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(blobs)
    for k, (r, speed, phase) in enumerate(((170, 0.35, 0), (120, 0.5, 2), (90, 0.7, 4))):
        x = W / 2 + math.sin(t * speed + phase) * 170
        y = H * (0.3 + 0.2 * k) + math.cos(t * speed * 1.3 + phase) * 120
        d.ellipse((x - r, y - r, x + r, y + r), fill=(255, 255, 255, 46))
    img.paste(blobs.filter(ImageFilter.GaussianBlur(30)), (0, 0), blobs.filter(ImageFilter.GaussianBlur(30)))

    # second ticks along the top: one bar per second, solid up to the current one
    ticks = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    td = ImageDraw.Draw(ticks)
    for s in range(SECONDS):
        x0 = 30 + s * (W - 60) / SECONDS
        x1 = x0 + (W - 60) / SECONDS - 6
        td.rounded_rectangle((x0, 40, x1, 48), radius=4,
                             fill=(255, 255, 255, 255) if s <= int(t) else (255, 255, 255, 70))
    img.paste(ticks, (0, 0), ticks)

    d = ImageDraw.Draw(img)
    d.text((30, 70), "Demo reel", font=SEMI, fill="white")

    # big timer + frame counter in the middle
    stamp = f"0:{int(t):02d}.{int((t % 1) * 10)}"
    d.text((W / 2, H * 0.44), stamp, font=BOLD, fill="white", anchor="mm")
    d.text((W / 2, H * 0.44 + 95), f"frame {i + 1:03d} / {FPS * SECONDS}", font=SMALL,
           fill=(255, 255, 255), anchor="mm")
    return img


def build_demo():
    out = SITE / "demo.mp4"
    writer = imageio_ffmpeg.write_frames(
        str(out), (W, H), fps=FPS, codec="libx264", pix_fmt_out="yuv420p", quality=None,
        bitrate="900k", macro_block_size=1,
        # keyframe every half second so seeking in the demo feels instant
        output_params=["-g", "15", "-movflags", "+faststart", "-preset", "slow"])
    writer.send(None)
    for i in range(FPS * SECONDS):
        writer.send(demo_frame(i).tobytes())
    writer.close()
    print("wrote", out, f"{out.stat().st_size // 1024} KB")


# ---------------------------------------------------------------- share image
def build_og():
    w, h = 1200, 630
    img = Image.new("RGB", (w, h), (15, 15, 15))
    # warm glow behind the icon
    glow = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    ImageDraw.Draw(glow).ellipse((-120, -60, 620, 680), fill=(255, 40, 60, 70))
    glow = glow.filter(ImageFilter.GaussianBlur(120))
    img.paste(glow, (0, 0), glow)

    icon = make_icon(256)
    img.paste(icon, (110, (h - 256) // 2), icon)

    d = ImageDraw.Draw(img)
    d.text((430, 200), "Reel Scrubber & PiP", font=font("segoeuib.ttf", 68), fill="white")
    lines = ["Seek bar, speed panel, clips and loops for", "Instagram reels — plus Picture-in-Picture", "for videos on any site."]
    for n, line in enumerate(lines):
        d.text((432, 300 + n * 46), line, font=font("segoeui.ttf", 34), fill=(200, 200, 200))
    d.text((432, 470), "Free Chrome extension", font=font("seguisb.ttf", 30), fill=(255, 90, 70))
    out = SITE / "og.png"
    img.save(out, optimize=True)
    print("wrote", out)


if __name__ == "__main__":
    SITE.mkdir(exist_ok=True)
    build_demo()
    build_og()
