"""Generate believable screen contents (no real text, just UI shapes) for monitors."""
import random, math
from PIL import Image, ImageDraw, ImageFilter
OUT = '/home/claude/roof/scr'
import os; os.makedirs(OUT, exist_ok=True)
W, H = 1280, 720

def bars(d, x, y, w, rnd, col, rows=1, h=7, gap=12):
    for r in range(rows):
        xx = x
        while xx < x + w * rnd.uniform(0.4, 1.0):
            ln = rnd.randint(18, 90)
            d.rounded_rectangle((xx, y + r * gap, xx + ln, y + r * gap + h), 3, fill=col if isinstance(col, tuple) else rnd.choice(col))
            xx += ln + 8

def code(seed):
    rnd = random.Random(seed)
    im = Image.new('RGB', (W, H), (22, 24, 30)); d = ImageDraw.Draw(im)
    d.rectangle((0, 0, W, 34), fill=(32, 34, 42)); d.rectangle((0, 34, 230, H), fill=(28, 30, 37))
    for i in range(4): d.rounded_rectangle((240 + i * 170, 6, 400 + i * 170, 30), 4, fill=(44, 47, 58) if i else (60, 64, 80))
    for i in range(30): bars(d, 20 + (i % 4) * 12, 52 + i * 21, 150, rnd, (120, 126, 140))
    pal = [(198, 120, 221), (97, 175, 239), (152, 195, 121), (229, 192, 123), (224, 108, 117), (171, 178, 191), (86, 182, 194)]
    y = 50; ind = 0
    for i in range(31):
        d.text((248, y - 2), str(i + 1), fill=(80, 85, 100))
        ind = max(0, min(5, ind + rnd.choice((-1, 0, 0, 1))))
        bars(d, 290 + ind * 28, y, 640 - ind * 28, rnd, pal)
        y += 21
    d.rectangle((0, H - 160, W, H - 130), fill=(32, 34, 42))
    for i in range(5): bars(d, 20, H - 120 + i * 22, 600, rnd, [(152, 195, 121), (171, 178, 191)])
    d.rectangle((960, 34, W, H - 160), fill=(26, 28, 34))
    for i in range(14): bars(d, 975, 50 + i * 30, 280, rnd, (90, 96, 110))
    return im

