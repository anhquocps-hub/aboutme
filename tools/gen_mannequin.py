#!/usr/bin/env python3
"""Procedural gender-neutral mannequin -> rigged GLB (no Blender needed).
Units: metres. Y up, character faces +Z, character-left = +X. Height 1.75.
Six separable pieces (Head, Torso, Arm_L, Arm_R, Leg_L, Leg_R) share ONE skeleton/skin/material.
"""
import json, struct, math, sys
import numpy as np
from scipy.interpolate import PchipInterpolator

OUT = sys.argv[1] if len(sys.argv) > 1 else 'out/mannequin_avatar.glb'
rad = math.radians

def nrm(v):
    v = np.asarray(v, float)
    return v / np.linalg.norm(v, axis=-1, keepdims=True)

def pchip(xs, ys):
    return PchipInterpolator(xs, ys, extrapolate=True)

def smooth01(t):
    t = np.clip(t, 0, 1)
    return t * t * (3 - 2 * t)

# ------------------------------------------------------------------ skeleton
BONES = []          # dict(name, parent, head, tail, zref)
BIDX = {}
def bone(name, parent, head, tail, zref=(0, 0, 1)):
    BIDX[name] = len(BONES)
    BONES.append(dict(name=name, parent=parent, head=np.array(head, float), tail=np.array(tail, float), zref=np.array(zref, float)))

# ------------------------------------------------------------------ geometry
class Island:
    def __init__(self, name):
        self.name = name
        self.pos = None; self.faces = None; self.uvr = None   # uvr: (u,v) pre-atlas
        self.nrm = None; self.wJ = None; self.wW = None

def blend_weights(s, joints, halfw, nbones):
    """chain blend. s: (R,), joints: list of joint s, halfw: list. returns (R, nbones) dense"""
    m = len(joints)
    t = [smooth01((s - (j - w)) / (2 * w)) for j, w in zip(joints, halfw)]
    W = np.zeros((len(s), nbones))
    for k in range(nbones):
        a = 1.0 if k == 0 else t[k - 1]
        b = 0.0 if k == nbones - 1 else t[k]
        W[:, k] = a - b
    return W

