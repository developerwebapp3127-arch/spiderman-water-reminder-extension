#!/usr/bin/env python3
"""Render docs/demo.mp4 (+ demo.gif) showing Spider Peek working end to end.

Deps: pip install pillow resvg-py, plus ffmpeg on PATH.
Run from the repo root:  python3 docs/make-demo.py
"""
import io
import math
import subprocess
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont
from resvg_py import svg_to_bytes

ROOT = Path(__file__).resolve().parent.parent
W, H, FPS, SECONDS = 1280, 800, 24, 14
FONT = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"
BOLD = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"


def font(size, bold=False):
    return ImageFont.truetype(BOLD if bold else FONT, size)


def ease_out(t):
    return 1 - (1 - t) ** 3


def clamp01(t):
    return min(1.0, max(0.0, t))


def phase(t, start, end):
    return clamp01((t - start) / (end - start))


def mascot(height=440):
    png = svg_to_bytes(svg_path=str(ROOT / "assets/spider-peek.svg"), height=height)
    return Image.open(io.BytesIO(png)).convert("RGBA")


MASCOT = mascot()
LOGO = Image.open(io.BytesIO(svg_to_bytes(
    svg_path=str(ROOT / "assets/spider-logo.svg"), width=180))).convert("RGBA")


def browser(draw):
    draw.rectangle([0, 0, W, H], fill=(15, 23, 42))
    draw.rectangle([0, 0, W, 92], fill=(30, 41, 59))
    draw.rounded_rectangle([24, 18, 330, 62], 12, fill=(51, 65, 85))
    draw.ellipse([42, 32, 58, 48], fill=(230, 36, 41))
    draw.text((68, 30), "Your tab — working hard", font=font(19), fill=(226, 232, 240))
    draw.rounded_rectangle([24, 68, 1050, 86], 8, fill=(15, 23, 42))
    draw.text((40, 69), "https://example.com/very-important-work", font=font(14), fill=(148, 163, 184))
    for i, c in enumerate([(239, 68, 68), (250, 204, 21), (34, 197, 94)]):
        draw.ellipse([1180 + i * 32, 24, 1198 + i * 32, 42], fill=c)
    # webpage skeleton
    draw.rounded_rectangle([60, 140, 760, 720], 18, fill=(248, 250, 252))
    draw.text((100, 175), "Deep focus mode", font=font(40, True), fill=(15, 23, 42))
    draw.text((100, 230), "You have been coding for 45 minutes…", font=font(22), fill=(71, 85, 105))
    for i in range(7):
        y = 300 + i * 52
        draw.rounded_rectangle([100, y, 100 + 560 - (i % 3) * 90, y + 22], 10, fill=(203, 213, 225))


def caption(draw, text):
    if not text:
        return
    f = font(27, True)
    tw = draw.textlength(text, font=f)
    x = (W - tw) / 2
    draw.rounded_rectangle([x - 22, H - 66, x + tw + 22, H - 14], 16, fill=(2, 6, 23))
    draw.text((x, H - 58), text, font=f, fill=(255, 255, 255))


def bubble(draw, scale, glasses, status, click_t):
    if scale <= 0:
        return
    bw, bh = 430 * scale, 196 * scale
    x1, y1 = 1010 - bw / 2, 512
    x2, y2 = x1 + bw, y1 + bh
    draw.rounded_rectangle([x1, y1, x2, y2], 24, fill=(255, 255, 255), outline=(17, 24, 39), width=4)
    draw.polygon([(985, y1 + 2), (1035, y1 + 2), (1010, y1 - 24)], fill=(255, 255, 255),
                 outline=(17, 24, 39))
    if scale < 0.92:
        return
    draw.text((x1 + 24, y1 + 18), "Hey! Time to drink", font=font(27, True), fill=(17, 24, 39))
    draw.text((x1 + 24, y1 + 52), "some water!", font=font(27, True), fill=(17, 24, 39))
    for i in range(8):
        cx = x1 + 34 + i * 34
        fill = (56, 189, 248) if i < glasses else (226, 232, 240)
        draw.ellipse([cx - 11, y1 + 96, cx + 11, y1 + 118], fill=fill, outline=(2, 132, 199), width=2)
    draw.text((x1 + 24, y1 + 124), status, font=font(16), fill=(71, 85, 105))
    # buttons
    draw.rounded_rectangle([x2 - 252, y2 - 52, x2 - 128, y2 - 14], 19, fill=(206, 16, 48))
    draw.text((x2 - 228, y2 - 44), "Drank it", font=font(19, True), fill=(255, 255, 255))
    draw.rounded_rectangle([x2 - 118, y2 - 52, x2 - 16, y2 - 14], 19, fill=(224, 242, 254),
                           outline=(17, 24, 39), width=2)
    draw.text((x2 - 104, y2 - 44), "Snooze", font=font(19, True), fill=(7, 89, 133))
    if click_t is not None:
        r = 12 + click_t * 46
        cx, cy = x2 - 190, y2 - 33
        draw.ellipse([cx - r, cy - r, cx + r, cy + r], outline=(250, 204, 21), width=5)


