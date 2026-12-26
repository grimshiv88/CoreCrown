"""Draw a 2x2 atlas of leaves (white, alpha shaped) for the Nature element: 256x256 LA."""
import math
from PIL import Image, ImageDraw, ImageFilter

S = 128
atlas = Image.new('LA', (S * 2, S * 2), (0, 0))
for i, (bend, width) in enumerate([(0.15, 0.36), (-0.1, 0.30), (0.25, 0.40), (0.0, 0.26)]):
    big = Image.new('L', (S * 4, S * 4), 0)
    d = ImageDraw.Draw(big)
    pts_l, pts_r = [], []
    for k in range(41):
        t = k / 40
        y = (0.08 + 0.84 * t) * S * 4
        w = math.sin(math.pi * t) ** 0.8 * width * S * 4 * (1 - 0.25 * t)
        cx = S * 2 + math.sin(t * math.pi) * bend * S * 4
        pts_l.append((cx - w / 2, y)); pts_r.append((cx + w / 2, y))
    d.polygon(pts_l + pts_r[::-1], fill=210)
    # mid vein and a few side veins, a little brighter
    for k in range(40):
        t0, t1 = k / 40, (k + 1) / 40
        x0 = S * 2 + math.sin(t0 * math.pi) * bend * S * 4; x1 = S * 2 + math.sin(t1 * math.pi) * bend * S * 4
        d.line([(x0, (0.08 + 0.84 * t0) * S * 4), (x1, (0.08 + 0.84 * t1) * S * 4)], fill=255, width=6)
    alpha = big.filter(ImageFilter.GaussianBlur(3)).resize((S, S), Image.LANCZOS)
    lum = Image.new('L', (S, S), 255)
    tile = Image.merge('LA', (lum, alpha))
    atlas.paste(tile, ((i % 2) * S, (i // 2) * S))
atlas.save('/tmp/fxgen/out/tex/Leaf.png')
print('ok')