def loft(name, C, Nn, rn, rb, N, dense_w, bone_ids, cap0, cap1, ext0=0.0, ext1=0.0, dome=5, phase=math.pi, s_for_dome=None, deform=None):
    """C (R,3) centres, Nn (R,3) 'n' axes (already orthogonal to tangent), rn/rb radii, N segments.
    dense_w (R,nb) weights over bone_ids. cap: 'flat'|'dome'. returns Island"""
    C = np.asarray(C, float); Nn = np.asarray(Nn, float)
    R = len(C)
    T = np.zeros_like(C)
    T[1:-1] = C[2:] - C[:-2]; T[0] = C[1] - C[0]; T[-1] = C[-1] - C[-2]
    T = nrm(T)
    Nn = nrm(Nn - (Nn * T).sum(1, keepdims=True) * T)
    Bb = nrm(np.cross(T, Nn))
    rn = np.asarray(rn, float); rb = np.asarray(rb, float)
    dense_w = np.asarray(dense_w, float)
    rings = []   # (C, n, b, rn, rb, w)
    # start dome (prepend, going outwards)
    pre = []
    if cap0 == 'dome':
        for i in range(dome, 0, -1):
            ph = (math.pi / 2) * i / (dome + 1)
            pre.append((C[0] - T[0] * ext0 * math.sin(ph), Nn[0], Bb[0], rn[0] * math.cos(ph), rb[0] * math.cos(ph), dense_w[0]))
    for r in pre: rings.append(r)
    for i in range(R): rings.append((C[i], Nn[i], Bb[i], rn[i], rb[i], dense_w[i]))
    if cap1 == 'dome':
        for i in range(1, dome + 1):
            ph = (math.pi / 2) * i / (dome + 1)
            rings.append((C[-1] + T[-1] * ext1 * math.sin(ph), Nn[-1], Bb[-1], rn[-1] * math.cos(ph), rb[-1] * math.cos(ph), dense_w[-1]))
    RR = len(rings)
    th = phase + 2 * math.pi * np.arange(N) / N
    ct, st = np.cos(th), np.sin(th)
    P = np.zeros((RR, N, 3))
    for i, (c, n, b, a, bb, w) in enumerate(rings):
        P[i] = c + np.outer(ct, n) * a + np.outer(st, b) * bb
    Wd = np.array([r[5] for r in rings])      # (RR, nb)
    # poles
    pole0 = (C[0] - T[0] * ext0) if cap0 == 'dome' else C[0]
    pole1 = (C[-1] + T[-1] * ext1) if cap1 == 'dome' else C[-1]
    uniq = np.concatenate([P.reshape(-1, 3), pole0[None], pole1[None]])
    if deform is not None: uniq = deform(uniq)
    p0, p1 = RR * N, RR * N + 1
    faces = []
    for i in range(RR - 1):
        for k in range(N):
            k2 = (k + 1) % N
            a, b, c, d = i * N + k, i * N + k2, (i + 1) * N + k2, (i + 1) * N + k
            faces.append((a, b, c)); faces.append((a, c, d))
    for k in range(N):
        k2 = (k + 1) % N
        faces.append((p0, k2, k))                                   # start cap (-t)
        faces.append(((RR - 1) * N + k, (RR - 1) * N + k2, p1))     # end cap (+t)
    faces = np.array(faces)
    # orientation by signed volume
    v0, v1, v2 = uniq[faces[:, 0]], uniq[faces[:, 1]], uniq[faces[:, 2]]
    vol = np.einsum('ij,ij->i', v0, np.cross(v1, v2)).sum() / 6
    if vol < 0:
        faces = faces[:, [0, 2, 1]]
    # normals on welded set
    fn = np.cross(uniq[faces[:, 1]] - uniq[faces[:, 0]], uniq[faces[:, 2]] - uniq[faces[:, 0]])
    acc = np.zeros_like(uniq)
    for j in range(3): np.add.at(acc, faces[:, j], fn)
    un = nrm(acc + 1e-12)
    # arclength v
    cc = np.array([r[0] for r in rings])
    seg = np.linalg.norm(np.diff(cc, axis=0), axis=1)
    seg[0] = seg[0] if cap0 != 'dome' else seg[0]
    arc = np.concatenate([[0], np.cumsum(seg)])
    # include poles in arc
    arc_tot = arc[-1] + 1e-9
    # seam-duplicated vertex arrays
    # layout: for ring i, k=0..N (N+1 cols); then poles
    V = []; NN = []; UV = []; WJ = []; WW = []
    # top4 per ring
    nb = Wd.shape[1]
    J4 = np.zeros((RR, 4), np.uint8); W4 = np.zeros((RR, 4), np.float32)
    for i in range(RR):
        idx = np.argsort(-Wd[i])[:4]
        w = Wd[i][idx]; w = w / max(w.sum(), 1e-9)
        k_ = len(idx)
        J4[i, :k_] = [bone_ids[j] for j in idx]; W4[i, :k_] = w
    for i in range(RR):
        for k in range(N + 1):
            u_i = i * N + (k % N)
            V.append(uniq[u_i]); NN.append(un[u_i]); UV.append((k / N, arc[i] / arc_tot)); WJ.append(J4[i]); WW.append(W4[i])
    for pi_, vv, ri in ((p0, 0.0, 0), (p1, 1.0, RR - 1)):
        V.append(uniq[pi_]); NN.append(un[pi_]); UV.append((0.5, vv)); WJ.append(J4[ri]); WW.append(W4[ri])
    # remap faces to dup layout
    def remap(vi):
        if vi >= RR * N: return RR * (N + 1) + (vi - RR * N)
        return vi
    # need k wrap handling: faces use k2=(k+1)%N → map to column N when wrapping so uv is continuous
    F = []
    for i in range(RR - 1):
        for k in range(N):
            a = i * (N + 1) + k; b = i * (N + 1) + k + 1; c = (i + 1) * (N + 1) + k + 1; d = (i + 1) * (N + 1) + k
            F.append((a, b, c)); F.append((a, c, d))
    P0, P1 = RR * (N + 1), RR * (N + 1) + 1
    for k in range(N):
        F.append((P0, k + 1, k))
        F.append(((RR - 1) * (N + 1) + k, (RR - 1) * (N + 1) + k + 1, P1))
    F = np.array(F)
    if vol < 0: F = F[:, [0, 2, 1]]
    isl = Island(name)
    isl.pos = np.array(V, np.float32); isl.nrm = np.array(NN, np.float32); isl.uvr = np.array(UV, np.float32)
    isl.wJ = np.array(WJ, np.uint8); isl.wW = np.array(WW, np.float32); isl.faces = F.astype(np.uint32)
    isl.welded_faces = faces   # for manifold check
    isl.welded_pos = uniq
    return isl

def frame_N(T, zref=np.array([0, 0, 1.0])):
    n = zref - (T @ zref)[:, None] * T if T.ndim == 2 else None
    return nrm(n)

# ================================================================== BODY SPEC
H = 1.75
# ---- skeleton -------------------------------------------------------
HIP_X = 0.092
KNEE_X, ANK_X = 0.0976, 0.1047
legx = lambda y: 0.090 + 0.0147 * (0.86 - y) / 0.785
bone('Root', None, (0, 0, 0), (0, 0.93, 0))
bone('Hips', 'Root', (0, 0.93, 0), (0, 1.04, 0))
bone('Spine', 'Hips', (0, 1.04, 0), (0, 1.22, 0))
bone('Chest', 'Spine', (0, 1.22, 0), (0, 1.46, 0))
bone('Neck', 'Chest', (0, 1.46, 0), (0, 1.55, 0.004))
bone('Head', 'Neck', (0, 1.55, 0.004), (0, 1.75, 0.01))

