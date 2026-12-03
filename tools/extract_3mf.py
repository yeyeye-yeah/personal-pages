# -*- coding: utf-8 -*-
"""
从 Harry_Potter_chess_set_.3mf 提取六枚棋子，
做顶点聚类简化后写入 assets/models/chess-data.js（沿用原棋盘）。

3MF 内每个 .model 是一个 mesh XML，棋子按文件区分：
  King / queen / rook / bishop / KNIGHT_3 / Pawn
"""
import io
import json
import os
import re
import zipfile

import numpy as np

SRC = r"D:\迅雷下载\Harry_Potter_chess_set_.3mf"
ROOT = r"C:\Users\ye1sn\Documents\deepseek-harness\default-workspace\personal-site-v3"
OUT = os.path.join(ROOT, "assets", "models", "chess-data.js")

PIECES = {
    "king": "3D/Objects/King.stl_20.model",
    "queen": "3D/Objects/queen.stl_21.model",
    "rook": "3D/Objects/rook.stl_12.model",
    "bishop": "3D/Objects/bishop.stl_14.model",
    "knight": "3D/Objects/KNIGHT_3.stl_16.model",
    "pawn": "3D/Objects/Pawn.stl_22.model",
}

V_RE = re.compile(rb'<vertex x="([-\d.eE+]+)" y="([-\d.eE+]+)" z="([-\d.eE+]+)"\s*/>')
T_RE = re.compile(rb'<triangle v1="(\d+)" v2="(\d+)" v3="(\d+)"\s*/>')


def read_mesh(zf, name):
    verts = []
    tris = []
    with zf.open(name) as fh:
        tail = b""
        while True:
            chunk = fh.read(1 << 22)
            if not chunk:
                break
            buf = tail + chunk
            # 末尾可能截断，保留最后 400 字节
            cut = len(buf) - 400
            for m in V_RE.finditer(buf):
                verts.append((float(m.group(1)), float(m.group(2)), float(m.group(3))))
            for m in T_RE.finditer(buf):
                tris.append((int(m.group(1)), int(m.group(2)), int(m.group(3))))
            tail = buf[cut:] if cut > 0 else b""
    return np.asarray(verts, dtype=np.float64), np.asarray(tris, dtype=np.int64)


def decimate(pos, idx, bins=64, keep_ratio=None):
    """顶点聚类简化：按包围盒量化到 bins 网格，合并同格顶点。"""
    lo = pos.min(axis=0)
    hi = pos.max(axis=0)
    size = np.maximum(hi - lo, 1e-9)
    cell = size.max() / bins
    g = np.floor((pos - lo) / cell).astype(np.int64)
    key = g[:, 0] * 1000003 + g[:, 1] * 10007 + g[:, 2]
    _, first, inverse = np.unique(key, return_index=True, return_inverse=True)

    # 每个格子用落在其中的顶点均值作为代表
    sums = np.zeros((len(first), 3))
    counts = np.zeros(len(first))
    np.add.at(sums, inverse, pos)
    np.add.at(counts, inverse, 1)
    new_pos = sums / counts[:, None]

    remap = inverse[idx]
    good = (remap[:, 0] != remap[:, 1]) & (remap[:, 1] != remap[:, 2]) & (remap[:, 0] != remap[:, 2])
    remap = remap[good]

    # 去掉重复三角形
    srt = np.sort(remap, axis=1)
    _, uniq = np.unique(srt, axis=0, return_index=True)
    remap = remap[np.sort(uniq)]
    return new_pos, remap


def vertex_normals(pos, idx):
    nrm = np.zeros_like(pos)
    v0 = pos[idx[:, 0]]
    v1 = pos[idx[:, 1]]
    v2 = pos[idx[:, 2]]
    fn = np.cross(v1 - v0, v2 - v0)
    for k in range(3):
        np.add.at(nrm, idx[:, k], fn)
    ln = np.linalg.norm(nrm, axis=1, keepdims=True)
    ln[ln < 1e-12] = 1.0
    return nrm / ln


def normalize(pos, target_h=0.86):
    """统一朝向：让最长的轴变成 Y（向上），底面贴 y=0，水平居中。"""
    lo = pos.min(axis=0)
    hi = pos.max(axis=0)
    extent = hi - lo
    up_axis = int(np.argmax(extent))
    if up_axis == 2:
        # 绕 X 轴转 -90°：Z 朝上 → Y 朝上（保持手性，不镜像）
        pos = np.stack([pos[:, 0], pos[:, 2], -pos[:, 1]], axis=1)
    elif up_axis == 0:
        pos = np.stack([pos[:, 1], pos[:, 0], pos[:, 2]], axis=1)

    lo = pos.min(axis=0)
    hi = pos.max(axis=0)
    h = max(hi[1] - lo[1], 1e-9)
    s = target_h / h
    cx = (lo[0] + hi[0]) / 2
    cz = (lo[2] + hi[2]) / 2
    pos = pos.copy()
    pos[:, 0] = (pos[:, 0] - cx) * s
    pos[:, 2] = (pos[:, 2] - cz) * s
    pos[:, 1] = (pos[:, 1] - lo[1]) * s
    return pos


def main():
    data = {"pieces": {}, "board": None}

    # 保留旧棋盘
    old = io.open(OUT, encoding="utf-8").read()
    old_json = json.loads(old[old.index("{"): old.rindex(";")])
    data["board"] = old_json["board"]

    with zipfile.ZipFile(SRC) as zf:
        for key, name in PIECES.items():
            pos, idx = read_mesh(zf, name)
            lo = pos.min(axis=0)
            hi = pos.max(axis=0)
            print(f"{key}: {len(pos)} verts, {len(idx)} tris, bbox "
                  f"{np.round(lo,1)} .. {np.round(hi,1)}")
            pos = normalize(pos)
            pos, idx = decimate(pos, idx, bins=52)
            nrm = vertex_normals(pos, idx)
            data["pieces"][key] = {
                "pos": [round(float(v), 4) for v in pos.reshape(-1)],
                "nrm": [round(float(v), 3) for v in nrm.reshape(-1)],
                "idx": [int(v) for v in idx.reshape(-1)],
            }
            print(f"   -> {len(pos)} verts / {len(idx)} tris")

    out = "/* 由 extract_3mf.py 生成：Harry Potter 棋具（简化后） */\nwindow.CHESS_GEO = " + json.dumps(data, separators=(",", ":")) + ";\n"
    io.open(OUT, "w", encoding="utf-8").write(out)
    print("saved", OUT, round(os.path.getsize(OUT) / 1024), "KB")


if __name__ == "__main__":
    main()

