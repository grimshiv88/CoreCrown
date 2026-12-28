"""The shape and pictures of the King of Dragons' blank muzzle (called by blank_face.mjs)."""
import sys
import numpy as np
from PIL import Image, ImageFilter
from scipy.interpolate import PchipInterpolator
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
from scipy.spatial import cKDTree
D, SIZE = sys.argv[1], int(sys.argv[2])
rd = lambda n, t, c: np.fromfile(f'{D}/{n}', t).reshape(-1, c)

# ---- what goes: the front of the head, the eyes and every tooth (in the model's own units) ----
P, N, T, I = rd('king_body.POSITION', 'f4', 3), rd('king_body.NORMAL', 'f4', 3), rd('king_body.TEXCOORD_0', 'f4', 2), rd('king_body.IDX', 'u4', 3)
front = (P[:, 2] > 0.232) & (P[:, 1] > 0.374)
I[~front[I].all(1)].tofile(f'{D}/king_body.KEEP')
G, J = rd('king_gear.POSITION', 'f4', 3), rd('king_gear.IDX', 'u4', 3)
_, weld = np.unique(G.round(5), axis=0, return_inverse=True); weld = weld.ravel(); F = weld[J]
part = connected_components(coo_matrix((np.ones(F.size), (F.ravel(), np.roll(F, 1, 1).ravel())), shape=(weld.max() + 1,) * 2), False)[1][weld]
drop = np.zeros(part.max() + 1, bool)
for c in np.unique(part):
    q = G[part == c]; lo, hi = q.min(0), q.max(0)
    if np.abs(q[:, 0]).max() > 0.06 or lo[2] < 0.235: continue
    tooth = lo[1] > 0.365 and hi[1] < 0.41
    eye = lo[1] > 0.44 and hi[1] < 0.462 and lo[2] > 0.26 and hi[2] < 0.29
    drop[c] = tooth or eye
J[~drop[part][J[:, 0]]].tofile(f'{D}/king_gear.KEEP')
print('parts taken off:', drop.sum())

# ---- the muzzle: rounded rings from inside the cheeks to a round tip (z, half width, bottom, top) ----
R = np.array([
    (0.185, 0.050, 0.388, 0.466), (0.210, 0.0585, 0.378, 0.475), (0.235, 0.0580, 0.3745, 0.477), (0.260, 0.0540, 0.3750, 0.473),
    (0.290, 0.0475, 0.3770, 0.463), (0.320, 0.0405, 0.3790, 0.453), (0.350, 0.0345, 0.3815, 0.443), (0.375, 0.0295, 0.3850, 0.433),
    (0.392, 0.0225, 0.3910, 0.424), (0.402, 0.0125, 0.3990, 0.415), (0.405, 0.0005, 0.4070, 0.408)])
rows, ring = 44, 56
k = 1 - (1 - np.linspace(0, 1, rows)) ** 1.35 # (rings closer together toward the tip)
rowAt = PchipInterpolator(np.arange(len(R)), R)
ang = np.linspace(0, 2 * np.pi, ring + 1) - np.pi / 2 # (the seam runs along the underside)
def at(row, a):
    z, w, lo, hi = np.moveaxis(rowAt(row), -1, 0)
    c, s = np.cos(a), np.sin(a)
    rnd = (np.abs(c) ** 2.35 + np.abs(s) ** 2.35) ** (-1 / 2.35)
    return np.stack([c * rnd * w, (lo + hi) / 2 + s * rnd * (hi - lo) / 2, z], -1)