# arm geometry key points
SH_X = 0.195; SH_Y = 1.350
L_UE, L_FA, L_PALM = 0.30, 0.26, 0.10
def arm_points(sx):
    S = np.array([sx * SH_X, SH_Y, 0.0])
    u = nrm([sx * math.sin(rad(4)), -math.cos(rad(4)), -0.03])
    E = S + u * L_UE
    f = nrm([sx * math.sin(rad(3)), -math.cos(rad(3)), 0.20])
    W = E + f * L_FA
    h = nrm([sx * math.sin(rad(2)), -math.cos(rad(2)), 0.16])
    K = W + h * L_PALM
    return S, E, W, K, u, f, h

FINGERS = {  # name: (lateral index, spread deg, segment lengths, curl deg per seg)
    'Index':  (0, 7.0, (0.040, 0.025, 0.021), (8, 14, 10)),
    'Middle': (1, 0.0, (0.044, 0.028, 0.022), (9, 16, 11)),
    'Ring':   (2, -7.0, (0.041, 0.026, 0.021), (10, 18, 12)),
    'Pinky':  (3, -16.0, (0.033, 0.020, 0.018), (12, 20, 14)),
}
LAT = [0.0295, 0.0098, -0.0098, -0.0295]

# hand frame data computed once per side and reused for bones + meshes
class Hand: pass
def hand_frame(sx):
    S, E, W, K, u, f, h = arm_points(sx)
    nP = nrm(-np.array([sx * math.cos(rad(2)), math.sin(rad(2)), 0.0]) * 0.9 + np.array([0, 0, 0.4]))
    t = h
    n = nP - (nP @ t) * t; n = nrm(n)
    b = nrm(np.cross(t, n))
    thumbside = 1.0 if b @ np.array([0, 0, 1.0]) > 0 else -1.0
    hd = Hand(); hd.S, hd.E, hd.W, hd.K, hd.u, hd.f, hd.h = S, E, W, K, u, f, h
    hd.n, hd.b, hd.t, hd.thumbside = n, b, t, thumbside
    return hd

def finger_path(hd, name):
    """returns list of points [start(inside palm), joint1, joint2, joint3, tip], per-seg directions"""
    if name == 'Thumb':
        base = hd.W + hd.t * 0.022 + hd.b * hd.thumbside * 0.022
        d = nrm(hd.t * math.cos(rad(38)) + hd.b * hd.thumbside * math.sin(rad(38)) + hd.n * 0.15)
        lens = (0.040, 0.032, 0.026); curl = (0, 8, 10)
        pts = [base]
        for L, cu in zip(lens, curl):
            d = nrm(d * math.cos(rad(cu)) + hd.n * math.sin(rad(cu)) - hd.b * hd.thumbside * 0.0)
            pts.append(pts[-1] + d * L)
        return pts, lens, 0.0
    li, spread, lens, curl = FINGERS[name]
    base = hd.K + hd.b * hd.thumbside * LAT[li] - hd.t * 0.010
    d = nrm(hd.t * math.cos(rad(spread)) + hd.b * hd.thumbside * math.sin(rad(spread)))
    pts = [base, base + hd.t * 0.010]       # inside palm to knuckle
    # knuckle point is pts[1]; first bone starts at knuckle
    pts = [base + hd.t * 0.010]
    dd = d
    for L, cu in zip(lens, curl):
        dd = nrm(dd * math.cos(rad(cu)) + hd.n * math.sin(rad(cu)))
        pts.append(pts[-1] + dd * L)
    return pts, lens, 0.010

# add arm / finger bones
SIDES = {'L': 1.0, 'R': -1.0}
HANDS = {k: hand_frame(v) for k, v in SIDES.items()}
for sd, sx in SIDES.items():
    hd = HANDS[sd]
    bone(f'Shoulder_{sd}', 'Chest', (sx * 0.035, 1.425, 0.0), hd.S)
    bone(f'UpperArm_{sd}', f'Shoulder_{sd}', hd.S, hd.E)
    bone(f'LowerArm_{sd}', f'UpperArm_{sd}', hd.E, hd.W)
    bone(f'Hand_{sd}', f'LowerArm_{sd}', hd.W, hd.K)
    for fn_ in ['Thumb', 'Index', 'Middle', 'Ring', 'Pinky']:
        pts, lens, _ = finger_path(hd, fn_)
        par = f'Hand_{sd}'
        for j in range(3):
            nm = f'{fn_}{j + 1}_{sd}'
            bone(nm, par, pts[j], pts[j + 1], zref=hd.n)
            par = nm
