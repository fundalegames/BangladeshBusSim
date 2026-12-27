#!/usr/bin/env python3
"""Offline texture compiler. Only the base64 WebP archives are loaded by the game."""
import argparse
import hashlib
import json
import subprocess
from base64 import b64encode
from pathlib import Path
from zipfile import ZipFile

import cv2 as cv
import numpy as np

ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT / 'assets'
CACHE = Path.home()/'.cache'/'bbs-source'
MANIFEST = Path(__file__).with_name('inputs.json')
INPUTS = json.loads(MANIFEST.read_text()) if MANIFEST.is_file() else {}
cv.setNumThreads(3)


def fetch(url, name=None):
    """Use the publisher's public asset URL, never their render/thumbnail."""
    file = CACHE / (name or url.split('/')[-1])
    if not file.is_file():
        tmp = file.with_suffix(file.suffix + '.part')
        subprocess.run(['curl', '--fail', '--location', '--silent', '--show-error',
                        '--retry', '3', '--max-time', '180', url, '-o', tmp], check=True)
        tmp.replace(file)
    sha = hashlib.sha256(file.read_bytes()).hexdigest()
    record = dict(url=url, sha256=sha)
    if file.name in INPUTS and record != INPUTS[file.name]:
        raise ValueError(f'Unexpected source for {file.name}. Review before updating inputs.json.')
    INPUTS[file.name] = record
    return file


def poly(asset, channel='diff', size='1k', category='Textures'):
    name = f'{asset}_{channel}_{size}.jpg'
    url = f'https://dl.polyhaven.org/file/ph-assets/{category}/jpg/{size}/{asset}/{name}'
    return cv.imread(str(fetch(url)), cv.IMREAD_COLOR)[:, :, ::-1].copy()


def ambient(asset, channel='Color'):
    key = asset + '_1K-JPG'
    name = key + '.zip'
    with ZipFile(fetch('https://ambientcg.com/get?file=' + name, name)) as source:
        raw = source.read(f'{key}_{channel}.jpg')
        return cv.imdecode(np.frombuffer(raw, np.uint8), cv.IMREAD_COLOR)[:, :, ::-1].copy()


def encode(pixels, quality=93):
    """Input is RGB(A) in file order, incoming float data is on a 0..255 scale."""
    img = np.clip(pixels, 0, 255).astype(np.uint8)
    img = cv.cvtColor(img, cv.COLOR_RGBA2BGRA if img.shape[2] == 4 else cv.COLOR_RGB2BGR)
    ok, blob = cv.imencode('.webp', img, [cv.IMWRITE_WEBP_QUALITY, quality])
    assert ok
    return b64encode(blob).decode('ascii')


