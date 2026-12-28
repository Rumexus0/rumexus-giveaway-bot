import math
import os
from PIL import Image, ImageDraw, ImageFilter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT_DIR = os.path.join(ROOT, "assets")
os.makedirs(OUT_DIR, exist_ok=True)


def lerp(a, b, t):
    return int(a + (b - a) * max(0.0, min(1.0, t)))


def radial_glow(size_w, size_h, cx, cy, radius, color, alpha=160):
    overlay = Image.new("RGBA", (size_w, size_h), (0, 0, 0, 0))
    d = ImageDraw.Draw(overlay)
    steps = 36
    for i in range(steps, 0, -1):
        r = radius * (i / steps)
        a = int(alpha * (1 - i / steps) ** 1.8)
        d.ellipse((cx - r, cy - r, cx + r, cy + r), fill=(*color, a))
    return overlay.filter(ImageFilter.GaussianBlur(radius=max(2, radius * 0.08)))


def draw_gift_emblem(canvas, cx, cy, scale=1.0):
    d = ImageDraw.Draw(canvas)
    s = scale

    # Soft shadow under box
    shadow = Image.new("RGBA", canvas.size, (0, 0, 0, 0))
    sd = ImageDraw.Draw(shadow)
    sd.ellipse((cx - 190 * s, cy + 165 * s, cx + 190 * s, cy + 215 * s), fill=(0, 0, 0, 120))
    canvas.alpha_composite(shadow.filter(ImageFilter.GaussianBlur(18 * s)))

    # Box body (crisp white with slight cool tint)
    bw, bh = 290 * s, 210 * s
    bx0, by0 = cx - bw / 2, cy - bh / 2 + 45 * s
    bx1, by1 = cx + bw / 2, cy + bh / 2 + 45 * s
    d.rounded_rectangle((bx0, by0, bx1, by1), radius=34 * s, fill=(248, 250, 255, 255))

    # Subtle bottom bevel shading on box
    d.rounded_rectangle((bx0, by1 - 36 * s, bx1, by1), radius=24 * s, fill=(224, 232, 248, 255))

    # Lid (vibrant gold)
    lw, lh = 336 * s, 74 * s
    lx0, ly0 = cx - lw / 2, by0 - lh + 18 * s
    lx1, ly1 = cx + lw / 2, by0 + 18 * s
    d.rounded_rectangle((lx0, ly0, lx1, ly1), radius=24 * s, fill=(255, 213, 79, 255))
    d.rounded_rectangle((lx0, ly0, lx1, ly0 + 26 * s), radius=18 * s, fill=(255, 232, 133, 255))

    # Vertical coral/magenta ribbon
    rw = 54 * s
    d.rectangle((cx - rw / 2, ly0, cx + rw / 2, by1), fill=(255, 86, 120, 255))
    d.rectangle((cx - rw / 2 + 12 * s, ly0, cx - rw / 2 + 24 * s, by1), fill=(255, 135, 160, 180))

    # Ribbon bow loops
    d.ellipse((cx - 122 * s, ly0 - 92 * s, cx + 6 * s, ly0 + 14 * s), outline=(255, 213, 79, 255), width=int(28 * s))
    d.ellipse((cx - 6 * s, ly0 - 92 * s, cx + 122 * s, ly0 + 14 * s), outline=(255, 213, 79, 255), width=int(28 * s))
    d.ellipse((cx - 26 * s, ly0 - 24 * s, cx + 26 * s, ly0 + 26 * s), fill=(255, 86, 120, 255))


def draw_sparkle(d, cx, cy, r, color):
    pts = [
        (cx, cy - r),
        (cx + r * 0.28, cy - r * 0.28),
        (cx + r, cy),
        (cx + r * 0.28, cy + r * 0.28),
        (cx, cy + r),
        (cx - r * 0.28, cy + r * 0.28),
        (cx - r, cy),
        (cx - r * 0.28, cy - r * 0.28),
    ]
    d.polygon(pts, fill=color)


