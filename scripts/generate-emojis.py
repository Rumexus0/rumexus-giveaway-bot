import math
import os
from PIL import Image, ImageDraw

OUT_DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "assets", "emojis")
os.makedirs(OUT_DIR, exist_ok=True)

SIZE = 512  # 4x supersampled -> downscale to 128x128
FINAL = 128
W = "#FFFFFF"


def new_canvas():
    return Image.new("RGBA", (SIZE, SIZE), (0, 0, 0, 0))


def save(img, name):
    out = img.resize((FINAL, FINAL), Image.LANCZOS)
    path = os.path.join(OUT_DIR, f"{name}.png")
    out.save(path, "PNG", optimize=True)
    return path


def gradient_badge(c1, c2, shape="squircle", pad=32, border=None):
    img = new_canvas()
    mask = Image.new("L", (SIZE, SIZE), 0)
    md = ImageDraw.Draw(mask)
    box = (pad, pad, SIZE - pad, SIZE - pad)
    if shape == "circle":
        md.ellipse(box, fill=255)
    elif shape == "triangle":
        md.polygon([(SIZE // 2, pad + 18), (SIZE - pad - 10, SIZE - pad - 14), (pad + 10, SIZE - pad - 14)], fill=255)
    else:
        md.rounded_rectangle(box, radius=118, fill=255)

    grad = Image.new("RGBA", (SIZE, SIZE), (0, 0, 0, 0))
    gd = ImageDraw.Draw(grad)
    for y in range(SIZE):
        t = max(0.0, min(1.0, (y - pad) / (SIZE - 2 * pad)))
        r = int(c1[0] + (c2[0] - c1[0]) * t)
        g = int(c1[1] + (c2[1] - c1[1]) * t)
        b = int(c1[2] + (c2[2] - c1[2]) * t)
        gd.line([(0, y), (SIZE, y)], fill=(r, g, b, 255))

    img.paste(grad, (0, 0), mask)

    # Subtle top highlight for polish
    hi = Image.new("RGBA", (SIZE, SIZE), (0, 0, 0, 0))
    hd = ImageDraw.Draw(hi)
    if shape != "triangle":
        hd.ellipse((pad + 24, pad - 40, SIZE - pad - 24, SIZE // 2 - 20), fill=(255, 255, 255, 38))
        img = Image.alpha_composite(img, Image.composite(hi, new_canvas(), mask))

    if border:
        d = ImageDraw.Draw(img)
        if shape == "circle":
            d.ellipse(box, outline=border, width=10)
        else:
            d.rounded_rectangle(box, radius=118, outline=border, width=10)
    return img


def make_success():
    img = gradient_badge((87, 242, 135), (34, 150, 74))
    d = ImageDraw.Draw(img)
    d.line([(148, 266), (222, 340), (366, 178)], fill=W, width=48, joint="curve")
    for pt in [(148, 266), (366, 178)]:
        d.ellipse((pt[0] - 24, pt[1] - 24, pt[0] + 24, pt[1] + 24), fill=W)
    return save(img, "gw_success")


def make_error():
    img = gradient_badge((255, 92, 95), (186, 37, 41))
    d = ImageDraw.Draw(img)
    d.line([(164, 164), (348, 348)], fill=W, width=48)
    d.line([(348, 164), (164, 348)], fill=W, width=48)
    for pt in [(164, 164), (348, 348), (348, 164), (164, 348)]:
        d.ellipse((pt[0] - 24, pt[1] - 24, pt[0] + 24, pt[1] + 24), fill=W)
    return save(img, "gw_error")


def make_cancel():
    img = gradient_badge((78, 80, 88), (43, 45, 49), border=(237, 66, 69, 255))
    d = ImageDraw.Draw(img)
    d.line([(174, 174), (338, 338)], fill=(255, 102, 105, 255), width=42)
    d.line([(338, 174), (174, 338)], fill=(255, 102, 105, 255), width=42)
    for pt in [(174, 174), (338, 338), (338, 174), (174, 338)]:
        d.ellipse((pt[0] - 21, pt[1] - 21, pt[0] + 21, pt[1] + 21), fill=(255, 102, 105, 255))
    return save(img, "gw_cancel")


def make_warn():
    img = new_canvas()
    d = ImageDraw.Draw(img)
    # Rounded amber warning triangle
    pts = [(256, 64), (456, 424), (56, 424)]
    d.polygon(pts, fill=(240, 178, 50, 255))
    d.line(pts + [pts[0]], fill=(254, 231, 92, 255), width=26, joint="curve")
    # Dark exclamation mark
    dark = (35, 39, 42, 255)
    d.rounded_rectangle((232, 170, 280, 316), radius=24, fill=dark)
    d.ellipse((230, 344, 282, 396), fill=dark)
    return save(img, "gw_warn")


def make_info():
    img = gradient_badge((88, 101, 242), (60, 72, 198))
    d = ImageDraw.Draw(img)
    d.ellipse((226, 128, 286, 188), fill=W)
    d.rounded_rectangle((230, 218, 282, 376), radius=26, fill=W)
    return save(img, "gw_info")


def make_party():
    img = gradient_badge((235, 69, 158), (88, 101, 242))
    d = ImageDraw.Draw(img)
    # Gift box (giveaway icon)
    d.rounded_rectangle((128, 232, 384, 398), radius=24, fill=W)
    d.rounded_rectangle((112, 186, 400, 244), radius=20, fill=(254, 231, 92, 255))
    # Ribbon vertical
    d.rectangle((234, 186, 278, 398), fill=(235, 69, 158, 255))
    # Bow loops
    d.ellipse((166, 114, 256, 196), outline=(254, 231, 92, 255), width=24)
    d.ellipse((256, 114, 346, 196), outline=(254, 231, 92, 255), width=24)
    # Sparkles
    d.ellipse((96, 124, 124, 152), fill=(254, 231, 92, 255))
    d.ellipse((392, 112, 416, 136), fill=(87, 242, 135, 255))
    return save(img, "gw_party")


def make_confetti():
    img = gradient_badge((254, 203, 60), (235, 69, 158))
    d = ImageDraw.Draw(img)
    # Star burst
    cx, cy = 256, 256
    pts = []
    for i in range(10):
        ang = math.radians(-90 + i * 36)
        r = 148 if i % 2 == 0 else 66
        pts.append((cx + r * math.cos(ang), cy + r * math.sin(ang)))
    d.polygon(pts, fill=W)
    # Small confetti dots
    d.ellipse((96, 116, 132, 152), fill=(87, 242, 135, 255))
    d.ellipse((380, 108, 416, 144), fill=(0, 175, 244, 255))
    d.ellipse((376, 360, 412, 396), fill=(254, 231, 92, 255))
    d.ellipse((100, 356, 134, 390), fill=W)
    return save(img, "gw_confetti")


def make_list():
    img = gradient_badge((88, 101, 242), (49, 51, 56))
    d = ImageDraw.Draw(img)
    for y in [168, 256, 344]:
        d.ellipse((128, y - 22, 172, y + 22), fill=(254, 231, 92, 255))
        d.rounded_rectangle((204, y - 18, 384, y + 18), radius=18, fill=W)
    return save(img, "gw_list")


def make_refresh():
    img = gradient_badge((0, 175, 244), (88, 101, 242))
    d = ImageDraw.Draw(img)
    box = (132, 132, 380, 380)
    d.arc(box, start=30, end=205, fill=W, width=38)
    d.arc(box, start=210, end=385, fill=W, width=38)
    # Arrow heads
    d.polygon([(386, 200), (318, 168), (336, 246)], fill=W)
    d.polygon([(126, 312), (194, 344), (176, 266)], fill=W)
    return save(img, "gw_refresh")


def make_loading():
    img = gradient_badge((240, 178, 50), (218, 118, 30))
    d = ImageDraw.Draw(img)
    # Top and bottom bars
    d.rounded_rectangle((146, 118, 366, 152), radius=16, fill=W)
    d.rounded_rectangle((146, 360, 366, 394), radius=16, fill=W)
    # Hourglass glass
    d.polygon([(168, 152), (344, 152), (256, 256)], outline=W, width=22)
    d.polygon([(168, 360), (344, 360), (256, 256)], outline=W, width=22)
    # Sand
    d.polygon([(204, 182), (308, 182), (256, 238)], fill=(254, 231, 92, 255))
    d.polygon([(192, 352), (320, 352), (256, 294)], fill=(254, 231, 92, 255))
    return save(img, "gw_loading")


def make_clock():
    img = gradient_badge((254, 214, 72), (230, 142, 34))
    d = ImageDraw.Draw(img)
    d.ellipse((116, 116, 396, 396), fill=W)
    d.ellipse((148, 148, 364, 364), fill=(43, 45, 49, 255))
    d.line([(256, 256), (256, 176)], fill=(254, 231, 92, 255), width=26)
    d.line([(256, 256), (322, 292)], fill=W, width=24)
    d.ellipse((238, 238, 274, 274), fill=(254, 231, 92, 255))
    return save(img, "gw_clock")


def make_user():
    img = gradient_badge((88, 101, 242), (55, 65, 175))
    d = ImageDraw.Draw(img)
    d.ellipse((190, 122, 322, 254), fill=W)
    d.pieslice((120, 274, 392, 466), start=180, end=360, fill=W)
    return save(img, "gw_user")


def make_users():
    img = gradient_badge((114, 137, 218), (64, 78, 237))
    d = ImageDraw.Draw(img)
    # Back user
    d.ellipse((254, 152, 360, 258), fill=(210, 216, 255, 255))
    d.pieslice((208, 272, 412, 434), start=180, end=360, fill=(210, 216, 255, 255))
    # Front user
    d.ellipse((142, 136, 266, 260), fill=W)
    d.pieslice((88, 276, 320, 460), start=180, end=360, fill=W)
    return save(img, "gw_users")


def make_trophy():
    img = gradient_badge((254, 231, 92), (218, 132, 18))
    d = ImageDraw.Draw(img)
    # Handles
    d.arc((106, 146, 206, 264), start=90, end=270, fill=W, width=22)
    d.arc((306, 146, 406, 264), start=270, end=90, fill=W, width=22)
    # Cup
    d.rounded_rectangle((164, 124, 348, 278), radius=42, fill=W)
    d.rectangle((164, 124, 348, 198), fill=W)
    # Stem & base
    d.rectangle((234, 270, 278, 336), fill=W)
    d.rounded_rectangle((176, 332, 336, 378), radius=18, fill=W)
    return save(img, "gw_trophy")


def make_link():
    img = gradient_badge((0, 175, 244), (36, 128, 214))
    d = ImageDraw.Draw(img)
    d.rounded_rectangle((112, 204, 276, 312), radius=54, outline=W, width=28)
    d.rounded_rectangle((236, 204, 400, 312), radius=54, outline=W, width=28)
    d.line([(208, 258), (304, 258)], fill=W, width=28)
    return save(img, "gw_link")


def make_trash():
    img = gradient_badge((237, 66, 69), (146, 34, 37))
    d = ImageDraw.Draw(img)
    # Lid
    d.rounded_rectangle((132, 148, 380, 184), radius=16, fill=W)
    d.rounded_rectangle((210, 114, 302, 152), radius=14, outline=W, width=18)
    # Body
    d.rounded_rectangle((156, 202, 356, 388), radius=24, fill=W)
    # Cut lines
    col = (190, 48, 52, 255)
    for x in [212, 256, 300]:
        d.rounded_rectangle((x - 10, 232, x + 10, 356), radius=10, fill=col)
    return save(img, "gw_trash")


def make_edit():
    img = gradient_badge((88, 101, 242), (43, 45, 49))
    d = ImageDraw.Draw(img)
    # Pencil body diagonal
    d.line([(160, 352), (324, 188)], fill=W, width=72)
    # Tip
    d.polygon([(118, 394), (138, 318), (194, 374)], fill=(254, 231, 92, 255))
    # Eraser cap
    d.line([(326, 186), (362, 150)], fill=(235, 69, 158, 255), width=72)
    d.ellipse((326, 114, 398, 186), fill=(235, 69, 158, 255))
    return save(img, "gw_edit")


def make_play():
    img = gradient_badge((87, 242, 135), (34, 150, 74))
    d = ImageDraw.Draw(img)
    d.polygon([(188, 136), (376, 256), (188, 376)], fill=W)
    return save(img, "gw_play")


def make_leave():
    img = gradient_badge((237, 135, 66), (186, 68, 42))
    d = ImageDraw.Draw(img)
    # Door frame
    d.rounded_rectangle((124, 128, 276, 384), radius=20, outline=W, width=26)
    # Arrow out
    d.line([(228, 256), (376, 256)], fill=W, width=32)
    d.polygon([(398, 256), (324, 198), (324, 314)], fill=W)
    return save(img, "gw_leave")


def make_sad():
    img = gradient_badge((114, 118, 125), (67, 70, 77))
    d = ImageDraw.Draw(img)
    d.ellipse((116, 116, 396, 396), outline=W, width=24)
    # Eyes
    d.ellipse((184, 200, 224, 240), fill=W)
    d.ellipse((288, 200, 328, 240), fill=W)
    # Sad mouth arc
    d.arc((184, 286, 328, 386), start=200, end=340, fill=W, width=24)
    return save(img, "gw_sad")


def main():
    makers = [
        make_party,
        make_confetti,
        make_success,
        make_error,
        make_warn,
        make_info,
        make_list,
        make_refresh,
        make_loading,
        make_clock,
        make_users,
        make_user,
        make_trophy,
        make_link,
        make_trash,
        make_edit,
        make_play,
        make_cancel,
        make_leave,
        make_sad,
    ]
    paths = [fn() for fn in makers]
    print(f"Generated {len(paths)} custom emojis in {OUT_DIR}")


if __name__ == "__main__":
    main()