gr, ga = np.meshgrid(k * (len(R) - 1), ang, indexing='ij')
V = at(gr, ga)
du = np.gradient(V, axis=0); dv = np.empty_like(V); dv[:, 1:-1] = V[:, 2:] - V[:, :-2]; dv[:, 0] = dv[:, -1] = V[:, 1] - V[:, -2]
nn = np.cross(dv, du); nn /= np.maximum(np.linalg.norm(nn, axis=-1, keepdims=True), 1e-9); nn[-1] = [0, 0, 1]
if nn[20, ring // 2, 1] < 0: nn[:-1] *= -1
uv = np.stack(np.meshgrid(np.linspace(0, 1, rows), np.linspace(0, 1, ring + 1), indexing='ij')[::-1], -1)
tri = []
for i in range(rows - 1):
    for j in range(ring):
        a, b = i * (ring + 1) + j, (i + 1) * (ring + 1) + j
        tri += [[a, a + 1, b], [a + 1, b + 1, b]]
tri = np.array(tri, 'u4'); vv = V.reshape(-1, 3); q = vv[tri]
if (np.cross(q[:, 1] - q[:, 0], q[:, 2] - q[:, 0]) * nn.reshape(-1, 3)[tri[:, 0]]).sum() < 0: tri = tri[:, ::-1]
for n, a, t in (('POSITION', vv, 'f4'), ('NORMAL', nn, 'f4'), ('TEXCOORD_0', uv, 'f4'), ('IDX', tri, 'u4')): np.ascontiguousarray(a).astype(t).tofile(f'{D}/new.{n}')

# ---- its pictures: each point takes the colour of the scales nearest it on the old head ----
rng = np.random.default_rng(7); A = P[I]
area = np.linalg.norm(np.cross(A[:, 1] - A[:, 0], A[:, 2] - A[:, 0]), axis=1)
c, fn = A.mean(1), N[I].mean(1)
ok = (c[:, 2] > 0.13) & (c[:, 1] > 0.392) & (c[:, 1] < 0.48) & (fn[:, 1] > -0.35)
ok &= np.linalg.norm(np.abs(c) * [1, 1, 1] - [0.037, 0.452, 0.275], axis=1) > 0.024           # not the eye sockets
ok &= ~((np.abs(c[:, 0]) < 0.014) & (c[:, 1] > 0.443) & (c[:, 2] > 0.29))                    # nor the horn on the nose
ok &= ~((c[:, 1] > 0.458) & (c[:, 2] > 0.235))                                              # nor the brow ridges
ok &= c[:, 2] < 0.355                                                                       # nor the pale tip of the nose
ok &= (np.abs(c[:, 0]) > 0.012 + 0.03 * (c[:, 2] < 0.36)) | (c[:, 1] > 0.415)                # nor inside the mouth
pick = rng.choice(np.where(ok)[0], 400000, p=area[ok] / area[ok].sum()); b = rng.dirichlet([1, 1, 1], len(pick))
pts, puv = (A[pick] * b[..., None]).sum(1), (T[I][pick] * b[..., None]).sum(1)
S2 = SIZE * 2
tr, ta = np.meshgrid((1 - (1 - (np.arange(S2) + .5) / S2) ** 1.35) * (len(R) - 1), (np.arange(S2) + .5) / S2 * 2 * np.pi - np.pi / 2, indexing='ij')
fade = np.clip((rowAt(tr)[..., 0] - 0.355) / 0.03, 0, 1)[..., None] # (the round tip is plain: scales squeezed together there drew a mouth)
turn = np.interp(0.335, R[:, 0], np.arange(len(R)))
tr = np.where(tr > turn, 2 * turn - tr, tr) # (past the last good scales the pattern runs back again, so none is stretched)
want = at(tr, ta).reshape(-1, 3); mid = rowAt(tr)[..., 2:].mean(-1).ravel()
want[:, 1] = mid + np.abs(want[:, 1] - mid) # (the underside is coloured like the side above it)
idx = cKDTree(pts).query(want, workers=-1)[1]
def sample(file):
    im = np.asarray(Image.open(f'{D}/{file}').convert('RGB')); h, w = im.shape[:2]
    x, y = (puv[idx, 0] * w).astype(int) % w, (puv[idx, 1] * h).astype(int) % h
    got = im[y, x].reshape(S2, S2, 3); got = (got * (1 - fade) + got.mean((0, 1)) * fade).astype('u1')
    return Image.fromarray(got).filter(ImageFilter.MedianFilter(3)).resize((SIZE, SIZE), Image.LANCZOS)
col = sample('color.png'); col.save(f'{D}/new_color.png'); sample('orm.png').save(f'{D}/new_orm.png')
h = np.asarray(col.convert('L').filter(ImageFilter.GaussianBlur(SIZE / 512))).astype('f4') / 255
gy, gx = np.gradient(h); s = 10 * SIZE / 512
nm = np.stack([-gx * s, gy * s, np.ones_like(h)], -1); nm /= np.linalg.norm(nm, axis=-1, keepdims=True)
Image.fromarray(((nm * .5 + .5) * 255).round().astype('u1')).save(f'{D}/new_normal.png')
