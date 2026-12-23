"""Joins the files in web/ into one page.

Writes index.html (loads three.js from a CDN) and android/assets/index.html (three.js inside, works offline).
"""
from pathlib import Path

ROOT = Path(__file__).resolve().parent
PARTS = ['b0_data.js', 'b_core.js', 'c_fx.js', 'd_level.js', 'd2_ops.js', 'e_actors.js', 'f_game.js', 'g_shop.js', 'v_versus.js', 'y_boot.js']


def read(name):
    return (ROOT / name).read_text(encoding='utf-8')


page = read('web/a_head.html') + "'use strict';\n" + ''.join(read('web/' + p) for p in PARTS) + read('web/z_tail.html')
three = read('vendor/three.min.js')
at = page.index('<script>')
offline = page[:at] + '<!-- three.js r160, MIT License, bundled so the game works offline -->\n<script>' + three + '</script>\n' + page[at:]

(ROOT / 'index.html').write_text(page, encoding='utf-8')
assets = ROOT / 'android/assets'
assets.mkdir(exist_ok=True)
(assets / 'index.html').write_text(offline, encoding='utf-8')
print('index.html', len(page), 'offline', len(offline))