def dash(seed, accent=(80, 170, 255)):
    rnd = random.Random(seed)
    im = Image.new('RGB', (W, H), (14, 17, 24)); d = ImageDraw.Draw(im)
    d.rectangle((0, 0, 70, H), fill=(20, 24, 33))
    for i in range(7): d.rounded_rectangle((18, 30 + i * 60, 52, 64 + i * 60), 8, fill=accent if i == 1 else (45, 52, 66))
    for i in range(4):
        x0 = 100 + i * 290
        d.rounded_rectangle((x0, 30, x0 + 270, 140), 12, fill=(24, 29, 40))
        d.rounded_rectangle((x0 + 20, 50, x0 + 140, 62), 4, fill=(110, 120, 140))
        d.rounded_rectangle((x0 + 20, 80, x0 + rnd.randint(140, 230), 115), 6, fill=(235, 238, 245))
    d.rounded_rectangle((100, 165, 830, 470), 12, fill=(24, 29, 40))
    pts = []; v = 0.5
    for i in range(60):
        v = max(0.1, min(0.95, v + rnd.uniform(-0.08, 0.09))); pts.append((130 + i * 11.5, 440 - v * 240))
    d.polygon(pts + [(130 + 59 * 11.5, 450), (130, 450)], fill=(accent[0] // 4, accent[1] // 4, accent[2] // 4))
    d.line(pts, fill=accent, width=4)
    pts2 = [(x, y + rnd.uniform(20, 60)) for x, y in pts]; d.line(pts2, fill=(255, 160, 80), width=3)
    d.rounded_rectangle((860, 165, 1250, 470), 12, fill=(24, 29, 40))
    a = -90
    for frac, c in ((0.42, accent), (0.27, (255, 160, 80)), (0.18, (120, 220, 160)), (0.13, (200, 120, 255))):
        d.pieslice((945, 205, 1165, 425), a, a + frac * 360, fill=c); a += frac * 360
    d.ellipse((1000, 260, 1110, 370), fill=(24, 29, 40))
    d.rounded_rectangle((100, 495, 1250, 700), 12, fill=(24, 29, 40))
    for i in range(6):
        y = 520 + i * 30
        bars(d, 125, y, 700, rnd, (150, 158, 175))
        d.rounded_rectangle((1080, y - 2, 1080 + rnd.randint(40, 140), y + 10), 5, fill=rnd.choice([accent, (120, 220, 160), (255, 160, 80)]))
    return im

def chat(seed):
    rnd = random.Random(seed)
    im = Image.new('RGB', (W, H), (24, 14, 20)); d = ImageDraw.Draw(im)
    d.rectangle((0, 0, 300, H), fill=(34, 18, 28))
    for i in range(9):
        d.ellipse((20, 30 + i * 72, 70, 80 + i * 72), fill=(220, 70, 90) if i == 0 else (90, 50, 70))
        bars(d, 85, 40 + i * 72, 190, rnd, (200, 160, 180)); bars(d, 85, 60 + i * 72, 150, rnd, (120, 90, 110))
    y = 40
    for i in range(7):
        me = i % 2 == 1
        w = rnd.randint(260, 560); h = rnd.choice((54, 78, 102))
        x0 = W - 40 - w if me else 340
        d.rounded_rectangle((x0, y, x0 + w, y + h), 18, fill=(214, 64, 88) if me else (58, 36, 48))
        for r in range((h - 20) // 24):
            d.rounded_rectangle((x0 + 18, y + 16 + r * 24, x0 + 18 + rnd.randint(int(w * 0.4), w - 36), y + 26 + r * 24), 4, fill=(255, 225, 230) if me else (210, 180, 195))
        y += h + 18
    d.rounded_rectangle((340, H - 70, W - 40, H - 22), 24, fill=(58, 36, 48))
    d.ellipse((W - 90, H - 66, W - 48, H - 26), fill=(214, 64, 88))
    # kitsune emblem
    d.polygon([(150, 560), (110, 640), (190, 640)], fill=(214, 64, 88))
    return im

def servers(seed):
    rnd = random.Random(seed)
    im = Image.new('RGB', (512, 1024), (8, 9, 12)); d = ImageDraw.Draw(im)
    for u in range(42):
        y = 10 + u * 24
        d.rectangle((14, y, 498, y + 21), fill=(22, 24, 30))
        for k in range(rnd.randint(4, 14)):
            x = 30 + k * 18
            c = rnd.choice([(40, 220, 120), (40, 220, 120), (60, 160, 255), (255, 170, 40), (30, 40, 50)])
            d.ellipse((x, y + 7, x + 7, y + 14), fill=c)
        for k in range(10): d.rectangle((300 + k * 18, y + 5, 312 + k * 18, y + 16), fill=(34, 37, 45))
    return im

def city_map(seed):
    rnd = random.Random(seed)
    im = Image.new('RGB', (W, H), (10, 14, 22)); d = ImageDraw.Draw(im)
    for i in range(40):
        x = rnd.randint(0, W); d.line((x, 0, x + rnd.randint(-300, 300), H), fill=(30, 50, 70), width=rnd.choice((1, 2, 4)))
    for i in range(30):
        y = rnd.randint(0, H); d.line((0, y, W, y + rnd.randint(-200, 200)), fill=(30, 50, 70), width=rnd.choice((1, 2, 4)))
    for i in range(18):
        x, y = rnd.randint(100, W - 100), rnd.randint(80, H - 80)
        d.ellipse((x - 8, y - 8, x + 8, y + 8), fill=rnd.choice([(80, 200, 255), (255, 170, 60), (255, 80, 110)]))
        d.ellipse((x - 22, y - 22, x + 22, y + 22), outline=(80, 200, 255), width=1)
    d.rounded_rectangle((30, 30, 360, 250), 14, fill=(18, 24, 36))
    for i in range(6): bars(d, 50, 55 + i * 30, 290, rnd, (140, 170, 200))
    return im

ims = {
    'code1': code(1), 'code2': code(2), 'code3': code(3),
    'dash1': dash(4), 'dash2': dash(5, (120, 220, 160)), 'dash3': dash(6, (255, 140, 70)),
    'chat': chat(7), 'map': city_map(8), 'srv1': servers(9), 'srv2': servers(10),
}
for k, im in ims.items():
    im.filter(ImageFilter.GaussianBlur(0.6)).save(f'{OUT}/{k}.png')
print('ok', list(ims))