for sd, sx in SIDES.items():
    hx = sx * HIP_X
    bone(f'UpperLeg_{sd}', 'Hips', (hx, 0.90, 0), (sx * KNEE_X, 0.49, 0.004))
    bone(f'LowerLeg_{sd}', f'UpperLeg_{sd}', (sx * KNEE_X, 0.49, 0.004), (sx * ANK_X, 0.085, -0.002))
    bone(f'Foot_{sd}', f'LowerLeg_{sd}', (sx * ANK_X, 0.085, -0.002), (sx * ANK_X, 0.025, 0.145))
    bone(f'Toe_{sd}', f'Foot_{sd}', (sx * ANK_X, 0.025, 0.145), (sx * ANK_X, 0.015, 0.215))

def bw(*names): return [BIDX[n] for n in names]

ISLANDS = {}   # piece -> [Island]

# ------------------------------------------------------------------ torso
ty = [0.785, 0.80, 0.82, 0.84, 0.86, 0.88, 0.90, 0.96, 1.02, 1.08, 1.14, 1.20, 1.27, 1.33, 1.38, 1.41, 1.425, 1.44, 1.465, 1.48]
thx = [0.012, 0.040, 0.075, 0.108, 0.152, 0.178, 0.180, 0.172, 0.158, 0.148, 0.152, 0.164, 0.184, 0.198, 0.205, 0.186, 0.150, 0.108, 0.064, 0.050]
thz = [0.094, 0.096, 0.100, 0.102, 0.106, 0.108, 0.108, 0.104, 0.098, 0.092, 0.096, 0.104, 0.116, 0.120, 0.108, 0.094, 0.082, 0.072, 0.058, 0.050]
tcz = [-0.004, -0.004, -0.004, -0.004, -0.005, -0.008, -0.010, -0.010, -0.004, 0.0, 0.002, 0.006, 0.012, 0.012, 0.006, 0.002, 0.0, -0.001, 0.0, 0.002]
R = 92
y = np.linspace(0.785, 1.48, R)
# denser rings near the top slope
y = 0.785 + (1.48 - 0.785) * np.linspace(0, 1, R)
fx, fz, fc = pchip(ty, thx), pchip(ty, thz), pchip(ty, tcz)
C = np.stack([np.zeros(R), y, fc(y)], 1)
Nn = np.tile([0, 0, 1.0], (R, 1))
dw = blend_weights(y, [1.04, 1.22], [0.06, 0.06], 3)
ISLANDS['Torso'] = [loft('torso', C, Nn, fz(y), fx(y), 56, dw, bw('Hips', 'Spine', 'Chest'), 'flat', 'flat')]

# ------------------------------------------------------------------ head
hy = [1.40, 1.44, 1.48, 1.50, 1.53, 1.56, 1.59, 1.62, 1.66, 1.70, 1.73, 1.745, 1.75]
hhx = [0.050, 0.050, 0.050, 0.047, 0.048, 0.062, 0.074, 0.0765, 0.078, 0.073, 0.057, 0.032, 0.012]
hhz = [0.050, 0.050, 0.050, 0.049, 0.052, 0.076, 0.090, 0.097, 0.098, 0.092, 0.074, 0.045, 0.020]
hcz = [0.002, 0.002, 0.002, 0.004, 0.012, 0.020, 0.022, 0.021, 0.018, 0.014, 0.010, 0.008, 0.008]
R = 64
y = np.linspace(1.48, 1.742, R)
fx, fz, fc = pchip(hy, hhx), pchip(hy, hhz), pchip(hy, hcz)
C = np.stack([np.zeros(R), y, fc(y)], 1)
Nn = np.tile([0, 0, 1.0], (R, 1))
dw = blend_weights(y, [1.53], [0.03], 2)
ISLANDS['Head'] = [loft('head', C, Nn, fz(y), fx(y), 44, dw, bw('Neck', 'Head'), 'flat', 'dome', ext1=0.0055, dome=4)]

