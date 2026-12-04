"""Builds the game's music, sound effects and ambience from free stock audio.

Sources (downloaded into a cache folder, see --cache):
  * Music  - Kevin MacLeod, incompetech.com, Creative Commons BY 4.0 (attribution shown in Settings).
  * SFX and ambience - Mixkit (mixkit.co), Mixkit Sound Effects Free License (no attribution needed).

Output (prototype/assets/audio/):
  music/<key>.mp3  mono 56 kbps, capped length, fade out, loudness-matched; streamed by <audio>.
  sfx/<key>.mp3    leading silence trimmed, cut short, peak-normalised; decoded into Web Audio buffers.
  amb/<key>.mp3    seamless loops: the tail is cross-faded into the head, then the file is padded with
                   PAD seconds of wrapped-around audio on both sides so the mp3 encoder delay never lands
                   inside the loop. The game loops [PAD, PAD + loop] (see prototype/js/audio-assets.js).
  prototype/js/audio-assets.js  generated manifest (files, loop lengths, credits).

Needs numpy and imageio-ffmpeg (bundled ffmpeg with libmp3lame).
Run: python tools/make-audio.py [--cache DIR]
"""
import argparse
import json
import os
import subprocess
import urllib.parse
import urllib.request

import imageio_ffmpeg
import numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'prototype', 'assets', 'audio')
MANIFEST = os.path.join(ROOT, 'prototype', 'js', 'audio-assets.js')
FF = imageio_ffmpeg.get_ffmpeg_exe()
SR = 44100
PAD = 0.25
UA = 'Mozilla/5.0 (asset build script)'

INCOMPETECH = 'https://incompetech.com/music/royalty-free/mp3-royaltyfree/{}.mp3'
MIXKIT = 'https://assets.mixkit.co/active_storage/sfx/{0}/{0}-preview.mp3'

# key -> incompetech title. Each biome gets its own mood; the menu alternates two calm, mysterious themes.
MUSIC = {
    'menu': 'Fairytale Waltz',
    'menu2': 'Immersed',
    'garden': 'Comfortable Mystery',
    'attic': 'Industrial Music Box',
    'greenhouse': 'Night Cave',
    'neon': 'Ethernight Club',
    'storm': 'Danger Storm',
    'frost': 'Frost Waltz',
    'swamp': 'Spellbound',
    'canyon': 'Desert City',
    'grotto': 'Ether Vox',
    'volcano': 'Firesong',
    'temple': 'Temple of the Manes',
    'clockwork': 'Professor and the Plant',
    'graveyard': 'Graveyard Shift',
    'void': 'Crypto',
    'boss': 'Volatile Reaction',
    'boss_final': 'Five Armies',
}
MUSIC_CAP = 180.0   # seconds; long pieces are cut with a gentle fade (the game rests and restarts them)
MUSIC_KBPS = 56

# key -> (mixkit id, max length s, fade-out s)
SFX = {
    'weave': (2332, 0.9, 0.55),      # nylon guitar note: pitched per thread length
    'catch': (2894, 0.45, 0.2),      # springy boing as the web catches a bug
    'thud': (2072, 0.14, 0.08),      # extra weight for beetles
    'cocoon': (2999, 0.75, 0.3),     # magic bubbles while wrapping; pitch rises with combo
    'snap': (2364, 0.12, 0.06),      # thread breaks
    'sting': (35, 0.7, 0.3),         # angry wasp buzz
    'hurt': (2029, 1.5, 0.5),        # life lost
    'success': (2019, 2.4, 0.6),     # wave cleared / achievement
    'win': (2059, 2.4, 0.5),         # level victory
    'reward': (1938, 1.0, 0.3),      # chitin / purchase / bonus
    'lose': (2025, 2.0, 0.5),        # game over
    'boss_in': (227, 2.4, 0.6),      # ominous drums when a boss arrives
    'boss_buzz': (42, 1.4, 0.4),     # giant insect wings (arrival and hits)
    'boss_down': (2063, 1.7, 0.4),   # boss defeated
    'click': (1124, 0.1, 0.04),      # UI buttons
    'leap': (1491, 0.3, 0.12),       # jumping spider leap
    'drip': (3179, 1.6, 0.5),        # cave drip (grotto ambience one-shot)
}
SFX_KBPS = 96

# key -> (mixkit id, max loop length s, cross-fade s)
AMB = {
    'garden': (1789, 40, 2.0),       # summer night crickets
    'attic': (1172, 26, 2.0),        # cold wind inside an old house
    'greenhouse': (2431, 30, 2.0),   # jungle rain and birds
    'neon': (2393, 15, 1.5),         # light rain on the city
    'storm': (2402, 40, 2.5),        # thunderstorm
    'frost': (1175, 13, 1.5),        # winter wind
    'swamp': (1782, 33, 2.0),        # crickets near the swamp
    'canyon': (2495, 40, 2.5),       # desert air
    'volcano': (1330, 24, 2.0),      # fire crackles
    'temple': (3126, 40, 2.5),       # flowing water
    'clockwork': (1072, 30, 1.0),    # old pendulum clock
    'graveyard': (1157, 12, 1.5),    # graveyard wind
    'void': (894, 40, 2.5),          # eerie wind tunnel
}
AMB_KBPS = 48


