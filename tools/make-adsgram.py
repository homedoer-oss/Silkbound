"""Generate AdsGram promotional assets for Silkbound:
  1) branding/adsgram-promo-720x720.mp4  (1:1, 720x720, <= 500 KB)
  2) branding/adsgram-icon-1024.png      (1:1, 1024x1024)

Usage:
  python tools/make-adsgram.py
"""
import math
import os
import subprocess
import tempfile

import imageio_ffmpeg
from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FONTS = 'C:/Windows/Fonts'
W, H = 720, 720
FPS = 24
DURATION = 7.0
TOTAL_FRAMES = int(FPS * DURATION)
MAX_BYTES = 490_000  # strictly under 500 KB (500,000 bytes)


def p(*parts):
    return os.path.join(ROOT, *parts)


def ease_out(t):
    t = max(0.0, min(1.0, t))
    return 1.0 - (1.0 - t) ** 3


def ease_in_out(t):
    t = max(0.0, min(1.0, t))
    return 3 * t * t - 2 * t * t * t


def lerp(a, b, t):
    return a + (b - a) * t


def load_cover_bg(rel_path, dim=0.45):
    im = Image.open(p(*rel_path)).convert('RGB')
    s = max(W / im.width, H / im.height)
    nw, nh = round(im.width * s), round(im.height * s)
    im = im.resize((nw, nh), Image.LANCZOS)
    x0 = (nw - W) // 2
    y0 = (nh - H) // 2
    im = im.crop((x0, y0, x0 + W, y0 + H)).convert('RGBA')
    shade = Image.new('RGBA', (W, H), (5, 8, 20, int(255 * dim)))
    im = Image.alpha_composite(im, shade)
    # Soft vignette
    vig = Image.new('L', (W, H), 0)
    ImageDraw.Draw(vig).ellipse((-120, -120, W + 120, H + 120), fill=255)
    vig = vig.filter(ImageFilter.GaussianBlur(95))
    dark = Image.new('RGBA', (W, H), (4, 6, 16, 255))
    return Image.composite(im, dark, vig)


def load_sprite(rel_path, size):
    im = Image.open(p(*rel_path)).convert('RGBA')
    return im.resize((size, size), Image.LANCZOS)


def paste_centered(canvas, img, cx, cy, angle_deg=0, scale=1.0, alpha=1.0, glow_color=None, glow_radius=14):
    if alpha <= 0.01 or scale <= 0.01:
        return
    im = img
    if abs(scale - 1.0) > 0.01:
        nw = max(2, round(im.width * scale))
        nh = max(2, round(im.height * scale))
        im = im.resize((nw, nh), Image.LANCZOS)
    if abs(angle_deg) > 0.2:
        im = im.rotate(angle_deg, resample=Image.BICUBIC, expand=True)
    if alpha < 0.99:
        r, g, b, a = im.split()
        a = a.point(lambda v: int(v * alpha))
        im = Image.merge('RGBA', (r, g, b, a))

    x = round(cx - im.width / 2)
    y = round(cy - im.height / 2)

    if glow_color is not None:
        pad = glow_radius * 2
        g_img = Image.new('RGBA', (im.width + pad * 2, im.height + pad * 2), (0, 0, 0, 0))
        a_ch = im.split()[3].point(lambda v: int(v * 0.75))
        solid = Image.new('RGBA', im.size, glow_color + (0,))
        solid.putalpha(a_ch)
        g_img.paste(solid, (pad, pad))
        g_img = g_img.filter(ImageFilter.GaussianBlur(glow_radius))
        canvas.alpha_composite(g_img, (x - pad, y - pad))

    canvas.alpha_composite(im, (x, y))


