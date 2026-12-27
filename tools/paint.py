#!/usr/bin/env python3
"""Paint coach vinyl, safety markings and Bengali lettering at final atlas scale."""
from math import sin, cos, pi
from pathlib import Path
import os
import numpy as np
import cv2 as cv
from PIL import Image, ImageDraw, ImageFont, features
from bake import ASSETS, encode, write_archive

if not features.check('raqm'):
    raise RuntimeError('A libraqm-enabled Pillow build is required to shape Bengali.')
BENGALI = os.environ.get('BN_FONT', 'NotoSansBengali-Bold.ttf')
LATIN = str(ASSETS/'Ubuntu-B.ttf')
ITALIC = str(ASSETS/'Ubuntu-BI.ttf')
MONO = str(ASSETS/'UbuntuMono-B.ttf')
IVORY, MANGO, CORAL = '#fff4d8', '#ffb229', '#ff4835'
TEAL, DARK, JADE = '#087478', '#082833', '#24c6a1'


def label(d, xy, text, size, colour, font=LATIN, maxw=None, outline=0, stroke=DARK):
    if font == BENGALI:
        text = text.replace('-', '‐')
    opts = dict(language='bn', direction='ltr') if font == BENGALI else {}
    while size > 5:
        face = ImageFont.truetype(font, size, layout_engine=ImageFont.Layout.RAQM)
        box = d.textbbox((0, 0), text, font=face, **opts)
        if not maxw or box[2]-box[0] <= maxw:
            break
        size -= 1
    d.text((xy[0]-(box[2]+box[0])*.5, xy[1]-(box[3]+box[1])*.5),
           text, fill=colour, font=face, stroke_width=outline, stroke_fill=stroke, **opts)


