# Figma Airlines · night village props

Transparent, Open Image Denoise–filtered orthographic Cycles renders cut from the same **PAIT-Lab-Nochnaya-Derevnya-Santy.blend** approved for the Christmas city. The original handcrafted silhouettes, wooden architecture, winter foliage, character scale, window materials and amber lighting are preserved. A game-view camera and local two-temperature lighting rig replace the village's overhead camera for each reusable prop.

- `depot`, `terminal`, `chalet`, `service`: four distinct approved chalet/workshop models.
- `spruce`, `christmas-tree`, `lantern`: the approved spruce, decorated evergreen and path lights.
- `designer`, `developer`: original approved elf/adult resident geometry.
- Railway cars reuse the existing approved `../night/train-night.webp` atlas. The game places each wagon individually along the changing rail tangent instead of reusing a complete map image.

The game composes these layer-by-layer with actual runway and game-space positions. No village map image is used in Airlines. Re-bake via `scripts/bake-airlines-night.py`; trim alpha, downsample to at most 300×275px, then convert to WebP quality 91 with preserved alpha. The miniature aircraft is live WebGL geometry, independent of the still cutouts. Flight physics and progress are untouched.