def draw_text_centered(draw, text, cx, cy, font, fill, shadow_offset=3):
    bx = draw.textbbox((0, 0), text, font=font)
    tw = bx[2] - bx[0]
    th = bx[3] - bx[1]
    tx = round(cx - tw / 2 - bx[0])
    ty = round(cy - th / 2 - bx[1])
    if shadow_offset:
        draw.text((tx + shadow_offset, ty + shadow_offset), text, font=font, fill=(4, 6, 16, 210))
    draw.text((tx, ty), text, font=font, fill=fill)


def draw_pill_banner(canvas, text, cy, font, accent=(124, 196, 255), alpha=1.0):
    if alpha <= 0.01:
        return
    layer = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    bx = d.textbbox((0, 0), text, font=font)
    tw, th = bx[2] - bx[0], bx[3] - bx[1]
    pw, ph = tw + 56, th + 26
    x0, y0 = (W - pw) // 2, round(cy - ph / 2)
    d.rounded_rectangle(
        (x0, y0, x0 + pw, y0 + ph),
        radius=ph // 2,
        fill=(10, 16, 34, int(210 * alpha)),
        outline=accent + (int(190 * alpha),),
        width=2
    )
    draw_text_centered(d, text, W / 2, cy, font, (242, 247, 255, int(255 * alpha)), shadow_offset=2)
    canvas.alpha_composite(layer)


