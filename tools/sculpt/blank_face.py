"""Give a sculpted body (public/models/*.bin) a blank face: no eye sockets, brows, nose or mouth.
  dwarf:  the bare skin of the face is let go and re-stretched between the hair, the beard and the
          forehead (a biharmonic patch), so the nose, brows and sockets are gone, then rounded off
          into one oval curve with no ridges
  dragon: the open muzzle in front of the cheeks is cut away and a smooth closed one put over it
Run once on a sculpt as build.py wrote it:  python tools/sculpt/blank_face.py dwarf in.bin out.bin
Needs numpy and scipy."""
import sys
import numpy as np
from scipy.sparse import coo_matrix, diags
from scipy.sparse.linalg import spsolve

def load(path):
    b = open(path, 'rb').read()
    nv, nf = np.frombuffer(b, '<u4', 2, 4); o = 12
    q = np.frombuffer(b, '<i2', nv * 3, o).reshape(-1, 3) / 30000; o += nv * 6 + nv * 3
    tag = np.frombuffer(b, 'u1', nv, o).copy(); o += nv
    f = np.frombuffer(b, '<u2' if nv < 65536 else '<u4', nf * 3, o).reshape(-1, 3).astype(int)
    return q.copy(), tag, f

def save(path, p, tag, f):
    # fresh smooth normals, each face counted by its size
    n = np.zeros_like(p); fn = np.cross(p[f[:, 1]] - p[f[:, 0]], p[f[:, 2]] - p[f[:, 0]])
    for k in range(3): np.add.at(n, f[:, k], fn)
    n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)
    with open(path, 'wb') as o:
        o.write(b'ARM1' + np.array([len(p), len(f)], '<u4').tobytes())
        o.write(np.round(p * 30000).astype('<i2').tobytes() + np.round(n * 127).astype('i1').tobytes())
        o.write(tag.astype('u1').tobytes() + f.astype('<u2' if len(p) < 65536 else '<u4').tobytes())

def dwarf(p, tag, f):
    nv, region = len(p), tag & 15
    SKIN, HAIR = 0, 1
    x, y, z = np.abs(p[:, 0]), p[:, 1], p[:, 2]
    # the skin, and the specks inside the eye sockets that were marked as hair
    bare = ((region == SKIN) & (y > 0.79)) | ((region == HAIR) & (y > 0.8) & (y < 0.9) & (x < 0.11) & (z > 0.06))
    # the tip of the nose hangs over the middle of the moustache, so that is smoothed with it (and stays hair)
    face = bare | ((region == HAIR) & (y > 0.765) & (y < 0.9) & (x < 0.05) & (z > 0.12))
    e = np.vstack([f[:, [0, 1]], f[:, [1, 2]], f[:, [2, 0]]]); e = np.vstack([e, e[:, ::-1]])
    A = (coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), shape=(nv, nv)).tocsr() > 0).astype(float)
    L = diags(np.asarray(A.sum(1)).ravel()) - A
    L = diags(1 / np.asarray(A.sum(1)).ravel()) @ L
    Q = (L.T @ L).tocsr()
    a, b = np.where(face)[0], np.where(~face)[0]
    p[a] = spsolve(Q[a][:, a].tocsc(), -(Q[a][:, b] @ p[b]))
    # round it off: at each height the skin moves onto an oval, fully once it is a few points in from the edge
    deep, seen = np.zeros(nv), ~face
    for ring in range(1, 6):
        seen = seen | (A @ seen > 0)
        deep += ~seen
    into = np.clip(deep / 3, 0, 1); into = into * into * (3 - 2 * into)
    wide, long = (np.interp(p[:, 1], OVAL[:, 0], OVAL[:, k]) for k in (1, 2))
    th = np.arctan2(p[:, 0], p[:, 2]); now = np.hypot(p[:, 0], p[:, 2])
    k = 1 + into * (1 / np.hypot(np.sin(th) / wide, np.cos(th) / long) / np.maximum(now, 1e-6) - 1)
    p[a, 0] *= k[a]; p[a, 2] *= k[a]
    mean = diags(1 / np.asarray(A.sum(1)).ravel()) @ A
    for _ in range(40): p[a] += 0.5 * ((mean @ p)[a] - p[a])
    tag[bare] = (tag[bare] & 0xF0) | SKIN
    return p, tag, f