# ------------------------------------------------------------------ arms
def build_arm(sd):
    sx = SIDES[sd]; hd = HANDS[sd]
    S, E, W, K = hd.S, hd.E, hd.W, hd.K
    # dense polyline
    pts = np.array([S, E, W, K])
    segs = np.linalg.norm(np.diff(pts, axis=0), axis=1)
    cum = np.concatenate([[0], np.cumsum(segs)])
    total = cum[-1]
    ds = 0.002
    sd_s = np.arange(0, total + 1e-9, ds)
    poly = np.stack([np.interp(sd_s, cum, pts[:, i]) for i in range(3)], 1)
    # gaussian smoothing (keep ends)
    sig = int(0.025 / ds)
    ker = np.exp(-0.5 * (np.arange(-3 * sig, 3 * sig + 1) / sig) ** 2); ker /= ker.sum()
    pad = np.concatenate([np.tile(poly[0], (3 * sig, 1)) + (poly[0] - poly[1]) * 0, poly, np.tile(poly[-1], (3 * sig, 1))])
    sm = np.stack([np.convolve(pad[:, i], ker, mode='valid') for i in range(3)], 1)
    sm[0] = poly[0]; sm[-1] = poly[-1]
    # ring params
    keys_s = [0, 0.04, 0.10, 0.20, 0.30, 0.36, 0.45, 0.56, 0.60, 0.64, 0.66]
    keys_rb = [0.0525, 0.0535, 0.049, 0.0435, 0.036, 0.0375, 0.033, 0.026, 0.037, 0.042, 0.040]
    keys_rn = [0.0525, 0.0535, 0.050, 0.045, 0.037, 0.038, 0.032, 0.020, 0.016, 0.0145, 0.0125]
    keys_s = [k * total / 0.66 for k in keys_s]
    frb, frn = pchip(keys_s, keys_rb), pchip(keys_s, keys_rn)
    Rn = 60
    s = np.linspace(0, total, Rn)
    # denser around elbow/wrist handled by uniform; ok
    Cs = np.stack([np.interp(s, np.linspace(0, total, len(sm)), sm[:, i]) for i in range(3)], 1)
    T = np.zeros_like(Cs); T[1:-1] = Cs[2:] - Cs[:-2]; T[0] = Cs[1] - Cs[0]; T[-1] = Cs[-1] - Cs[-2]; T = nrm(T)
    zr = np.array([0, 0, 1.0])
    n0 = nrm(zr - (T @ zr)[:, None] * T)
    b0 = nrm(np.cross(T, n0))
    # roll toward palm normal over forearm
    nP = hd.n
    rho_end = math.atan2(float(nP @ b0[-1]), float(nP @ n0[-1]))
    wrist_s = (L_UE + L_FA)
    ramp = smooth01((s - 0.30) / (wrist_s - 0.30 + 1e-9))
    rho = rho_end * ramp
    n = np.cos(rho)[:, None] * n0 + np.sin(rho)[:, None] * b0
    # dense weights: bones Shoulder, UpperArm, LowerArm, Hand
    ids = bw(f'Shoulder_{sd}', f'UpperArm_{sd}', f'LowerArm_{sd}', f'Hand_{sd}')
    dw = blend_weights(s, [0.0, L_UE, L_UE + L_FA], [0.03, 0.035, 0.025], 4)
    arm = loft(f'arm_{sd}', Cs, n, frn(s * 0.66 / total * total / total * (total / total)) if False else frn(s), frb(s), 36, dw, ids, 'dome', 'dome', ext0=0.050, ext1=0.012, dome=5)
    # NOTE s-> radii use s directly (keys scaled to total)
    isl = [arm]
    # fingers
    for fn_ in ['Thumb', 'Index', 'Middle', 'Ring', 'Pinky']:
        fpts, lens, start_in = finger_path(hd, fn_)
        fpts = np.array(fpts)
        if fn_ == 'Thumb':
            P = fpts
            start_pt = P[0]
        else:
            start_pt = fpts[0] - hd.t * 0.010
            P = np.vstack([start_pt, fpts])
        seg = np.linalg.norm(np.diff(P, axis=0), axis=1)
        cu = np.concatenate([[0], np.cumsum(seg)]); tot = cu[-1]
        Rf = 16
        sf = np.linspace(0, tot, Rf)
        Cf = np.stack([np.interp(sf, cu, P[:, i]) for i in range(3)], 1)
        # small smoothing at joints
        Tf = np.zeros_like(Cf); Tf[1:-1] = Cf[2:] - Cf[:-2]; Tf[0] = Cf[1] - Cf[0]; Tf[-1] = Cf[-1] - Cf[-2]; Tf = nrm(Tf)
        nf = nrm(hd.n - (Tf @ hd.n)[:, None] * Tf)
        if fn_ == 'Thumb':
            rr = pchip([0, tot * 0.35, tot * 0.7, tot], [0.0125, 0.0105, 0.0090, 0.0078])(sf)
            ofs = 0.0
            jn = [lens[0], lens[0] + lens[1]]
            sj = sf
            dws = blend_weights(sf, [0.0 + 1e-3 * 0, jn[0], jn[1]], [0.012, 0.010, 0.008], 4)
            idsf = bw(f'Hand_{sd}', f'Thumb1_{sd}', f'Thumb2_{sd}', f'Thumb3_{sd}')
        else:
            rr = pchip([0, 0.010, tot * 0.45, tot * 0.75, tot], [0.0092, 0.0092, 0.0086, 0.0078, 0.0072])(sf)
            jn = [0.010, 0.010 + lens[0], 0.010 + lens[0] + lens[1]]
            dws = blend_weights(sf, [jn[0], jn[1], jn[2]], [0.012, 0.010, 0.008], 4)
            idsf = bw(f'Hand_{sd}', f'{fn_}1_{sd}', f'{fn_}2_{sd}', f'{fn_}3_{sd}')
        fi = loft(f'{fn_}_{sd}', Cf, nf, rr, rr, 14, dws, idsf, 'flat', 'dome', ext1=float(rr[-1]) * 0.9, dome=3)
        isl.append(fi)
    return isl

