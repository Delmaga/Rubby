"""Extra screen / art textures for the living floor (all original, procedural)."""
import random, math
from PIL import Image, ImageDraw, ImageFilter
OUT = '/home/claude/roof/scr'

def tv_ui():
    rnd = random.Random(1)
    W, H = 1600, 900
    im = Image.new('RGB', (W, H), (10, 10, 14)); d = ImageDraw.Draw(im)
    # hero banner: sunset over sea + mountains
    for y in range(470):
        t = y / 470
        d.line((0, y, W, y), fill=(int(40 + 200 * t), int(30 + 90 * t), int(80 - 30 * t)))
    d.ellipse((1050, 250, 1250, 450), fill=(255, 200, 120))
    d.polygon([(0, 470), (300, 280), (520, 470)], fill=(40, 25, 50)); d.polygon([(380, 470), (760, 230), (1100, 470)], fill=(55, 30, 60))
    d.rectangle((0, 470, W, 520), fill=(20, 15, 30))
    d.rounded_rectangle((80, 330, 520, 380), 10, fill=(245, 245, 245)); d.rounded_rectangle((80, 395, 360, 415), 6, fill=(200, 190, 210))
    d.rounded_rectangle((80, 430, 230, 465), 18, fill=(230, 60, 80))
    rows = [(540, (230, 70, 90)), (720, (70, 150, 240))]
    for y, acc in rows:
        d.rounded_rectangle((80, y - 30, 300, y - 14), 5, fill=(200, 200, 210))
        for i in range(7):
            x = 80 + i * 215
            c = tuple(rnd.randint(40, 220) for _ in range(3))
            d.rounded_rectangle((x, y, x + 200, y + 140), 12, fill=c)
            d.ellipse((x + 60, y + 30, x + 140, y + 110), fill=tuple(min(255, v + 50) for v in c))
            if i == 0: d.rounded_rectangle((x - 4, y - 4, x + 204, y + 144), 14, outline=(255, 255, 255), width=4)
    return im

def holo_globe():
    W = 1024
    im = Image.new('RGB', (W, W), (0, 0, 0)); d = ImageDraw.Draw(im)
    cx = cy = W // 2; R = 360
    for lat in range(-80, 90, 20):
        r = R * math.cos(math.radians(lat)); y = cy - R * math.sin(math.radians(lat))
        d.ellipse((cx - r, y - r * 0.18, cx + r, y + r * 0.18), outline=(70, 190, 255), width=2)
    for lon in range(0, 180, 20):
        rx = R * abs(math.cos(math.radians(lon)))
        d.ellipse((cx - rx, cy - R, cx + rx, cy + R), outline=(70, 190, 255), width=2)
    d.ellipse((cx - R, cy - R, cx + R, cy + R), outline=(140, 220, 255), width=5)
    rnd = random.Random(3)
    for i in range(40):
        a = rnd.uniform(0, 6.28); r = rnd.uniform(0, R * 0.95)
        x, y = cx + math.cos(a) * r, cy + math.sin(a) * r * 0.9
        d.ellipse((x - 5, y - 5, x + 5, y + 5), fill=(255, 190, 90))
    for k in range(3):
        rr = R + 60 + k * 45
        d.arc((cx - rr, cy - rr, cx + rr, cy + rr), k * 70, k * 70 + 140, fill=(70, 190, 255), width=3)
    return im.filter(ImageFilter.GaussianBlur(1.2))

def holo_panel(seed):
    rnd = random.Random(seed)
    W, H = 1024, 640
    im = Image.new('RGB', (W, H), (0, 0, 0)); d = ImageDraw.Draw(im)
    d.rounded_rectangle((8, 8, W - 8, H - 8), 20, outline=(80, 200, 255), width=4)
    pts = []; v = 0.5
    for i in range(40):
        v = max(0.1, min(0.9, v + rnd.uniform(-0.1, 0.1))); pts.append((60 + i * 22, 560 - v * 380))
    d.line(pts, fill=(80, 200, 255), width=4)
    for i in range(8):
        h = rnd.randint(40, 200); d.rectangle((60 + i * 50, 600 - h, 90 + i * 50, 600), outline=(255, 190, 90), width=3)
    for i in range(6): d.rounded_rectangle((560, 60 + i * 50, 560 + rnd.randint(150, 400), 80 + i * 50), 6, outline=(80, 200, 255), width=2)
    d.ellipse((720, 380, 960, 620), outline=(80, 200, 255), width=4); d.arc((740, 400, 940, 600), -90, rnd.randint(60, 250), fill=(255, 190, 90), width=10)
    return im.filter(ImageFilter.GaussianBlur(0.8))

def manga_wall():
    rnd = random.Random(5)
    W, H = 1600, 900
    im = Image.new('RGB', (W, H), (18, 16, 22)); d = ImageDraw.Draw(im)
    d.rounded_rectangle((30, 20, 600, 70), 25, fill=(40, 36, 48))
    for r in range(3):
        d.rounded_rectangle((40, 110 + r * 265, 260, 128 + r * 265), 5, fill=(220, 210, 225))
        for i in range(9):
            x = 40 + i * 172; y = 140 + r * 265
            c = tuple(rnd.randint(30, 240) for _ in range(3))
            d.rectangle((x, y, x + 150, y + 210), fill=c)
            # original abstract cover art
            d.ellipse((x + 30, y + 40, x + 120, y + 130), fill=tuple(min(255, v + 60) for v in c))
            d.polygon([(x, y + 210), (x + 75, y + 120), (x + 150, y + 210)], fill=tuple(max(0, v - 60) for v in c))
            d.rectangle((x + 10, y + 10, x + 140, y + 30), fill=(250, 250, 250))
            if rnd.random() < 0.5: d.rectangle((x, y + 200, x + int(150 * rnd.random()), y + 210), fill=(230, 60, 90))
    return im

