# Trims transparent margins from each rendered icon and re-centres it on a square canvas with even padding.
import glob, sys
from PIL import Image
for f in sorted(glob.glob(sys.argv[1] + '/*.png')):
    im = Image.open(f).convert('RGBA')
    bbox = im.getchannel('A').point(lambda a: 255 if a > 8 else 0).getbbox()
    crop = im.crop(bbox)
    S = im.width
    inner = int(S * 0.86)
    scale = inner / max(crop.size)
    crop = crop.resize((max(1, round(crop.width * scale)), max(1, round(crop.height * scale))), Image.LANCZOS)
    out = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    out.alpha_composite(crop, ((S - crop.width) // 2, (S - crop.height) // 2))
    out.save(f, optimize=True)