ISLANDS['Arm_L'] = build_arm('L')
ISLANDS['Arm_R'] = build_arm('R')

# ------------------------------------------------------------------ legs
def build_leg(sd):
    sx = SIDES[sd]; x0 = sx * HIP_X
    ly = [0.86, 0.78, 0.70, 0.60, 0.52, 0.49, 0.44, 0.38, 0.33, 0.25, 0.15, 0.085, 0.075]
    lhx = [0.085, 0.084, 0.077, 0.060, 0.050, 0.048, 0.047, 0.050, 0.051, 0.043, 0.034, 0.029, 0.027]
    lhz = [0.086, 0.086, 0.081, 0.068, 0.056, 0.054, 0.055, 0.058, 0.057, 0.046, 0.037, 0.031, 0.029]
    lcz = [-0.004, -0.004, -0.003, 0.0, 0.003, 0.004, 0.0, -0.008, -0.011, -0.008, -0.004, -0.002, -0.002]
    R = 66
    y = np.linspace(0.885, 0.075, R)
    # reorder for pchip (needs increasing x)
    ly = [0.885] + ly[1:]
    ky = ly[::-1]
    fx, fz, fc = pchip(ky, lhx[::-1]), pchip(ky, lhz[::-1]), pchip(ky, lcz[::-1])
    C = np.stack([sx * legx(y), y, fc(y)], 1)
    Nn = np.tile([0, 0, 1.0], (R, 1))
    s = -y
    ids = bw(f'UpperLeg_{sd}', f'LowerLeg_{sd}', f'Foot_{sd}')
    dw = blend_weights(s, [-0.49, -0.085], [0.045, 0.03], 3)
    def shear(Pp, sx=sx):
        out = Pp.copy()
        cx = sx * legx(out[:, 1])
        d = (cx - out[:, 0]) * sx
        w = smooth01((out[:, 1] - 0.60) / 0.26)
        out[:, 1] += w * (-0.10 * (d + 0.086) / 0.172 + 0.02)
        return out
    leg = loft(f'leg_{sd}', C, Nn, fz(y), fx(y), 44, dw, ids, 'dome', 'dome', ext0=0.04, ext1=0.02, dome=4, deform=shear)
    # foot
    fz_k = [-0.050, -0.038, -0.015, 0.035, 0.085, 0.140, 0.190, 0.212]
    f_hw = [0.026, 0.031, 0.034, 0.038, 0.044, 0.043, 0.036, 0.030]
    f_top = [0.035, 0.060, 0.085, 0.062, 0.040, 0.027, 0.020, 0.016]
    f_bot = [0.0, 0.0, 0.0, 0.004, 0.0, 0.0, 0.0, 0.0]
    Rf = 32
    z = np.linspace(-0.050, 0.205, Rf)
    hw = pchip(fz_k, f_hw)(z); top = pchip(fz_k, f_top)(z); bot = pchip(fz_k, f_bot)(z)
    yc = (top + bot) / 2; hh = (top - bot) / 2
    Cf = np.stack([np.full(Rf, sx * ANK_X), yc, z], 1)
    Nf = np.tile([0, 1.0, 0], (Rf, 1))
    sf = z
    idsf = bw(f'Foot_{sd}', f'Toe_{sd}')
    dwf = blend_weights(sf, [0.145], [0.025], 2)
    foot = loft(f'foot_{sd}', Cf, Nf, hh, hw, 28, dwf, idsf, 'dome', 'dome', ext0=0.010, ext1=0.007, dome=4)
    return [leg, foot]

ISLANDS['Leg_L'] = build_leg('L')
ISLANDS['Leg_R'] = build_leg('R')

# ================================================================== pack atlas + glTF
PIECE_ORDER = ['Head', 'Torso', 'Arm_L', 'Arm_R', 'Leg_L', 'Leg_R']
all_isl = [(p, i) for p in PIECE_ORDER for i in ISLANDS[p]]
G = 5
for idx, (p, isl) in enumerate(all_isl):
    cx, cy = idx % G, idx // G
    uv = isl.uvr.copy()
    isl.uv = np.stack([(cx + 0.04 + 0.92 * uv[:, 0]) / G, 1 - (cy + 0.04 + 0.92 * uv[:, 1]) / G], 1).astype(np.float32)