def arcade(seed):
    rnd = random.Random(seed)
    im = Image.new('RGB', (480, 640), (5, 5, 20)); d = ImageDraw.Draw(im)
    for i in range(60):
        x, y = rnd.randint(0, 480), rnd.randint(0, 640); d.point((x, y), fill=(255, 255, 255))
    for r in range(5):
        for c in range(8):
            col = [(255, 80, 120), (80, 255, 160), (90, 170, 255), (255, 220, 80), (200, 100, 255)][r]
            x, y = 40 + c * 52, 80 + r * 44
            d.rectangle((x, y, x + 30, y + 20), fill=col); d.rectangle((x + 8, y + 20, x + 22, y + 28), fill=col)
    d.polygon([(240, 560), (210, 610), (270, 610)], fill=(80, 255, 220))
    for i in range(6): d.rectangle((60 + i * 70, 480, 100 + i * 70, 500), fill=(80, 255, 120))
    d.rectangle((20, 10, 200, 30), fill=(255, 255, 255)); d.rectangle((300, 10, 460, 30), fill=(255, 80, 120))
    return im

def racing():
    im = Image.new('RGB', (1280, 720), (0, 0, 0)); d = ImageDraw.Draw(im)
    for y in range(360):
        t = y / 360; d.line((0, y, 1280, y), fill=(int(255 * (0.3 + 0.6 * t)), int(120 + 60 * t), int(140 - 60 * t)))
    d.polygon([(0, 360), (1280, 360), (1280, 720), (0, 720)], fill=(30, 30, 36))
    d.polygon([(560, 360), (720, 360), (1280, 720), (0, 720)], fill=(60, 60, 66))
    for i in range(8):
        y0 = 370 + i * i * 6; d.polygon([(636, y0), (644, y0), (650 + i * 10, y0 + 10 + i * 4), (630 - i * 10, y0 + 10 + i * 4)], fill=(240, 240, 240))
    d.rounded_rectangle((520, 560, 760, 700), 30, fill=(200, 30, 40))
    d.rounded_rectangle((40, 40, 300, 100), 10, fill=(0, 0, 0)); d.rectangle((60, 60, 250, 80), fill=(80, 255, 140))
    return im

def landscape():
    im = Image.new('RGB', (1600, 900), (0, 0, 0)); d = ImageDraw.Draw(im)
    for y in range(500):
        t = y / 500; d.line((0, y, 1600, y), fill=(int(20 + 60 * t), int(30 + 90 * t), int(70 + 120 * t)))
    rnd = random.Random(9)
    for k, col in enumerate(((40, 60, 90), (30, 45, 70), (20, 30, 45))):
        pts = [(0, 900)]; y = 420 + k * 70
        for x in range(0, 1601, 80): y = max(250, min(700, y + rnd.uniform(-60, 60))); pts.append((x, y))
        pts.append((1600, 900)); d.polygon(pts, fill=col)
    d.ellipse((1150, 120, 1260, 230), fill=(240, 240, 220))
    return im

def painting(seed):
    rnd = random.Random(seed)
    im = Image.new('RGB', (600, 800), tuple(rnd.randint(200, 240) for _ in range(3))); d = ImageDraw.Draw(im)
    pal = [(180, 40, 50), (20, 30, 40), (210, 160, 60), (60, 90, 120), (240, 230, 220), (120, 30, 40)]
    for i in range(rnd.randint(4, 9)):
        c = rnd.choice(pal); t = rnd.random()
        x, y = rnd.randint(0, 600), rnd.randint(0, 800); r = rnd.randint(60, 260)
        if t < 0.4: d.ellipse((x - r, y - r, x + r, y + r), fill=c)
        elif t < 0.8: d.rectangle((x - r // 2, y - r, x + r // 2, y + r), fill=c)
        else: d.line((0, y, 600, y + rnd.randint(-200, 200)), fill=c, width=rnd.randint(8, 40))
    return im.filter(ImageFilter.GaussianBlur(1.5))

def stars():
    rnd = random.Random(11)
    im = Image.new('RGB', (2048, 2048), (2, 3, 8)); d = ImageDraw.Draw(im)
    for i in range(2500):
        x, y = rnd.randint(0, 2047), rnd.randint(0, 2047); r = rnd.choice((1, 1, 1, 2, 2, 3))
        b = rnd.randint(150, 255); d.ellipse((x - r, y - r, x + r, y + r), fill=(b, b, int(b * rnd.uniform(0.8, 1.0))))
    return im.filter(ImageFilter.GaussianBlur(0.7))

out = dict(tv_ui=tv_ui(), holo_globe=holo_globe(), holo1=holo_panel(1), holo2=holo_panel(2), holo3=holo_panel(3),
           manga=manga_wall(), arc1=arcade(1), arc2=arcade(2), arc3=arcade(3), arc4=arcade(4), racing=racing(),
           landscape=landscape(), stars=stars(), **{f'art{i}': painting(i) for i in range(1, 8)})
for k, im in out.items(): im.save(f'{OUT}/{k}.png')
print('ok', len(out))