def draw_web_thread(draw, p1, p2, progress=1.0, elastic=False, wobble=0.0, color_override=None):
    if progress <= 0.0:
        return
    x1, y1 = p1
    x2 = lerp(x1, p2[0], progress)
    y2 = lerp(y1, p2[1], progress)
    mx = (x1 + x2) / 2
    my = (y1 + y2) / 2 + wobble

    pts = []
    steps = 12
    for k in range(steps + 1):
        u = k / steps
        qx = (1 - u) ** 2 * x1 + 2 * (1 - u) * u * mx + u * u * x2
        qy = (1 - u) ** 2 * y1 + 2 * (1 - u) * u * my + u * u * y2
        pts.append((qx, qy))

    if color_override:
        col = color_override
        w = 3
    elif elastic:
        col = (246, 196, 83, 235)
        w = 4
    else:
        col = (210, 236, 255, 220)
        w = 3

    draw.line(pts, fill=col, width=w, joint='curve')
    if progress >= 0.85:
        # Dewdrop glint
        gx, gy = pts[len(pts) // 2]
        draw.ellipse((gx - 3, gy - 3, gx + 3, gy + 3), fill=(245, 252, 255, 210))


def draw_anchor_pins(draw, anchors):
    for ax, ay in anchors:
        draw.ellipse((ax - 12, ay - 12, ax + 12, ay + 12), fill=(150, 210, 255, 55))
        draw.ellipse((ax - 5, ay - 5, ax + 5, ay + 5), fill=(225, 242, 255, 235))


def draw_sparkles(draw, cx, cy, t, color, count=10, radius=65):
    if t <= 0 or t >= 1:
        return
    a = int(255 * (1.0 - t))
    for i in range(count):
        ang = i * (2 * math.pi / count) + 0.3
        dist = ease_out(t) * radius * (0.75 + 0.35 * ((i * 7) % 3) / 2)
        px = cx + math.cos(ang) * dist
        py = cy + math.sin(ang) * dist
        r = max(1.5, (1.0 - t) * 5.0)
        draw.ellipse((px - r, py - r, px + r, py + r), fill=color + (a,))


def build_icon():
    src = Image.open(p('art-src', 'icon-app.jpg')).convert('RGB')
    icon = src.resize((1024, 1024), Image.LANCZOS)
    out_png = p('branding', 'adsgram-icon-1024.png')
    icon.save(out_png, format='PNG', optimize=True)
    out_jpg = p('branding', 'adsgram-icon-1024.jpg')
    icon.save(out_jpg, format='JPEG', quality=92, optimize=True, progressive=True)
    print(f'Icon PNG: {out_png} ({os.path.getsize(out_png) / 1024:.1f} KB)')
    print(f'Icon JPG: {out_jpg} ({os.path.getsize(out_jpg) / 1024:.1f} KB)')


def build_video():
    bg_garden = load_cover_bg(('prototype', 'assets', 'bg', 'night-garden.webp'), dim=0.38)
    bg_neon = load_cover_bg(('prototype', 'assets', 'bg', 'neon-city.webp'), dim=0.42)

    sp_orb = load_sprite(('prototype', 'assets', 'sprites', 'spider-garden-orb-weaver.webp'), 112)
    sp_volt = load_sprite(('prototype', 'assets', 'sprites', 'spider-volt.webp'), 116)
    sp_jumper = load_sprite(('prototype', 'assets', 'sprites', 'spider-jumping.webp'), 108)
    sp_tarantula = load_sprite(('prototype', 'assets', 'sprites', 'spider-royal-tarantula.webp'), 122)

    in_firefly = load_sprite(('prototype', 'assets', 'sprites', 'insect-firefly.webp'), 78)
    in_beetle = load_sprite(('prototype', 'assets', 'sprites', 'insect-beetle.webp'), 92)
    in_boss = load_sprite(('prototype', 'assets', 'sprites', 'boss-giant-hornet.webp'), 188)

    ui_cocoon = load_sprite(('prototype', 'assets', 'ui', 'item-silk-cocoon.webp'), 68)
    ui_chitin = load_sprite(('prototype', 'assets', 'ui', 'item-chitin-crystal.webp'), 58)
    ui_icon = Image.open(p('art-src', 'icon-app.jpg')).convert('RGBA').resize((184, 184), Image.LANCZOS)
    # Round corners on app icon for end card
    mask = Image.new('L', (184, 184), 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, 183, 183), radius=42, fill=255)
    ui_icon.putalpha(mask)

    f_banner = ImageFont.truetype(f'{FONTS}/segoeuib.ttf', 34)
    f_pop = ImageFont.truetype(f'{FONTS}/segoeuib.ttf', 38)
    f_sub = ImageFont.truetype(f'{FONTS}/seguisb.ttf', 26)
    f_title = ImageFont.truetype(f'{FONTS}/georgiab.ttf', 74)
    f_cta = ImageFont.truetype(f'{FONTS}/segoeuib.ttf', 34)
    f_boss = ImageFont.truetype(f'{FONTS}/segoeuib.ttf', 22)

    # Arena anchor ring (1:1 720x720)
    anchors = [
        (165, 135), (360, 118), (555, 135),
        (615, 315), (600, 515),
        (510, 615), (210, 615),
        (120, 515), (105, 315)
    ]
    center = (360, 365)

    # Pre-baked decorative orb-web for end card
    end_web = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    ewd = ImageDraw.Draw(end_web)
    for i in range(12):
        ang = 2 * math.pi * i / 12
        ewd.line([(360, 360), (360 + 420 * math.cos(ang), 360 + 420 * math.sin(ang))], fill=(180, 215, 255, 48), width=2)
    for r in (95, 175, 260, 345):
        ewd.ellipse((360 - r, 360 - r, 360 + r, 360 + r), outline=(180, 215, 255, 42), width=2)

    # Threads woven in Scene 1
    threads = [
        (anchors[0], anchors[5], False, 0.10, 0.55),
        (anchors[2], anchors[6], False, 0.45, 0.90),
        (anchors[8], anchors[3], True, 0.85, 1.35),
        (anchors[7], anchors[4], False, 1.25, 1.70),
        (anchors[1], center, True, 1.55, 1.95),
    ]

    with tempfile.TemporaryDirectory() as tmpdir:
        for fi in range(TOTAL_FRAMES):
            t = fi / FPS

            # ---- SCENE 1 & 2 (0.0s .. 4.3s): Night Garden Gameplay ----
            if t < 4.3:
                frame = bg_garden.copy()
                draw = ImageDraw.Draw(frame)

                # Ambient glowing motes
                for m in range(14):
                    mx = (m * 97 + t * (16 + (m % 3) * 8)) % W
                    my = (H - (m * 71 + t * (22 + (m % 4) * 6)) % H)
                    r = 2 + (m % 3)
                    draw.ellipse((mx - r, my - r, mx + r, my + r), fill=(210, 240, 255, 110))

                draw_anchor_pins(draw, anchors)

                # Draw threads with weaving animation & impact wobble
                impact_wobble = 0.0
                if 2.1 <= t < 3.4:
                    impact_wobble = math.sin((t - 2.1) * 32) * 10 * max(0.0, 1.0 - (t - 2.1) / 1.3)

                for p1, p2, elastic, t0, t1 in threads:
                    prog = ease_out((t - t0) / (t1 - t0)) if t >= t0 else 0.0
                    draw_web_thread(draw, p1, p2, prog, elastic=elastic, wobble=impact_wobble if elastic else impact_wobble * 0.4)

                # Animated weaving finger/cursor dot in Scene 1
                for p1, p2, elastic, t0, t1 in threads:
                    if t0 <= t <= t1:
                        u = ease_out((t - t0) / (t1 - t0))
                        fx, fy = lerp(p1[0], p2[0], u), lerp(p1[1], p2[1], u)
                        draw.ellipse((fx - 18, fy - 18, fx + 18, fy + 18), fill=(124, 196, 255, 75), outline=(210, 240, 255, 220), width=2)
                        draw.ellipse((fx - 6, fy - 6, fx + 6, fy + 6), fill=(255, 255, 255, 240))

                # Scene 2 insects & spider hunt
                ff_pos = (485, 315)
                bt_pos = (245, 445)

                if t < 2.2:
                    # Hero spider perched at center, subtle breathing
                    bob = math.sin(t * 5) * 3
                    paste_centered(frame, sp_orb, center[0], center[1] + bob, angle_deg=math.sin(t * 2) * 6, glow_color=(120, 190, 255), glow_radius=12)
                    draw_pill_banner(frame, 'WEAVE YOUR WEB', 64, f_banner, accent=(124, 196, 255), alpha=ease_out(min(1.0, t / 0.35)))
                else:
                    # Firefly flies in (2.2 -> 2.55), gets trapped (2.55 -> 3.05), wrapped at 3.05
                    if t < 2.55:
                        u = ease_out((t - 2.2) / 0.35)
                        fx, fy = lerp(740, ff_pos[0], u), lerp(210, ff_pos[1], u)
                        paste_centered(frame, in_firefly, fx, fy, angle_deg=65, glow_color=(212, 255, 106), glow_radius=18)
                    elif t < 3.05:
                        jit = math.sin(t * 48) * 3
                        paste_centered(frame, in_firefly, ff_pos[0] + jit, ff_pos[1] - jit, angle_deg=40 + jit * 4, glow_color=(212, 255, 106), glow_radius=18)
                        # Countdown ring
                        draw.arc((ff_pos[0] - 42, ff_pos[1] - 42, ff_pos[0] + 42, ff_pos[1] + 42), -90, 200, fill=(212, 255, 106, 220), width=4)
                    else:
                        # Cocoon + score popup
                        c_age = (t - 3.05) / 1.25
                        paste_centered(frame, ui_cocoon, ff_pos[0], ff_pos[1], scale=1.0, alpha=max(0.0, 1.0 - c_age * 0.5), glow_color=(212, 255, 106), glow_radius=14)
                        draw_sparkles(draw, ff_pos[0], ff_pos[1], min(1.0, (t - 3.05) / 0.55), (212, 255, 106), count=12, radius=78)
                        pop_y = ff_pos[1] - 48 - (t - 3.05) * 42
                        pop_a = int(255 * max(0.0, 1.0 - (t - 3.05) / 0.95))
                        if pop_a > 10:
                            draw_text_centered(draw, '+30  COMBO x2', ff_pos[0], pop_y, f_pop, (212, 255, 106, pop_a))

                    # Beetle flies in (2.35 -> 2.8), trapped (2.8 -> 3.45), zapped by Volt Spider at 3.45!
                    if 2.35 <= t < 2.8:
                        u = ease_out((t - 2.35) / 0.45)
                        bx, by = lerp(-40, bt_pos[0], u), lerp(520, bt_pos[1], u)
                        paste_centered(frame, in_beetle, bx, by, angle_deg=-70, glow_color=(192, 132, 252), glow_radius=14)
                    elif 2.8 <= t < 3.45:
                        jit = math.cos(t * 44) * 3
                        paste_centered(frame, in_beetle, bt_pos[0] + jit, bt_pos[1] + jit, angle_deg=-45 + jit * 3, glow_color=(192, 132, 252), glow_radius=14)
                        draw.arc((bt_pos[0] - 46, bt_pos[1] - 46, bt_pos[0] + 46, bt_pos[1] + 46), -90, 230, fill=(246, 196, 83, 225), width=4)
                    elif t >= 3.45:
                        z_age = (t - 3.45) / 0.85
                        paste_centered(frame, ui_cocoon, bt_pos[0], bt_pos[1], alpha=max(0.0, 1.0 - z_age * 0.4), glow_color=(110, 231, 255), glow_radius=16)
                        draw_sparkles(draw, bt_pos[0], bt_pos[1], min(1.0, (t - 3.45) / 0.5), (110, 231, 255), count=14, radius=85)
                        # Lightning bolt from Volt Spider to Beetle!
                        if t < 3.85:
                            mid1 = ((ff_pos[0] + bt_pos[0]) / 2 - 22, (ff_pos[1] + bt_pos[1]) / 2 - 18)
                            mid2 = ((ff_pos[0] + bt_pos[0]) / 2 + 18, (ff_pos[1] + bt_pos[1]) / 2 + 22)
                            draw.line([ff_pos, mid1, mid2, bt_pos], fill=(110, 231, 255, 245), width=6)
                            draw.line([ff_pos, mid1, mid2, bt_pos], fill=(240, 252, 255, 255), width=2)
                        pop_y = bt_pos[1] - 52 - (t - 3.45) * 45
                        pop_a = int(255 * max(0.0, 1.0 - (t - 3.45) / 0.85))
                        if pop_a > 10:
                            draw_text_centered(draw, '+90  ZAP x3!', bt_pos[0], pop_y, f_pop, (110, 231, 255, pop_a))

                    # Spider sprints from center -> firefly (2.6 -> 3.05), transforms to Volt Spider (3.3 -> 4.3)
                    if t < 2.6:
                        sx, sy, sang = center[0], center[1], -15
                        cur_sp, gcol = sp_orb, (120, 190, 255)
                    elif t < 3.05:
                        u = ease_in_out((t - 2.6) / 0.45)
                        sx, sy = lerp(center[0], ff_pos[0], u), lerp(center[1], ff_pos[1], u)
                        sang = -65 + math.sin(t * 45) * 8
                        cur_sp, gcol = sp_orb, (120, 190, 255)
                    else:
                        sx, sy = ff_pos[0] - 12, ff_pos[1] + 10
                        sang = 125 + math.sin(t * 8) * 5
                        cur_sp, gcol = (sp_volt, (110, 231, 255)) if t >= 3.35 else (sp_orb, (120, 190, 255))

                    paste_centered(frame, cur_sp, sx, sy, angle_deg=sang, glow_color=gcol, glow_radius=16)
                    draw_pill_banner(frame, 'CATCH · EVOLVE · COMBO', 64, f_banner, accent=(212, 255, 106))

            # ---- SCENE 3 (4.3s .. 5.65s): Boss Fight in Neon City ----
            elif t < 5.65:
                st = t - 4.3
                frame = bg_neon.copy()
                draw = ImageDraw.Draw(frame)
                draw_anchor_pins(draw, anchors)

                # Neon pink & golden reinforced web
                wob = math.sin(st * 36) * 8
                draw_web_thread(draw, anchors[0], anchors[5], 1.0, color_override=(255, 105, 180, 225), wobble=wob)
                draw_web_thread(draw, anchors[2], anchors[6], 1.0, elastic=True, wobble=-wob)
                draw_web_thread(draw, anchors[8], anchors[3], 1.0, elastic=True, wobble=wob * 0.7)
                draw_web_thread(draw, anchors[7], anchors[4], 1.0, color_override=(110, 231, 255, 225), wobble=-wob * 0.5)

                # Boss swoops in (0.0 -> 0.35), struggles & takes hits (0.35 -> 1.05), defeated burst (1.05 -> 1.35)
                boss_x = lerp(760, 365, ease_out(min(1.0, st / 0.35)))
                boss_y = 350 + math.sin(st * 18) * 10
                if st < 1.05:
                    hit_flash = (0.55 <= st <= 0.65) or (0.88 <= st <= 0.98)
                    b_scale = 1.0 + (0.08 if hit_flash else 0.0)
                    paste_centered(frame, in_boss, boss_x, boss_y, angle_deg=12 + math.sin(st * 28) * 8, scale=b_scale, glow_color=(255, 95, 120), glow_radius=24)
                    # Royal Tarantula charging in from bottom-left
                    tx = lerp(190, 315, ease_out(min(1.0, st / 0.85)))
                    ty = lerp(525, 415, ease_out(min(1.0, st / 0.85)))
                    paste_centered(frame, sp_tarantula, tx, ty, angle_deg=-42, glow_color=(255, 138, 76), glow_radius=16)
                    if hit_flash:
                        draw_sparkles(draw, boss_x, boss_y, 0.35, (255, 210, 100), count=14, radius=95)
                else:
                    # Boss defeated explosion + Chitin reward
                    d_t = (st - 1.05) / 0.30
                    draw_sparkles(draw, 365, 350, min(1.0, d_t), (255, 210, 100), count=20, radius=140)
                    paste_centered(frame, sp_tarantula, 330, 410, angle_deg=-25, glow_color=(255, 138, 76), glow_radius=18)
                    paste_centered(frame, ui_chitin, 420, 310 - d_t * 24, scale=1.15, glow_color=(200, 255, 98), glow_radius=16)
                    draw_text_centered(draw, 'BOSS DEFEATED! +300', 360, 240 - d_t * 20, f_pop, (255, 226, 154, 255))

                # Boss HP Bar HUD at top
                hp_frac = 1.0 if st < 0.55 else (0.45 if st < 0.90 else (0.15 if st < 1.05 else 0.0))
                bx0, by0, bx1, by1 = 150, 26, 570, 96
                draw.rounded_rectangle((bx0, by0, bx1, by1), radius=18, fill=(34, 12, 22, 240), outline=(255, 92, 114, 220), width=2)
                draw.text((bx0 + 18, by0 + 10), 'BOSS: GIANT HORNET', font=f_boss, fill=(255, 195, 205, 255))
                hp_lbl = '3/3' if hp_frac > 0.6 else ('1/3' if hp_frac > 0 else '0/3')
                draw.text((bx1 - 56, by0 + 10), hp_lbl, font=f_boss, fill=(255, 210, 102, 255))
                bar_x0, bar_y0, bar_x1, bar_y1 = bx0 + 18, by0 + 46, bx1 - 18, by0 + 58
                draw.rounded_rectangle((bar_x0, bar_y0, bar_x1, bar_y1), radius=6, fill=(74, 26, 40, 255))
                if hp_frac > 0:
                    fw = max(14, int((bar_x1 - bar_x0) * hp_frac))
                    draw.rounded_rectangle((bar_x0, bar_y0, bar_x0 + fw, bar_y1), radius=6, fill=(255, 88, 108, 255))

            # ---- SCENE 4 (5.65s .. 7.0s): High-CTR End Card ----
            else:
                et = t - 5.65
                en = ease_out(min(1.0, et / 0.35))
                frame = bg_garden.copy()
                frame.alpha_composite(end_web)
                draw = ImageDraw.Draw(frame)

                # Side spider showcase
                paste_centered(frame, sp_jumper, lerp(60, 145, en), 235, angle_deg=-25, scale=0.95, alpha=en, glow_color=(126, 245, 196), glow_radius=14)
                paste_centered(frame, sp_volt, lerp(660, 575, en), 235, angle_deg=25, scale=0.95, alpha=en, glow_color=(110, 231, 255), glow_radius=14)

                # Center App Icon with glow
                icon_scale = 0.85 + 0.15 * en
                paste_centered(frame, ui_icon, 360, 205, scale=icon_scale, alpha=en, glow_color=(124, 196, 255), glow_radius=24)

                # Title & Tagline
                draw_text_centered(draw, 'Silkbound', 360, 362, f_title, (244, 248, 255, int(255 * en)), shadow_offset=4)
                draw_text_centered(draw, 'Weave the Web. Hunt Bosses.', 360, 428, f_sub, (255, 218, 128, int(255 * en)), shadow_offset=2)
                draw_text_centered(draw, '16 Spiders  ·  10 Biomes  ·  Free in Telegram', 360, 470, f_boss, (190, 212, 245, int(235 * en)), shadow_offset=2)

                # Pulsing CTA button
                pulse = 1.0 + 0.04 * math.sin(et * 9.0)
                bw, bh = int(380 * pulse), int(78 * pulse)
                bx0, by0 = (W - bw) // 2, 560 - bh // 2
                draw.rounded_rectangle((bx0 - 6, by0 - 6, bx0 + bw + 6, by0 + bh + 6), radius=(bh + 12) // 2, fill=(124, 196, 255, 65))
                draw.rounded_rectangle((bx0, by0, bx0 + bw, by0 + bh), radius=bh // 2, fill=(134, 204, 255, 255), outline=(235, 248, 255, 220), width=2)
                # Play triangle + text
                draw_text_centered(draw, 'PLAY FREE NOW', 376, 560, f_cta, (8, 18, 38, 255), shadow_offset=0)
                tx = bx0 + 46
                draw.polygon([(tx, 546), (tx, 574), (tx + 22, 560)], fill=(8, 18, 38, 255))

            frame.convert('RGB').save(os.path.join(tmpdir, f'f_{fi:04d}.png'))

        ffmpeg_exe = imageio_ffmpeg.get_ffmpeg_exe()
        out_mp4 = p('branding', 'adsgram-promo-720x720.mp4')

        # Encode with adaptive CRF so output is crisp AND strictly <= 490 KB (< 500 KB)
        for crf in (25, 27, 29, 31, 33, 35):
            cmd = [
                ffmpeg_exe, '-y',
                '-framerate', str(FPS),
                '-i', os.path.join(tmpdir, 'f_%04d.png'),
                '-c:v', 'libx264',
                '-preset', 'slow',
                '-profile:v', 'main',
                '-level', '3.1',
                '-pix_fmt', 'yuv420p',
                '-crf', str(crf),
                '-maxrate', '480k',
                '-bufsize', '960k',
                '-movflags', '+faststart',
                '-an',
                out_mp4
            ]
            subprocess.run(cmd, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
            sz = os.path.getsize(out_mp4)
            print(f'Encoded CRF={crf}: {sz} bytes ({sz / 1024:.1f} KB)')
            if sz <= MAX_BYTES:
                break

        final_sz = os.path.getsize(out_mp4)
        print(f'Final AdsGram video: {out_mp4} -> {final_sz} bytes ({final_sz / 1024:.1f} KB)')
        if final_sz > 500_000:
            raise RuntimeError(f'Video exceeded 500 KB: {final_sz} bytes')


if __name__ == '__main__':
    build_icon()
    build_video()