# bone world matrices
def bone_world(b):
    y = nrm(b['tail'] - b['head'])
    zr = np.array(b['zref'], float)
    if abs(y @ zr) > 0.98: zr = np.array([1.0, 0, 0])
    x = nrm(np.cross(y, zr)); z = np.cross(x, y)
    M = np.eye(4); M[:3, 0] = x; M[:3, 1] = y; M[:3, 2] = z; M[:3, 3] = b['head']
    return M
WORLD = [bone_world(b) for b in BONES]
def mat_to_trs(M):
    t = M[:3, 3]; R_ = M[:3, :3]
    tr = R_[0, 0] + R_[1, 1] + R_[2, 2]
    if tr > 0:
        s = math.sqrt(tr + 1) * 2; q = [(R_[2, 1] - R_[1, 2]) / s, (R_[0, 2] - R_[2, 0]) / s, (R_[1, 0] - R_[0, 1]) / s, 0.25 * s]
    elif R_[0, 0] > R_[1, 1] and R_[0, 0] > R_[2, 2]:
        s = math.sqrt(1 + R_[0, 0] - R_[1, 1] - R_[2, 2]) * 2; q = [0.25 * s, (R_[0, 1] + R_[1, 0]) / s, (R_[0, 2] + R_[2, 0]) / s, (R_[2, 1] - R_[1, 2]) / s]
    elif R_[1, 1] > R_[2, 2]:
        s = math.sqrt(1 + R_[1, 1] - R_[0, 0] - R_[2, 2]) * 2; q = [(R_[0, 1] + R_[1, 0]) / s, 0.25 * s, (R_[1, 2] + R_[2, 1]) / s, (R_[0, 2] - R_[2, 0]) / s]
    else:
        s = math.sqrt(1 + R_[2, 2] - R_[0, 0] - R_[1, 1]) * 2; q = [(R_[0, 2] + R_[2, 0]) / s, (R_[1, 2] + R_[2, 1]) / s, 0.25 * s, (R_[1, 0] - R_[0, 1]) / s]
    q = np.array(q); q /= np.linalg.norm(q)
    return t, q

nodes = []; bone_node = {}
# nodes: bones first (index == bone index), then meshes
for i, b in enumerate(BONES):
    if b['parent'] is None: L = WORLD[i]
    else: L = np.linalg.inv(WORLD[BIDX[b['parent']]]) @ WORLD[i]
    t, q = mat_to_trs(L)
    nodes.append(dict(name=b['name'], translation=[float(x) for x in t], rotation=[float(x) for x in q], children=[]))
for i, b in enumerate(BONES):
    if b['parent'] is not None: nodes[BIDX[b['parent']]]['children'].append(i)
for n in nodes:
    if not n['children']: del n['children']

bin_chunks = []; buffer_views = []; accessors = []
def add_bytes(data, target=None):
    pad = (-sum(len(c) for c in bin_chunks)) % 4
    if pad: bin_chunks.append(b'\0' * pad)
    off = sum(len(c) for c in bin_chunks)
    bin_chunks.append(data)
    bv = dict(buffer=0, byteOffset=off, byteLength=len(data))
    if target: bv['target'] = target
    buffer_views.append(bv); return len(buffer_views) - 1
def add_acc(arr, ctype, comp, target=None, minmax=False, normalized=False):
    bvi = add_bytes(arr.tobytes(), target)
    a = dict(bufferView=bvi, componentType=comp, count=int(arr.shape[0]), type=ctype)
    if normalized: a['normalized'] = True
    if minmax: a['min'] = [float(x) for x in arr.min(0)]; a['max'] = [float(x) for x in arr.max(0)]
    accessors.append(a); return len(accessors) - 1

# inverse bind
ibm = np.array([np.linalg.inv(w).T.astype(np.float32) for w in WORLD])   # column-major when flattened row-major of transpose
ibm_acc = add_acc(ibm.reshape(-1, 16), 'MAT4', 5126)
meshes = []; total_tris = 0; total_verts = 0
for p in PIECE_ORDER:
    isls = ISLANDS[p]
    pos = []; nr = []; uv = []; wj = []; ww = []; idx = []; base = 0
    for it in isls:
        pos.append(it.pos); nr.append(it.nrm); uv.append(it.uv); wj.append(it.wJ); ww.append(it.wW); idx.append(it.faces + base); base += len(it.pos)
    pos = np.concatenate(pos).astype(np.float32); nr = np.concatenate(nr).astype(np.float32); uv = np.concatenate(uv).astype(np.float32)
    wj = np.concatenate(wj).astype(np.uint8); ww = np.concatenate(ww).astype(np.float32); idx = np.concatenate(idx)
    idx = idx.astype(np.uint16 if len(pos) < 65535 else np.uint32)
    total_tris += len(idx); total_verts += len(pos)
    a_pos = add_acc(pos, 'VEC3', 5126, 34962, minmax=True)
    a_nr = add_acc(nr, 'VEC3', 5126, 34962)
    a_uv = add_acc(uv, 'VEC2', 5126, 34962)
    a_j = add_acc(wj, 'VEC4', 5121, 34962)
    a_w = add_acc(ww, 'VEC4', 5126, 34962)
    a_i = add_acc(idx.reshape(-1, 1), 'SCALAR', 5123 if idx.dtype == np.uint16 else 5125, 34963)
    meshes.append(dict(name=p, primitives=[dict(attributes=dict(POSITION=a_pos, NORMAL=a_nr, TEXCOORD_0=a_uv, JOINTS_0=a_j, WEIGHTS_0=a_w), indices=a_i, material=0, mode=4)]))