def write_archive(name, data):
    target = ASSETS / (name + '.js')
    payload = json.dumps(data, separators=(',', ':'))
    target.write_text('// Compiled with tools/bake.py. Credits in SOURCES.md.\n'
                      'const ' + name + ' = ' + payload + '\n')
    print(target.name, len(payload) // 1024, 'KiB')


def scalar(rgb):
    return cv.cvtColor(rgb.astype(np.float32), cv.COLOR_RGB2GRAY)


def resize(a, size):
    return cv.resize(a, (size, size), interpolation=cv.INTER_AREA)


def noise(n, sizes, seed):
    """Periodic multi-scale field with one unit standard deviation."""
    rng = np.random.default_rng(seed)
    field = np.zeros((n, n), np.float32)
    x, y = np.meshgrid(np.arange(n, dtype=np.float32)/n, np.arange(n, dtype=np.float32)/n)
    for size, weight in sizes:
        base = rng.normal(size=(size, size)).astype(np.float32)
        field += weight * cv.remap(base, x*size, y*size, cv.INTER_CUBIC, borderMode=cv.BORDER_WRAP)
    return (field-field.mean())/field.std()


def materials():
    result = {}
    # Independent channels, all linear data. Use one fetch for each level of road detail.
    def pack(name, *channels, quality=92):
        result[name] = encode(np.stack(channels, axis=2), quality)

    base = scalar(poly('asphalt_04'))
    chips = scalar(ambient('Asphalt026C'))
    cavity = ambient('Asphalt026C', 'AmbientOcclusion')[:, :, 0].astype(np.float32)
    fine = chips - cv.GaussianBlur(chips, (0, 0), 1.8)
    gravel = scalar(poly('gravel_floor_04'))
    height = ambient('Asphalt026C', 'Displacement')[:, :, 0].astype(np.float32)
    pack('aggregate', 128 + (base-130)*2.6 + fine*2,
         128+(height-160)*1.45+(cavity-224)*.7, 128+(gravel-123)*3, quality=93)
    a = poly('asphalt_04', 'nor_gl').astype(np.float32)-127.5
    b = ambient('Asphalt026C', 'NormalGL').astype(np.float32)-127.5
    r = ambient('Asphalt026C', 'Roughness')[:, :, 0]
    arm = poly('asphalt_04', 'arm')
    pack('bitumen', 128+a[:, :, 0]*2+b[:, :, 0], 128+a[:, :, 1]*2+b[:, :, 1],
         .6*arm[:, :, 1]+.4*r, quality=90)
    pack('patches', 127+(scalar(poly('aerial_asphalt_01'))-100)*2.32,
         128+47*noise(1024, [(7, 1), (24, .7), (50, .45), (125, .33), (300, .18)], 987),
         128+44*noise(1024, [(3, 1), (9, .69), (21, .45), (64, .33), (188, .23)], 157),
         quality=89)
    # Meadow detail. Keep the directional information of the normal, not
    # the very low smoothness of the source lawn, on the longer pasture.
    turf = ambient('Grass004').astype(np.float32)
    normal = ambient('Grass004', 'NormalGL')
    result['turf'] = encode(resize(turf, 512), 89)
    pack('sward', resize(normal[:, :, 0], 512), resize(normal[:, :, 1], 512),
         resize(ambient('Grass004', 'AmbientOcclusion')[:, :, 0], 512), quality=88)
    s = scalar(poly('aerial_grass_rock'))
    pack('moor', 128+(s-s.mean())*1.52,
         128+43*noise(1024, [(6, 1), (15, .85), (47, .57), (120, .4), (407, .28)], 71),
         128+51*noise(1024, [(3, 1), (13, .67), (38, .34), (82, .19)], 17), quality=89)
    for key, asset in [('masonry', 'red_bricks_04'), ('slate', 'roof_slates_03'),
                       ('oak', 'jolcham_oak_bark_01'), ('ballast', 'gravel_floor_04'),
                       ('fieldstone', 'castle_wall_slates'), ('sawn', 'rough_wood'),
                       ('render', 'painted_plaster_wall')]:
        albedo = poly(asset)
        result[key] = encode(resize(albedo, 512), 90)
        norm = resize(poly(asset, 'nor_gl'), 512).astype(np.float32)
        # Centre older maps with an authoring bias at neutral XY.
        norm[:, :, :2] += 127.5-norm[:, :, :2].mean((0, 1))
        result[key+'Normal'] = encode(norm, 90)
        orm = resize(poly(asset, 'arm'), 256)
        orm[:, :, 2] = 0
        result[key+'Data'] = encode(orm, 94)
    write_archive('landMaps', result)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--cache', type=Path, default=CACHE)
    parser.add_argument('targets', nargs='*')
    options = parser.parse_args()
    CACHE = options.cache
    CACHE.mkdir(exist_ok=True, parents=True)
    import foliage
    steps = {'materials': materials,
             'foliage': lambda: foliage.bake(poly, encode, write_archive)}
    for step in options.targets or steps:
        steps[step]()
    MANIFEST.write_text(json.dumps(INPUTS, sort_keys=True, indent=2)+'\n')