def cursor(draw, x, y):
    draw.polygon([(x, y), (x, y + 34), (x + 10, y + 26), (x + 16, y + 40),
                  (x + 22, y + 37), (x + 16, y + 23), (x + 28, y + 23)],
                 fill=(255, 255, 255), outline=(17, 24, 39))


def dashboard(draw, t):
    p = ease_out(phase(t, 8.2, 8.9))
    if p <= 0:
        return
    x1 = W - 470 * p
    draw.rounded_rectangle([x1, 108, x1 + 440, 760], 22, fill=(11, 59, 143), outline=(125, 211, 252), width=3)
    draw.text((x1 + 28, 132), "Spider Peek", font=font(34, True), fill=(255, 255, 255))
    draw.text((x1 + 28, 178), "4 / 8 glasses today", font=font(26, True), fill=(191, 219, 254))
    draw.text((x1 + 286, 178), "Streak 3", font=font(24, True), fill=(251, 191, 36))
    bars = [5, 8, 6, 8, 7, 8, 4]
    labels = "MTWTFSS"
    grow = ease_out(phase(t, 8.8, 9.8))
    for i, v in enumerate(bars):
        bx = x1 + 36 + i * 56
        bh = v * 20 * grow
        fill = (56, 189, 248) if v >= 8 else (56, 189, 248)
        alpha_fill = fill if v >= 8 else (30, 100, 160)
        draw.rounded_rectangle([bx, 430 - bh, bx + 36, 430], 8, fill=alpha_fill)
        draw.text((bx + 10, 442), labels[i], font=font(18, True), fill=(191, 219, 254))
        draw.text((bx + 10, 430 - bh - 28), str(v), font=font(17, True), fill=(224, 242, 254))
    draw.text((x1 + 28, 486), "Last 7 days: 46 glasses · avg 6.6/day", font=font(19), fill=(191, 219, 254))
    rows = [("Adaptive scheduling", True), ("Quiet hours 22:00–07:00", True), ("Idle-aware peeks", True)]
    for i, (label, on) in enumerate(rows):
        y = 540 + i * 58
        draw.text((x1 + 28, y), label, font=font(21, True), fill=(255, 255, 255))
        draw.rounded_rectangle([x1 + 356, y, x1 + 412, y + 30], 15, fill=(34, 197, 94))
        draw.ellipse([x1 + 382, y + 3, x1 + 409, y + 27], fill=(255, 255, 255))