def make_avatar():
    S = 1024  # 2x supersample -> 512x512
    img = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)

    # Diagonal rich coral-orange -> electric-violet/indigo background
    for y in range(S):
        for_t = y / S
        r = lerp(255, 88, for_t)
        g = lerp(110, 101, for_t)
        b = lerp(66, 242, for_t)
        d.line([(0, y), (S, y)], fill=(r, g, b, 255))

    # Warm & cool glows
    img.alpha_composite(radial_glow(S, S, 240, 220, 440, (255, 196, 86), 130))
    img.alpha_composite(radial_glow(S, S, 820, 820, 480, (78, 138, 255), 140))

    # Subtle outer ring frame
    rd = ImageDraw.Draw(img)
    rd.ellipse((44, 44, S - 44, S - 44), outline=(255, 255, 255, 55), width=10)

    # Center gift emblem
    draw_gift_emblem(img, S / 2, S / 2 + 18, scale=1.48)

    # Sparkles & confetti accents
    sd = ImageDraw.Draw(img)
    draw_sparkle(sd, 220, 240, 42, (255, 240, 160, 255))
    draw_sparkle(sd, 815, 270, 34, (145, 255, 190, 255))
    draw_sparkle(sd, 780, 740, 26, (255, 255, 255, 220))
    sd.ellipse((200, 690, 238, 728), fill=(255, 213, 79, 255))
    sd.ellipse((810, 520, 838, 548), fill=(255, 118, 155, 255))
    sd.ellipse((290, 150, 316, 176), fill=(112, 200, 255, 255))

    out = img.resize((512, 512), Image.LANCZOS)
    path = os.path.join(OUT_DIR, "bot-avatar.png")
    out.save(path, "PNG", optimize=True)
    return path


def make_banner():
    W, H = 1200, 480
    img = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)

    # Deep sleek dark slate-indigo gradient
    for y in range(H):
        t = y / H
        r = lerp(22, 14, t)
        g = lerp(24, 17, t)
        b = lerp(34, 28, t)
        d.line([(0, y), (W, y)], fill=(r, g, b, 255))

    # Diagonal ambient glows matching website palette
    img.alpha_composite(radial_glow(W, H, 180, 110, 360, (255, 110, 66), 115))
    img.alpha_composite(radial_glow(W, H, 980, 340, 440, (88, 101, 242), 140))
    img.alpha_composite(radial_glow(W, H, 620, 120, 300, (78, 138, 255), 80))

    # Subtle geometric grid dots
    gd = ImageDraw.Draw(img)
    for gx in range(48, W, 64):
        for gy in range(48, H, 64):
            gd.ellipse((gx - 2, gy - 2, gx + 2, gy + 2), fill=(255, 255, 255, 18))

    # Decorative floating ribbons & circles
    gd.arc((820, -120, 1320, 380), start=110, end=290, fill=(78, 138, 255, 70), width=18)
    gd.arc((-140, 180, 340, 660), start=280, end=420, fill=(255, 110, 66, 65), width=16)

    # Left-center gift emblem badge
    draw_gift_emblem(img, 600, 232, scale=0.82)

    # Sparkles & confetti
    sd = ImageDraw.Draw(img)
    draw_sparkle(sd, 340, 150, 28, (255, 218, 92, 245))
    draw_sparkle(sd, 875, 165, 34, (130, 175, 255, 245))
    draw_sparkle(sd, 430, 355, 20, (145, 255, 190, 230))
    draw_sparkle(sd, 775, 340, 22, (255, 118, 155, 235))
    for (cx, cy, r, col) in [
        (230, 290, 10, (255, 120, 80, 200)),
        (980, 260, 11, (255, 213, 79, 200)),
        (485, 105, 8, (255, 255, 255, 175)),
        (725, 110, 9, (112, 200, 255, 200)),
    ]:
        sd.ellipse((cx - r, cy - r, cx + r, cy + r), fill=col)

    path = os.path.join(OUT_DIR, "bot-banner.png")
    img.save(path, "PNG", optimize=True)
    return path


if __name__ == "__main__":
    a = make_avatar()
    b = make_banner()
    print(f"Created:\n  {a}\n  {b}")