# (as shares of the body's height: height, half width, how far the front comes forward)
OVAL = np.array([(0.79, 0.150, 0.178), (0.82, 0.136, 0.163), (0.84, 0.128, 0.156), (0.86, 0.123, 0.151), (0.88, 0.120, 0.147),
                 (0.90, 0.117, 0.142), (0.92, 0.113, 0.136), (0.94, 0.107, 0.127), (0.97, 0.090, 0.108)])

def dragon(p, tag, f):
    # the head looks a little to one side: `ax` runs from between the cheeks to the tip of the muzzle
    at, ax = np.array([0.005, 0.83, 0.07]), np.array([-0.057, 0, 0.12]); ax /= np.linalg.norm(ax)
    up = np.array([0, 1.0, 0]); side = np.cross(up, ax)
    u, v = (p - at) @ ax, (p - at) @ up
    HORN = 1
    gone = ((tag & 15) != HORN) & ((tag >> 4) == 1) & (u > 0.035) & (v > -0.085) & (v < 0.06)
    f = f[~gone[f].any(1)]
    # the muzzle: rings from inside the cheeks to a round tip. (along, half width, bottom, top, middle across)
    prof = np.array(MUZZLE)
    k = np.linspace(0, 1, 40); along = np.interp(k, np.linspace(0, 1, len(prof)), np.arange(len(prof)))
    from scipy.interpolate import PchipInterpolator
    P = PchipInterpolator(np.arange(len(prof)), prof)(along)
    ring, tip = 48, P[-1, 0]
    ang = np.arange(ring) / ring * 2 * np.pi
    pts = []
    for x, w, lo, hi, mid in P:
        c = (lo + hi) / 2
        pts.append(at + x * ax + (mid + np.cos(ang) * w)[:, None] * side + (c + np.sin(ang) * (hi - lo) / 2)[:, None] * up)
    new = np.vstack(pts + [(at + (tip + 0.0005) * ax + P[-1, 4] * side + (P[-1, 2] + P[-1, 3]) / 2 * up)[None]])
    n0, tri = len(p), []
    for i in range(len(P) - 1):
        for j in range(ring):
            a, b = i * ring + j, i * ring + (j + 1) % ring
            tri += [[a, b, a + ring], [b, b + ring, a + ring]]
    last = (len(P) - 1) * ring
    tri += [[last + j, last + (j + 1) % ring, len(new) - 1] for j in range(ring)]
    tri = np.array(tri)
    c = new[tri].mean(1); nn = np.cross(new[tri[:, 1]] - new[tri[:, 0]], new[tri[:, 2]] - new[tri[:, 0]])
    if (nn * (c - (at + 0.06 * ax))).sum() < 0: tri = tri[:, ::-1]
    p, tag, f = np.vstack([p, new]), np.concatenate([tag, np.full(len(new), 0x10, 'u1')]), np.vstack([f, tri + n0])
    used = np.zeros(len(p), bool); used[f] = True
    to = np.cumsum(used) - 1
    return p[used], tag[used], to[f]

# (as shares of the body's height)
MUZZLE = [
    (0.000, 0.046, -0.040, 0.028, 0.006), (0.020, 0.052, -0.046, 0.034, 0.007), (0.040, 0.051, -0.048, 0.041, 0.004),
    (0.060, 0.045, -0.050, 0.043, 0.000), (0.080, 0.036, -0.051, 0.038, -0.004), (0.100, 0.029, -0.050, 0.025, -0.007),
    (0.118, 0.023, -0.047, 0.009, -0.009), (0.130, 0.016, -0.040, -0.004, -0.010), (0.136, 0.009, -0.033, -0.012, -0.010), (0.138, 0.001, -0.023, -0.021, -0.010),
]

if __name__ == '__main__':
    kind, src, dst = sys.argv[1:4]
    p, tag, f = {'dwarf': dwarf, 'dragon': dragon}[kind](*load(src))
    save(dst, p, tag, f)
    print(kind, len(p), 'points', len(f), 'faces')
