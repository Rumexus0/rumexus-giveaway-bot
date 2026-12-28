import math
import os
from PIL import Image, ImageDraw

OUT_DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "assets", "emojis")
os.makedirs(OUT_DIR, exist_ok=True)
SIZE, FINAL, W = 512, 128, "#FFFFFF"


def new_canvas():
    return Image.new("RGBA", (SIZE, SIZE), (0, 0, 0, 0))


def save(img, name):
    out = img.resize((FINAL, FINAL), Image.LANCZOS)
    path = os.path.join(OUT_DIR, f"{name}.png")
    out.save(path, "PNG", optimize=True)
    return path


def badge(c1, c2, pad=32):
    img = new_canvas()
    mask = Image.new("L", (SIZE, SIZE), 0)
    ImageDraw.Draw(mask).rounded_rectangle((pad, pad, SIZE - pad, SIZE - pad), radius=118, fill=255)
    grad = new_canvas()
    gd = ImageDraw.Draw(grad)
    for y in range(SIZE):
        t = max(0.0, min(1.0, (y - pad) / (SIZE - 2 * pad)))
        gd.line([(0, y), (SIZE, y)], fill=(int(c1[0] + (c2[0] - c1[0]) * t), int(c1[1] + (c2[1] - c1[1]) * t), int(c1[2] + (c2[2] - c1[2]) * t), 255))
    img.paste(grad, (0, 0), mask)
    hi = new_canvas()
    ImageDraw.Draw(hi).ellipse((pad + 24, pad - 40, SIZE - pad - 24, SIZE // 2 - 20), fill=(255, 255, 255, 36))
    return Image.alpha_composite(img, Image.composite(hi, new_canvas(), mask))


def make_settings():
    img = badge((88, 101, 242), (55, 65, 175))
    d = ImageDraw.Draw(img)
    cx, cy = 256, 256
    for i in range(8):
        ang = math.radians(i * 45)
        x = cx + math.cos(ang) * 116
        y = cy + math.sin(ang) * 116
        d.ellipse((x - 32, y - 32, x + 32, y + 32), fill=W)
    d.ellipse((cx - 114, cy - 114, cx + 114, cy + 114), fill=W)
    d.ellipse((cx - 52, cy - 52, cx + 52, cy + 52), fill=(70, 82, 206, 255))
    return save(img, "gw_settings")


def make_bolt():
    img = badge((254, 224, 72), (240, 146, 34))
    d = ImageDraw.Draw(img)
    d.polygon([(284, 96), (144, 278), (248, 278), (222, 416), (370, 232), (264, 232)], fill=W)
    return save(img, "gw_bolt")


def make_sparkle():
    img = badge((138, 92, 246), (235, 69, 158))
    d = ImageDraw.Draw(img)
    cx, cy = 256, 256
    r = 148
    pts = [(cx, cy - r), (cx + r * 0.28, cy - r * 0.28), (cx + r, cy), (cx + r * 0.28, cy + r * 0.28), (cx, cy + r), (cx - r * 0.28, cy + r * 0.28), (cx - r, cy), (cx - r * 0.28, cy - r * 0.28)]
    d.polygon(pts, fill=W)
    d.ellipse((116, 118, 154, 156), fill=(254, 231, 92, 255))
    d.ellipse((362, 356, 396, 390), fill=(254, 231, 92, 255))
    return save(img, "gw_sparkle")


def make_lock():
    img = badge((59, 165, 93), (26, 118, 70))
    d = ImageDraw.Draw(img)
    d.arc((184, 118, 328, 274), start=180, end=360, fill=W, width=32)
    d.rounded_rectangle((144, 214, 368, 386), radius=34, fill=W)
    d.ellipse((234, 270, 278, 314), fill=(36, 138, 78, 255))
    d.rounded_rectangle((246, 298, 266, 344), radius=8, fill=(36, 138, 78, 255))
    return save(img, "gw_lock")


if __name__ == "__main__":
    for fn in (make_settings, make_bolt, make_sparkle, make_lock):
        print(fn())
