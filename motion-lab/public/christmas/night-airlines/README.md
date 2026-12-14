# Figma Airlines · side-view night village props

The approved village materials and Blender geometry are rendered through a fixed level orthographic camera (looking along +Y with Z up). This renders every house, spruce, elf, lamp and vehicle in side elevation; it does not reuse any isometric map artwork. The screen-space layer preserves depth via parallax, not perspective.

- profile/depot, terminal, chalet, service: four distinct approved chalet/workshop models.
- profile/spruce, christmas-tree, lantern: the approved spruce, decorated evergreen and path lights.
- profile/designer, developer: original approved elf/adult resident geometry.
- profile/train-profile.webp: three transparent 128 × 128 cells stacked in locomotive/green wagon/red wagon order. Orthographic frame width 3.75 m, centre at 0.45 m above the track object origin. The running wheels contact the rails at Z=.118 m. Each unit follows the tangent of the same side-view rail in the game and hangar previews.

Re-bake the scene from the approved village .blend with scripts/bake-airlines-night.py and scripts/bake-airlines-side-train.py, Blender Cycles and Open Image Denoise. The aircraft shader keeps depth and bevel lighting, but no depth-based size or off-axis steering: the design tile rotates only in the screen plane. Physics, collision sizes and progression remain separate.