mesh_nodes = []
for mi, p in enumerate(PIECE_ORDER):
    nodes.append(dict(name=p, mesh=mi, skin=0)); mesh_nodes.append(len(nodes) - 1)
gltf = dict(
    asset=dict(version='2.0', generator='procedural mannequin generator (numpy)'),
    scene=0, scenes=[dict(name='Mannequin', nodes=[BIDX['Root']] + mesh_nodes)],
    nodes=nodes, meshes=meshes,
    skins=[dict(name='MannequinSkeleton', joints=list(range(len(BONES))), skeleton=BIDX['Root'], inverseBindMatrices=ibm_acc)],
    materials=[dict(name='MannequinGray', pbrMetallicRoughness=dict(baseColorFactor=[0.2158605, 0.2158605, 0.2158605, 1.0], metallicFactor=0.0, roughnessFactor=0.75), doubleSided=False)],
    accessors=accessors, bufferViews=buffer_views)
binb = b''.join(bin_chunks)
binb += b'\0' * ((-len(binb)) % 4)
gltf['buffers'] = [dict(byteLength=len(binb))]
js = json.dumps(gltf, separators=(',', ':')).encode()
js += b' ' * ((-len(js)) % 4)
glb = struct.pack('<4sII', b'glTF', 2, 12 + 8 + len(js) + 8 + len(binb)) + struct.pack('<I4s', len(js), b'JSON') + js + struct.pack('<I4s', len(binb), b'BIN\0') + binb
import os
os.makedirs(os.path.dirname(OUT) or '.', exist_ok=True)
open(OUT, 'wb').write(glb)

# ------------------------------------------------------------------ report + checks
allpos = np.concatenate([i.pos for _, i in all_isl])
print('bones', len(BONES), 'verts', total_verts, 'tris', total_tris, 'bytes', len(glb))
print('bbox min', allpos.min(0).round(4), 'max', allpos.max(0).round(4), 'height', round(float(allpos[:, 1].max() - allpos[:, 1].min()), 4))
# manifold per island (welded by position quantisation)
from collections import Counter
bad = 0
for p, it in all_isl:
    q = np.round(it.welded_pos * 1e6).astype(np.int64)
    keys = {}
    wid = np.zeros(len(q), int)
    for i, row in enumerate(map(tuple, q)):
        wid[i] = keys.setdefault(row, len(keys))
    fw = wid[it.welded_faces]
    e = Counter()
    nd = 0
    for a, b_, c in fw:
        if a == b_ or b_ == c or a == c: nd += 1; continue
        for u_, v_ in ((a, b_), (b_, c), (c, a)): e[(u_, v_)] += 1
    nm = sum(1 for (u_, v_), n_ in e.items() if n_ != 1 or e.get((v_, u_), 0) != 1)
    bad += nm
    print(f'  {p:6s} {it.name:12s} tris={len(it.faces):6d} degenerate={nd} non-manifold/inconsistent edges={nm}')
print('TOTAL non-manifold edges', bad)
# symmetry
from scipy.spatial import cKDTree
for a, b_ in (('Arm_L', 'Arm_R'), ('Leg_L', 'Leg_R')):
    A = np.concatenate([i.pos for i in ISLANDS[a]]); B = np.concatenate([i.pos for i in ISLANDS[b_]]) * [-1, 1, 1]
    d, _ = cKDTree(B).query(A)
    print(f'symmetry {a}/{b_}: max dev {d.max()*1000:.4f} mm')
tor = ISLANDS['Torso'][0].pos; d, _ = cKDTree(tor * [-1, 1, 1]).query(tor); print('symmetry torso max dev', round(float(d.max()) * 1000, 4), 'mm')
# weights
bad_w = 0
for p, it in all_isl:
    s = it.wW.sum(1)
    bad_w += int((np.abs(s - 1) > 1e-4).sum())
print('vertices with weight sum != 1:', bad_w)
json.dump([b['name'] for b in BONES], open(os.path.join(os.path.dirname(OUT) or '.', 'bones.json'), 'w'))