def end_card(img, draw, t):
    p = phase(t, 11.2, 11.9)
    if p <= 0:
        return
    overlay = Image.new("RGBA", (W, H), (6, 15, 40, int(235 * p)))
    img.alpha_composite(overlay)
    draw = ImageDraw.Draw(img)
    img.alpha_composite(LOGO, (W // 2 - 90, 120))
    title = "Spider Peek v2.0"
    f = font(64, True)
    draw.text(((W - draw.textlength(title, font=f)) / 2, 330), title, font=f, fill=(255, 255, 255))
    sub = "Smart hydration, delivered upside down."
    f2 = font(30)
    draw.text(((W - draw.textlength(sub, font=f2)) / 2, 425), sub, font=f2, fill=(191, 219, 254))
    repo = "github.com/developerwebapp3127-arch/spiderman-water-reminder-extension"
    f3 = font(23, True)
    draw.text(((W - draw.textlength(repo, font=f3)) / 2, 500), repo, font=f3, fill=(125, 211, 252))


def frame(t):
    img = Image.new("RGBA", (W, H), (15, 23, 42, 255))
    draw = ImageDraw.Draw(img)
    browser(draw)

    # mascot descent (1.5–3.0), hang, celebrate (6.0–6.8), climb out (6.8–7.8)
    if t < 1.5:
        y = -470
    elif t < 3.0:
        p = phase(t, 1.5, 3.0)
        bounce = math.sin(p * math.pi * 2.2) * 26 * (1 - p)
        y = -470 + ease_out(p) * 540 + bounce
    elif t < 6.8:
        y = 70 + math.sin((t - 3.0) * 2.4) * 7
        if t >= 6.0:
            y -= math.sin(phase(t, 6.0, 6.8) * math.pi) * 34
    elif t < 7.8:
        y = 70 - ease_out(phase(t, 6.8, 7.8)) * 560
    else:
        y = -490
    angle = math.sin(t * 1.35) * 2.4 if 1.5 < t < 7.8 else 0
    hero = MASCOT.rotate(angle, resample=Image.BICUBIC, center=(MASCOT.width / 2, 0))
    img.alpha_composite(hero, (1010 - hero.width // 2, int(y)))
    draw = ImageDraw.Draw(img)

    glasses = 4 if t >= 6.0 else 3
    status = "Nice! 4 of 8 glasses today." if t >= 6.0 else "One glass keeps the hero going."
    bubble(draw, ease_out(phase(t, 3.0, 3.6)) if t < 6.8 else 1 - phase(t, 6.8, 7.3),
           glasses, status, phase(t, 6.0, 6.55) if 6.0 <= t < 6.55 else None)

    if 4.2 <= t < 6.4:  # cursor glides to "Drank it" and clicks
        p = ease_out(phase(t, 4.2, 5.9))
        cx = 640 + (1010 + 25 - 640) * p
        cy = 560 + (652 - 560) * p
        cursor(draw, cx, cy)

    dashboard(draw, t)
    end_card(img, draw, t)

    captions = [
        (0.2, 1.5, "45 minutes of deep focus…"),
        (1.5, 3.0, "Spider-Man peeks in — upside down, on his web"),
        (3.0, 4.2, "Smart reminder: adaptive, quiet-hours and idle aware"),
        (4.2, 6.0, "One click logs your glass"),
        (6.0, 6.8, "Progress saved. Streak protected."),
        (6.8, 8.2, "And back up the strand he goes"),
        (8.2, 11.2, "Dashboard: streaks, weekly stats, smart settings"),
        (11.2, 14.0, ""),
    ]
    for start, end, text in captions:
        if start <= t < end:
            caption(draw, text)
    return img.convert("RGB")


def main():
    out = ROOT / "docs/demo.mp4"
    proc = subprocess.Popen(
        ["ffmpeg", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}",
         "-r", str(FPS), "-i", "-", "-c:v", "libx264", "-pix_fmt", "yuv420p",
         "-crf", "23", "-movflags", "+faststart", str(out)],
        stdin=subprocess.PIPE, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    for i in range(FPS * SECONDS):
        proc.stdin.write(frame(i / FPS).tobytes())
    proc.stdin.close()
    proc.wait()
    if proc.returncode:
        sys.exit("ffmpeg failed")
    gif = ROOT / "docs/demo.gif"
    subprocess.run(
        ["ffmpeg", "-y", "-i", str(out), "-vf",
         "fps=12,scale=800:-1:flags=lanczos,split[s0][s1];"
         "[s0]palettegen=max_colors=128[p];[s1][p]paletteuse=dither=bayer",
         str(gif)], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    print(f"wrote {out} ({out.stat().st_size} bytes)")
    print(f"wrote {gif} ({gif.stat().st_size} bytes)")


if __name__ == "__main__":
    main()