def fetch(url, path):
    if os.path.exists(path) and os.path.getsize(path) > 0:
        return
    req = urllib.request.Request(url, headers={'User-Agent': UA})
    with urllib.request.urlopen(req, timeout=60) as r, open(path + '.part', 'wb') as f:
        f.write(r.read())
    os.replace(path + '.part', path)


def load(path):
    raw = subprocess.run([FF, '-v', 'error', '-i', path, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'],
                         capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32).astype(np.float64)


def encode(x, path, kbps):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    data = np.clip(x, -1, 1).astype(np.float32).tobytes()
    subprocess.run([FF, '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-',
                    '-c:a', 'libmp3lame', '-b:a', f'{kbps}k', '-map_metadata', '-1', path],
                   input=data, check=True)


def fade(x, fin, fout):
    x = x.copy()
    n_in, n_out = int(fin * SR), int(fout * SR)
    if n_in:
        x[:n_in] *= np.linspace(0, 1, n_in)
    if n_out:
        x[-n_out:] *= np.linspace(1, 0, n_out) ** 1.5
    return x


def rms_db(x):
    return 20 * np.log10(np.sqrt(np.mean(x ** 2)) + 1e-12)


def norm(x, target_rms_db, peak=0.95):
    gain = 10 ** ((target_rms_db - rms_db(x)) / 20)
    gain = min(gain, peak / (np.abs(x).max() + 1e-12))
    return x * gain


def build_music(cache):
    out = {}
    for key, title in MUSIC.items():
        src = os.path.join(cache, 'music', title + '.mp3')
        os.makedirs(os.path.dirname(src), exist_ok=True)
        fetch(INCOMPETECH.format(urllib.parse.quote(title)), src)
        x = load(src)
        x = x[: int(MUSIC_CAP * SR)]
        x = fade(x, 0.05, 4.0 if len(x) >= MUSIC_CAP * SR - 1 else 0.5)
        x = norm(x, -19.0)
        encode(x, os.path.join(OUT, 'music', key + '.mp3'), MUSIC_KBPS)
        out[key] = {'title': title, 'duration': round(len(x) / SR, 2)}
        print(f'music {key:12} {title:26} {len(x) / SR:6.1f}s')
    return out


def build_sfx(cache):
    for key, (mid, max_len, fo) in SFX.items():
        src = os.path.join(cache, 'sfx', f'{mid}.mp3')
        os.makedirs(os.path.dirname(src), exist_ok=True)
        fetch(MIXKIT.format(mid), src)
        x = load(src)
        a = np.abs(x)
        start = max(0, int(np.argmax(a > a.max() * 0.03)) - int(0.004 * SR))
        x = x[start: start + int(max_len * SR)]
        x = fade(x, 0.003, min(fo, len(x) / SR * 0.8))
        x = x / (np.abs(x).max() + 1e-12) * 0.9
        encode(x, os.path.join(OUT, 'sfx', key + '.mp3'), SFX_KBPS)
        print(f'sfx   {key:12} {len(x) / SR:5.2f}s')


def build_amb(cache):
    out = {}
    for key, (mid, max_len, xf) in AMB.items():
        src = os.path.join(cache, 'sfx', f'{mid}.mp3')
        os.makedirs(os.path.dirname(src), exist_ok=True)
        fetch(MIXKIT.format(mid), src)
        x = load(src)
        # skip a fade-in at the head of the recording, keep a window of max_len + xf
        x = x[int(0.3 * SR):]
        x = x[: int((max_len + xf) * SR)]
        n = int(xf * SR)
        head, body, tail = x[:n], x[n:-n], x[-n:]
        t = np.linspace(0, np.pi / 2, n)
        mixed = tail * np.cos(t) + head * np.sin(t)  # equal-power cross-fade: tail flows into head
        loop = np.concatenate([body, mixed])  # ends with ~head, starts with what follows head: seamless
        loop = norm(loop, -22.0, peak=0.9)
        p = int(PAD * SR)
        padded = np.concatenate([loop[-p:], loop, loop[:p]])
        encode(padded, os.path.join(OUT, 'amb', key + '.mp3'), AMB_KBPS)
        out[key] = round(len(loop) / SR, 4)
        print(f'amb   {key:12} loop {len(loop) / SR:5.2f}s')
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--cache', default=os.path.join(ROOT, 'audio-src'))
    args = ap.parse_args()
    music = build_music(args.cache)
    build_sfx(args.cache)
    loops = build_amb(args.cache)
    manifest = {
        'base': 'assets/audio/',
        'music': {k: f'music/{k}.mp3' for k in MUSIC},
        'sfx': {k: f'sfx/{k}.mp3' for k in SFX},
        'amb': {k: {'file': f'amb/{k}.mp3', 'start': PAD, 'loop': v} for k, v in loops.items()},
        'credits': sorted({m['title'] for m in music.values()}),
    }
    with open(MANIFEST, 'w', encoding='utf-8', newline='\n') as f:
        f.write('// Generated by tools/make-audio.py - do not edit by hand.\n')
        f.write('// Music: Kevin MacLeod (incompetech.com), CC BY 4.0. SFX/ambience: Mixkit Sound Effects Free License.\n')
        f.write('window.SilkAudioAssets = ' + json.dumps(manifest, indent=2) + ';\n')
    print('manifest ->', os.path.relpath(MANIFEST, ROOT))


if __name__ == '__main__':
    main()
