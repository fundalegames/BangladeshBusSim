# Environment assets

The bundled Three.js r94 library carries the MIT notice in `three.js`. Ubuntu fonts are covered by `Ubuntu-LICENCE`.

## Astra materials

Rebuild with Python, Pillow, NumPy, OpenCV and curl using `python3 tools/bake.py`. Exact inputs and SHA-256 digests are in [the manifest](../tools/inputs.json). The processed archives load offline. [ambientCG CC0](https://docs.ambientcg.com/license/) materials are [Grass004](https://ambientcg.com/view?id=Grass004) and [Asphalt026C](https://ambientcg.com/view?id=Asphalt026C). The following assets use the [Poly Haven CC0 licence](https://polyhaven.com/license).

- [farm_field](https://polyhaven.com/a/farm_field) by Dimitrios Savva, Jarod Guest
- [farm_field_puresky](https://polyhaven.com/a/farm_field_puresky) by Dimitrios Savva, Jarod Guest
- [kloofendal_48d_partly_cloudy](https://polyhaven.com/a/kloofendal_48d_partly_cloudy) by Greg Zaal
- [kloofendal_48d_partly_cloudy_puresky](https://polyhaven.com/a/kloofendal_48d_partly_cloudy_puresky) by Greg Zaal, Jarod Guest
- [wasteland_clouds](https://polyhaven.com/a/wasteland_clouds) by Sergej Majboroda
- [wasteland_clouds_puresky](https://polyhaven.com/a/wasteland_clouds_puresky) by Jarod Guest, Sergej Majboroda
- [aerial_asphalt_01](https://polyhaven.com/a/aerial_asphalt_01) by Rob Tuytel
- [aerial_grass_rock](https://polyhaven.com/a/aerial_grass_rock) by Rob Tuytel
- [asphalt_04](https://polyhaven.com/a/asphalt_04) by Jenelle van Heerden, Sergej Majboroda
- [castle_wall_slates](https://polyhaven.com/a/castle_wall_slates) by Rob Tuytel
- [gravel](https://polyhaven.com/a/gravel) by Dimitrios Savva
- [gravel_floor](https://polyhaven.com/a/gravel_floor) by Jenelle van Heerden, Matterfield
- [gravel_floor_04](https://polyhaven.com/a/gravel_floor_04) by Charlotte Baglioni
- [jolcham_oak_bark_01](https://polyhaven.com/a/jolcham_oak_bark_01) by Charlotte Baglioni
- [painted_plaster_wall](https://polyhaven.com/a/painted_plaster_wall) by Amal Kumar
- [red_bricks_04](https://polyhaven.com/a/red_bricks_04) by Rob Tuytel
- [roof_slates_03](https://polyhaven.com/a/roof_slates_03) by Rob Tuytel
- [rough_wood](https://polyhaven.com/a/rough_wood) by Rob Tuytel
- [fir_tree_01](https://polyhaven.com/a/fir_tree_01) by Rob Tuytel, Rico Cilliers
- [grass_medium_01](https://polyhaven.com/a/grass_medium_01) by Rob Tuytel, Rico Cilliers
- [nettle_plant](https://polyhaven.com/a/nettle_plant) by Rob Tuytel, Rico Cilliers
- [shrub_01](https://polyhaven.com/a/shrub_01) by Rico Cilliers
- [shrub_04](https://polyhaven.com/a/shrub_04) by Rico Cilliers

## Original game artwork

The Rongdhara coach, fictional registrations and painted graphics, street signs, shops and plants are generated locally. The three additional WebP archives can be rebuilt separately from the CC0 materials.

- `python3 tools/paint.py` produces the livery, plates and instrument artwork in `signwriting.js`.
- `python3 tools/street.py` produces route and shop graphics in `street.js`.
- `python3 tools/tropics.py` produces the frond and crop maps in `tropics.js`.

The lettering scripts use Pillow with RAQM and the bundled Ubuntu faces. Set `BN_FONT` to a local Noto Sans Bengali Bold font if Pillow cannot locate it. This face is licensed under the SIL Open Font License 1.1. Only rasterised lettering is embedded. The browser needs no installed Bangla fonts. The archive writer and WebP encoder live in `tools/bake.py`.

The environment archives and generator code were adapted from the supplied DaleHaul project. No external models, real operator logos or recordings were added.
