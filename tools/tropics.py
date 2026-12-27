#!/usr/bin/env python3
"""Original pinnate coconut, split banana and rice clumps with coverage mips."""
from base64 import b64decode
import json
from math import cos, pi, sin
import random

import cv2 as cv
import numpy as np
from PIL import Image, ImageDraw
from bake import ASSETS, encode, write_archive
from foliage import atlas

rand = random.Random(16982)
r = rand.uniform
N = 512


def scale(c, k):
    return tuple(min(255, round(t*k)) for t in c) + (255,)


def palm(i):
    img = Image.new('RGBA', (N, N))
    d = ImageDraw.Draw(img)
    colour = [(73, 103, 27), (105, 130, 43), (86, 115, 28), (58, 91, 31),
              (87, 118, 46), (140, 102, 45)][i]
    def axis(t):
        return 255+17*sin(t*4+i)*t, 508-501*t
    for side in [-1, 1]:
        for j in range(67):
            if rand.random() < (.09 if i != 5 else .22):
                continue
            t = max(0, j/69 + r(-.01, .01))
            x, y = axis(t)
            size = (1-t**2.3)**.7
            w = side*r(180, 239)*size*(.67+.33*sin(t*pi))
            h = min(r(22, 48)+r(75, 105)*t, (1-t)*365)
            k = r(.63, 1.2)
            if rand.random() < .06:
                w *= .6
            pts = [(x, y), (x+w*.32, y-h*.48), (x+w*.69, y-h*.91),
                   (x+w, y-h*r(.68, 1.22))]
            thick = r(7, 14)
            d.polygon(pts+[(pts[l][0], pts[l][1]+thick) for l in [2, 1, 0]], scale(colour, k))
            d.line(pts, scale(colour, k*1.31), 2)
            d.line([(a, b+thick*.69) for a, b in pts[:3]], scale(colour, k*.78), 2)
    for j in range(98):
        a, b = axis(j*.01), axis((j+1)*.01)
        d.line((a, b), scale((149, 135, 61), 1.), 11-j//11)
        d.line((a, b), scale((186, 172, 79), 1.), 3)
    return np.asarray(img)


def banana(i):
    img = Image.new('RGBA', (N, N))
    d = ImageDraw.Draw(img)
    colour = [(87, 131, 37), (114, 159, 44), (57, 104, 27), (85, 109, 24), (144, 142, 43)][i]
    def axis(t):
        return 253+37*t*sin(i+t*2), 508-497*t
    for side in [-1, 1]:
        splits = [(r(.13, .9), r(.09, .56)) for _ in range(i*3+1)]
        for j in range(230):
            t = .073+j*.004
            x, y = axis(t)
            width = 194*(sin(pi*(t-.065)/.935)**.52)*(1.12-.35*t)
            width *= 1+.047*sin(t*38+i)+.033*cos(t*73)
            width *= min([v for n, v in splits if abs(t-n)<.0084]+[1])
            h = width*.236+7
            k = .88+.11*side+.078*sin(t*198)+r(-.11, .12)
            p = [(x, y), (x+width*side*.62, y-h*.54), (x+side*width, y-h)]
            d.line(p, scale(colour, k), 5)
            d.line(p, scale(colour, k*1.16), 1)
            if i > 2 and rand.random() < .52:
                d.line((p[2], (x+width*side*r(.64, .96), y-h*.88)), (141, 87, 32, 255), 4)
    for j in range(100):
        a, b = axis(j*.01), axis((j+1)*.01)
        d.line((a, b), (189, 190, 88, 255), 19-j//6)
        d.line((a, b), (155, 167, 64, 255), 5)
    return np.asarray(img)


def rice(i):
    img = Image.new('RGBA', (N, N))
    d = ImageDraw.Draw(img)
    for j in range(240):
        x = r(96, 416)
        h = r(197, 454)
        w = (x-256)*.46+r(-66, 66)
        col = scale([(93, 134, 30), (120, 146, 39), (170, 159, 48), (120, 125, 27), (79, 125, 33)][i], r(.45, 1.24))
        path = [(x+w*t*t, 515-h*(t+.153*sin(pi*t))) for t in np.linspace(0, 1, 10)]
        d.line(path[:7], col, 7)
        d.line(path[6:], col, 4)
        if i in (2, 3) and j%8 == 0:
            for u in range(0, 65, 4):
                a, b = path[-1]
                a += u*.39 + r(-5, 5)
                b += u-18
                d.ellipse((a, b, a+5, b+10), scale((201, 162, 69), r(.72, 1.21)))
    return np.asarray(img)


def detail(blob):
    src = cv.imdecode(np.frombuffer(b64decode(blob), np.uint8), cv.IMREAD_UNCHANGED)
    light = cv.cvtColor(src, cv.COLOR_BGRA2GRAY).astype('f')/255.
    h = cv.GaussianBlur(light, (5, 5), .74)
    dx, dy = cv.Sobel(h, -1, 1, 0), cv.Sobel(h, -1, 0, 1)
    leaf = np.dstack((128-dx*57, 128+dy*57, 216-light*81))
    return encode(cv.resize(leaf, (512, 512), interpolation=cv.INTER_AREA), 88)


if __name__ == '__main__':
    tiles = [palm(i) for i in range(6)] + [banana(i) for i in range(5)] + [rice(i) for i in range(5)]
    data = {'frond': atlas(encode, tiles, 2048)}
    recorded = json.loads((ASSETS/'cutouts.js').read_text().split(' = ', 1)[1])
    for key in ('frond', 'bough', 'copse', 'herb'):
        src = data if key == 'frond' else recorded
        data[key+'Relief'] = detail(src[key][0])
    write_archive('tropics', data)
