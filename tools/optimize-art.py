"""Builds game-ready art from Gemini originals in art-src/.

Sprites/icons (generated on pure black): black background -> transparency.
  * pixels connected to the image border through dark pixels are background;
    their alpha ramps with brightness (keeps soft glows, unpremultiplied colour);
  * everything enclosed by the bright silhouette stays opaque (so dark bodies
    such as the Black Widow do not turn see-through).
Backgrounds: resized 9:16 WebP.
Run: python tools/optimize-art.py
"""
import os
import numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'art-src')
OUT = os.path.join(ROOT, 'prototype', 'assets')

SPRITE_SIZE = 256
BG_SIZE = (720, 1290)
T_HIGH = 70  # brightness that counts as "object" for the flood fill


def black_to_alpha(im):
    rgb = np.asarray(im.convert('RGB')).astype(np.float32)
    v = rgb.max(axis=2)
    dark = v < T_HIGH
    lab, _ = ndimage.label(dark)
    border = np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))
    border = border[border > 0]
    bg = np.isin(lab, border)
    core = ~bg
    # soften the core edge a little so it blends with the ramp
    core_a = ndimage.gaussian_filter(core.astype(np.float32), 1.2)
    ramp = np.clip((v - 6) / (T_HIGH - 6), 0, 1) ** 0.9
    a = np.where(core, 1.0, np.maximum(ramp, core_a))
    a = np.clip(a, 0, 1)
    # unpremultiply colour where partially transparent so glows keep their hue
    safe = np.maximum(a, 1e-3)[..., None]
    col = np.where(a[..., None] < 1, np.clip(rgb / safe, 0, 255), rgb)
    rgba = np.dstack([col, a * 255]).astype(np.uint8)
    return Image.fromarray(rgba, 'RGBA')


def crop_square(im, pad=0.04):
    bbox = im.getchannel('A').point(lambda x: 255 if x > 8 else 0).getbbox()
    im = im.crop(bbox)
    w, h = im.size
    side = int(max(w, h) * (1 + pad * 2))
    canvas = Image.new('RGBA', (side, side), (0, 0, 0, 0))
    canvas.paste(im, ((side - w) // 2, (side - h) // 2))
    return canvas


def save_webp(im, path, q):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    im.save(path, 'WEBP', quality=q, method=6)
    print(f'{os.path.relpath(path, ROOT):55s} {im.size[0]}x{im.size[1]}  {os.path.getsize(path)//1024} KB')


def main():
    for f in sorted(os.listdir(SRC)):
        name, _ = os.path.splitext(f)
        im = Image.open(os.path.join(SRC, f))
        if name.startswith('bg-'):
            im = im.convert('RGB').resize(BG_SIZE, Image.LANCZOS)
            save_webp(im, os.path.join(OUT, 'bg', name[3:] + '.webp'), 78)
        elif name == 'icon-app':
            sq = im.convert('RGB')
            for s in (512, 192):
                p = os.path.join(OUT, 'ui', f'app-icon-{s}.png')
                os.makedirs(os.path.dirname(p), exist_ok=True)
                sq.resize((s, s), Image.LANCZOS).save(p, optimize=True)
                print(f'{os.path.relpath(p, ROOT):55s} {s}x{s}  {os.path.getsize(p)//1024} KB')
            save_webp(sq.resize((512, 512), Image.LANCZOS), os.path.join(OUT, 'ui', 'app-icon.webp'), 82)
        else:
            sp = crop_square(black_to_alpha(im)).resize((SPRITE_SIZE, SPRITE_SIZE), Image.LANCZOS)
            sub = 'ui' if name.startswith('item-') else 'sprites'
            save_webp(sp, os.path.join(OUT, sub, name + '.webp'), 86)


if __name__ == '__main__':
    main()