class Atlas:
    def __init__(self, n):
        self.sheet = Image.new('RGB', (n, n), DARK)
        self.rects = {}

    def tile(self, key, x, y, patch):
        w, h = patch.size
        rect = [x, y, x+w, y+h]
        for name, (x0, y0, x1, y1) in self.rects.items():
            if x1 > x and y1 > y and x0 < x+w and y0 < y+h:
                raise ValueError((key, name))
        assert x+w <= self.sheet.width and y+h <= self.sheet.height
        self.rects[key] = rect
        self.sheet.paste(patch, (x, y))

    def save(self, archive, name, rough=115):
        # Broad exposure fading, vertical run-off and small ink relief. Heights
        # come from the artwork, so the normal follows each printed edge.
        rgb = np.array(self.sheet, np.float32)
        rng = np.random.default_rng(143)
        n = self.sheet.width
        grit = rng.normal(0, 1, (n, n)).astype('f')
        def wear(w, h):
            return cv.resize(rng.normal(0, 1, (h, w)).astype('f'), (n, n), interpolation=cv.INTER_CUBIC)
        rain = wear(n//5, 18)
        faded = wear(37, 33)
        ink = cv.cvtColor(rgb, cv.COLOR_RGB2GRAY)/255.
        relief = cv.GaussianBlur(ink, (5, 5), .9)*.36 + .016*grit
        dx = cv.Sobel(relief, -1, 1, 0, ksize=3)
        dy = -cv.Sobel(relief, -1, 0, 1, ksize=3)
        normal = np.dstack((-dx, -dy, np.ones_like(ink)))
        normal *= 127/np.linalg.norm(normal, axis=-1, keepdims=True)
        scaled = 255 - np.minimum(28, abs(rain)*3 + abs(faded)*2.5)
        orm = np.dstack((scaled, rough + 9*grit + 13*rain - ink*17, 9+3*grit, np.round(ink*17)*9+52))
        rgb = rgb*(.985 + .019*rain + .013*faded)[:, :, None] + (1.9*grit)[:, :, None]
        def reduce(a):
            return cv.resize(a, (n//2, n//2), interpolation=cv.INTER_AREA)
        write_archive(archive, {name: encode(rgb, 92), name+'Normal': encode(reduce(128+normal), 84),
                                name+'Data': encode(reduce(orm), 82), 'rects': self.rects})


def crest(d, x, y, scale):
    def p(a, b):
        return round(x+scale*a), round(y+scale*b)
    d.ellipse([p(-40, -45), p(40, 35)], fill=CORAL)
    d.polygon([p(-50, 10), p(1, -50), p(-3, 10)], fill=IVORY)
    d.polygon([p(5, -38), p(38, 8), p(5, 8)], fill=MANGO)
    d.polygon([p(-64, 9), p(-14, 17), p(14, 17), p(63, 8), p(36, 30), p(-37, 30)], fill=DARK)
    for i in range(3):
        d.line([p(u, 31+i*7+sin(u*.085)*2.1) for u in range(-55+10*i, 55-10*i)], fill=IVORY, width=max(1, int(3*scale)))


def flank(reverse):
    img = Image.new('RGB', (2040, 286), TEAL)
    d = ImageDraw.Draw(img)
    def curve(x):
        return 144-164*sin(x/413+2.94)+53*sin(x/208-1.57)
    for off, c in [(-141, JADE), (-133, TEAL), (-107, MANGO), (-97, DARK),
                   (-91, CORAL), (-37, MANGO), (-12, IVORY), (72, JADE), (90, DARK)]:
        d.polygon([(0, 300)]+[(x, curve(x)+off) for x in range(0, 2045, 3)]+[(2044, 310)], fill=c)
    if reverse:
        img = img.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
        d = ImageDraw.Draw(img)
    d.rectangle((0, 4, 2040, 9), MANGO)
    d.rectangle((0, 269, 2040, 285), DARK)
    d.line((0, 263, 2040, 263), IVORY, 5)
    x = 1060 if reverse else 982
    crest(d, x-345, 101, .95)
    label(d, (x+32, 95), 'RONGDHARA', 105, IVORY, ITALIC, 600, 5)
    label(d, (x+43, 158), 'I N T E R C I T Y    •    0 7', 28, MANGO, ITALIC, 430, 3)
    for i in range(51):
        d.rectangle((i*40, 247, i*40+29, 252), '#ffd779' if i%3 else '#f04e47')
    return img


def panel(w, h, bg=DARK):
    img = Image.new('RGB', (w, h), bg)
    return img, ImageDraw.Draw(img)


def coach():
    atlas = Atlas(2048)
    for side in range(2):
        atlas.tile('side'+str(side), 4, 4+side*294, flank(side))
    img, d = panel(1024, 386, TEAL)
    for i, c in enumerate([JADE, IVORY, MANGO, CORAL, DARK, JADE, TEAL]):
        d.polygon([(0, 386)]+[(x, 315+.20*x+55*cos(x*.009)-310+47*i)
                               for x in range(0, 1028, 4)]+[(1024, 386)], fill=c)
    label(d, (515, 136), 'RONGDHARA', 135, IVORY, ITALIC, 860, 10)
    label(d, (512, 248), 'রঙধারা পরিবহন', 87, MANGO, BENGALI, 786, 6)
    atlas.tile('stern', 4, 594, img)
    img, d = panel(998, 203)
    label(d, (499, 105), 'রঙধারা', 180, IVORY, BENGALI, 700)
    crest(d, 117, 106, 1.36)
    for i in range(3):
        x = 826+47*i
        d.polygon([(x, 161), (x+47, 41), (x+80, 41), (x+33, 161)], fill=[CORAL, MANGO, IVORY][i])
    atlas.tile('brow', 1038, 594, img)
    img, d = panel(510, 205, '#e9ebd9')
    d.rounded_rectangle((3, 3, 506, 201), 13, outline=DARK, width=7)
    label(d, (255, 56), 'ঢাকা মেট্রো-ব', 63, DARK, BENGALI, 443)
    label(d, (255, 144), '৭৮-০৩১৭', 94, DARK, BENGALI, 441)
    atlas.tile('plate', 1038, 807, img)
    img, d = panel(480, 205)
    crest(d, 240, 97, 1.73)
    atlas.tile('crest', 1558, 807, img)
    img, d = panel(1010, 171, '#102328')
    for j in range(5):
        y = j*34
        d.rounded_rectangle((10, y+1, 1000, y+27), 12, '#041417', '#347573', 3)
        for x in range(27, 1000, 22):
            d.line((x, y+6, x, y+25), '#243439', 4)
        d.line((19, y+29, 993, y+29), '#67a09c', 2)
    atlas.tile('engine', 4, 990, img)
    img, d = panel(1012, 213, '#3e4948')
    for row in range(15):
        for x in range(-2+row%2*8, 1012, 16):
            y = row*14
            d.regular_polygon((x, y, 7), 6, fill='#172326', outline='#676c68')
    atlas.tile('mesh', 1026, 1024, img)
    img, d = panel(1012, 159)
    label(d, (506, 82), 'নিরাপদ দূরত্ব বজায় রাখুন', 77, IVORY, BENGALI, 956)
    atlas.tile('distance', 4, 1171, img)
    for side in range(2):
        img, d = panel(480, 78, '#ebe0c5')
        for x in range(-60, 530, 96):
            d.polygon([(x, 0), (x+46, 0), (x+100, 78), (x+54, 78)], fill='#dc3222')
        if side:
            img = img.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
        atlas.tile('tape'+str(side), 1026+side*500, 1249, img)
    img, d = panel(634, 116, '#143239')
    label(d, (317, 58), 'TURBO  •  R 200', 61, '#e9e9d6', ITALIC, 592)
    atlas.tile('turbo', 4, 1344, img)
    img, d = panel(298, 116, '#efc52d')
    label(d, (149, 59), 'RD 07', 91, DARK, MONO)
    atlas.tile('fleet', 650, 1344, img)
    img, d = panel(1024, 112, '#16343a')
    label(d, (512, 55), 'R O N G D H A R A', 95, '#dfded2', ITALIC, 960)
    atlas.tile('script', 961, 1344, img)
    # Project-specific plates. Text is rasterised once with HarfBuzz/RAQM.
    digits = str.maketrans('0123456789', '০১২৩৪৫৬৭৮৯')
    for i in range(24):
        img, d = panel(322, 99, '#edf0e2')
        d.rectangle((3, 3, 318, 95), outline='#293337', width=3)
        label(d, (161, 27), ['ঢাকা মেট্রো-গ','বরিশাল-খ','খুলনা-গ'][i%3], 34, DARK, BENGALI, 280)
        label(d, (161, 69), f'{26+i%7}-{1011+i*263}'.translate(digits), 47, DARK, BENGALI)
        atlas.tile('car'+str(i), 4+340*(i%6), 1473+105*(i//6), img)
    img, d = panel(1012, 125, '#20242b')
    for i in range(12):
        label(d, (43+84*i, 67), str(i+1).zfill(2), 35, '#e4b960', MONO)
    atlas.tile('locker', 4, 1904, img)
    atlas.save('signwriting', 'coach')


if __name__ == '__main__':
    coach()
