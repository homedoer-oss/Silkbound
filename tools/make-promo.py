"""Compose the launch promo image (1280x720) for the Telegram channel.

Usage: python tools/make-promo.py  ->  branding/promo-launch.jpg
"""
import math
import os

from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
W, H = 1280, 720
FONTS = 'C:/Windows/Fonts'


def p(*parts):
    return os.path.join(ROOT, *parts)


# --- background: night garden, cover-cropped around the lantern area
bg = Image.open(p('art-src', 'bg-night-garden.jpg')).convert('RGB')
scale = W / bg.width
bg = bg.resize((W, round(bg.height * scale)), Image.LANCZOS)
top = round(bg.height * 0.30)
canvas = bg.crop((0, top, W, top + H)).convert('RGBA')

# darken: left side stronger for text, plus a vignette
shade = Image.new('RGBA', (W, H))
sd = ImageDraw.Draw(shade)
for x in range(W):
    a = int(200 - 120 * min(1, x / (W * 0.62)))
    sd.line([(x, 0), (x, H)], fill=(6, 8, 20, a))
canvas = Image.alpha_composite(canvas, shade)
vig = Image.new('L', (W, H), 0)
ImageDraw.Draw(vig).ellipse((-W * 0.25, -H * 0.35, W * 1.25, H * 1.35), fill=255)
vig = vig.filter(ImageFilter.GaussianBlur(120))
dark = Image.new('RGBA', (W, H), (4, 5, 14, 255))
canvas = Image.composite(canvas, dark, vig)

# --- orb web on the right
web = Image.new('RGBA', (W, H), (0, 0, 0, 0))
wd = ImageDraw.Draw(web)
cx, cy, R = 930, 360, 330
spokes = 16
col = (225, 232, 255, 120)
for i in range(spokes):
    ang = 2 * math.pi * i / spokes + 0.1
    wd.line([(cx, cy), (cx + R * math.cos(ang), cy + R * math.sin(ang))], fill=col, width=2)
for ring in range(1, 9):
    r = R * ring / 9
    for i in range(spokes):
        a1 = 2 * math.pi * i / spokes + 0.1
        a2 = 2 * math.pi * (i + 1) / spokes + 0.1
        p1 = (cx + r * math.cos(a1), cy + r * math.sin(a1))
        p2 = (cx + r * math.cos(a2), cy + r * math.sin(a2))
        am = (a1 + a2) / 2
        ctrl = (cx + r * 0.86 * math.cos(am), cy + r * 0.86 * math.sin(am))
        seg = []
        for k in range(13):
            t = k / 12
            seg.append(((1 - t) ** 2 * p1[0] + 2 * (1 - t) * t * ctrl[0] + t * t * p2[0],
                        (1 - t) ** 2 * p1[1] + 2 * (1 - t) * t * ctrl[1] + t * t * p2[1]))
        wd.line(seg, fill=col, width=2)
glow = web.filter(ImageFilter.GaussianBlur(4))
canvas = Image.alpha_composite(canvas, glow)
canvas = Image.alpha_composite(canvas, web)


def sprite(name, size, angle=0):
    im = Image.open(p('prototype', 'assets', 'sprites', name)).convert('RGBA')
    im = im.resize((size, size), Image.LANCZOS)
    return im.rotate(angle, resample=Image.BICUBIC, expand=True) if angle else im


def paste_glow(img, x, y, color, radius=18, strength=1.0):
    global canvas
    a = img.split()[3].point(lambda v: int(v * strength))
    g = Image.new('RGBA', img.size, color + (0,))
    g.putalpha(a)
    pad = radius * 3
    layer = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    big = Image.new('RGBA', (img.width + pad * 2, img.height + pad * 2), (0, 0, 0, 0))
    big.paste(g, (pad, pad))
    big = big.filter(ImageFilter.GaussianBlur(radius))
    layer.paste(big, (x - pad, y - pad))
    canvas = Image.alpha_composite(canvas, layer)
    layer = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    layer.paste(img, (x, y), img)
    canvas = Image.alpha_composite(canvas, layer)


# hero spider in the web centre + prey
hero = sprite('spider-garden-orb-weaver.webp', 300, -12)
paste_glow(hero, cx - hero.width // 2, cy - hero.height // 2, (120, 180, 255), 22, 0.8)
fly = sprite('insect-firefly.webp', 120, 35)
paste_glow(fly, 1080, 120, (255, 230, 120), 26, 1.0)
beetle = sprite('insect-beetle.webp', 120, -40)
paste_glow(beetle, 690, 470, (120, 255, 200), 14, 0.4)

# --- text
title_f = ImageFont.truetype(f'{FONTS}/georgiab.ttf', 104)
tag_f = ImageFont.truetype(f'{FONTS}/segoeuib.ttf', 34)
feat_f = ImageFont.truetype(f'{FONTS}/seguisb.ttf', 26)
cta_f = ImageFont.truetype(f'{FONTS}/segoeuib.ttf', 30)

txt = Image.new('RGBA', (W, H), (0, 0, 0, 0))
td = ImageDraw.Draw(txt)
x0 = 72
td.text((x0, 150), 'Silkbound', font=title_f, fill=(240, 244, 255, 255))
td.text((x0 + 4, 278), 'Weave the web. Catch the night.', font=tag_f, fill=(255, 214, 120, 255))
features = ['6 spiders · 4 biomes · boss fights', 'Daily challenges & weekly leaderboards']
for i, line in enumerate(features):
    td.text((x0 + 4, 350 + i * 40), line, font=feat_f, fill=(200, 210, 235, 235))

# CTA pill
cta = 'Play in Telegram'
bx = td.textbbox((0, 0), cta, font=cta_f)
pw, ph = bx[2] - bx[0] + 96, 66
py = 478
td.rounded_rectangle((x0, py, x0 + pw, py + ph), radius=33, fill=(120, 190, 255, 255))
td.text((x0 + 28, py + (ph - (bx[3] - bx[1])) // 2 - bx[1]), cta, font=cta_f, fill=(10, 16, 36, 255))
tx = x0 + 28 + bx[2] - bx[0] + 20
td.polygon([(tx, py + 21), (tx, py + ph - 21), (tx + 20, py + ph // 2)], fill=(10, 16, 36, 255))
td.text((x0 + 4, py + ph + 22), '@SilkboundBot', font=feat_f, fill=(170, 200, 255, 230))

shadow = txt.filter(ImageFilter.GaussianBlur(10))
sh = Image.new('RGBA', (W, H), (0, 0, 0, 0))
sh.putalpha(shadow.split()[3].point(lambda v: int(v * 0.8)))
canvas = Image.alpha_composite(canvas, sh)
canvas = Image.alpha_composite(canvas, txt)

out = p('branding', 'promo-launch.jpg')
canvas.convert('RGB').save(out, quality=90, optimize=True, progressive=True)
print(out, os.path.getsize(out))
