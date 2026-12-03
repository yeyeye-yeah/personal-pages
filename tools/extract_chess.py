# -*- coding: utf-8 -*-
"""
从 Chess Board Simple.obj 抽取 LOD0 的棋盘与六枚棋子，
归一化坐标后输出 assets/models/chess.json。

坐标约定：Y 轴向上，棋盘上表面 y=0，棋盘宽 8（= 8 格，每格 1 单位）。
"""
import json
import os
from collections import defaultdict

SRC = r"C:\Users\ye1sn\Documents\deepseek-harness\default-workspace\chess-assets\OBJ\OBJ\Chess Board Simple.obj"
ROOT = r"C:\Users\ye1sn\Documents\deepseek-harness\default-workspace\personal-site-v3"
OUT_DIR = os.path.join(ROOT, "assets", "models")
OUT = os.path.join(OUT_DIR, "chess.json")

WANT_PIECES = {
    "king": "Gold_King_LOD0",
    "queen": "Gold_Queen_LOD0",
    "rook": "Gold_Rook_LOD0",
    "bishop": "Gold_Bishop_LOD0",
    "knight": "Gold_Knight_LOD0",
    "pawn": "Gold_Pawn_LOD0",
}
WANT_BOARD = "chessboard_Model2_LOD0"


def parse_obj(path):
    verts = []
    normals = []
    groups = defaultdict(lambda: {"tris": []})
    current = None

    with open(path, "r", encoding="utf-8", errors="ignore") as fh:
        for raw in fh:
            if raw.startswith("v "):
                _, x, y, z = raw.split()[:4]
                verts.append((float(x), float(y), float(z)))
            elif raw.startswith("vn "):
                _, x, y, z = raw.split()[:4]
                normals.append((float(x), float(y), float(z)))
            elif raw.startswith("g "):
                name = raw[2:].strip().split(" ")[0]
                current = name
            elif raw.startswith("f "):
                if current is None:
                    continue
                parts = raw[2:].split()
                face = []
                for p in parts:
                    bits = p.split("/")
                    vi = int(bits[0]) - 1
                    ni = int(bits[2]) - 1 if len(bits) > 2 and bits[2] else -1
                    face.append((vi, ni))
                # 三角形化（OBJ 可能是四边形）
                for i in range(1, len(face) - 1):
                    groups[current]["tris"].append((face[0], face[i], face[i + 1]))
    return verts, normals, groups


def build(groups, name, verts, normals):
    """把某个 group 转成去重的顶点/法线/索引。"""
    g = groups.get(name)
    if not g or not g["tris"]:
        return None
    index = {}
    out_v, out_n, out_i = [], [], []
    for tri in g["tris"]:
        for vi, ni in tri:
            key = (vi, ni)
            if key not in index:
                index[key] = len(out_v) // 3
                x, y, z = verts[vi]
                out_v.extend((x, y, z))
                if ni >= 0 and ni < len(normals):
                    out_n.extend(normals[ni])
                else:
                    out_n.extend((0.0, 1.0, 0.0))
            out_i.append(index[key])
    return {"pos": out_v, "nrm": out_n, "idx": out_i}


def bbox(pos):
    xs = pos[0::3]
    ys = pos[1::3]
    zs = pos[2::3]
    return (min(xs), min(ys), min(zs)), (max(xs), max(ys), max(zs))


def transform(mesh, scale, translate, yaw=0.0):
    import math
    c, s = math.cos(yaw), math.sin(yaw)
    pos = mesh["pos"]
    nrm = mesh["nrm"]
    for i in range(0, len(pos), 3):
        x, y, z = pos[i], pos[i + 1], pos[i + 2]
        x, z = x * c - z * s, x * s + z * c
        pos[i] = x * scale + translate[0]
        pos[i + 1] = y * scale + translate[1]
        pos[i + 2] = z * scale + translate[2]
    # 法线只做旋转（缩放等比，方向不变）
    for i in range(0, len(nrm), 3):
        x, z = nrm[i], nrm[i + 2]
        nrm[i] = x * c - z * s
        nrm[i + 2] = x * s + z * c


def rnd(arr, nd=4):
    return [round(v, nd) for v in arr]


def main():
    verts, normals, groups = parse_obj(SRC)
    print("verts", len(verts), "groups", len(groups))
    os.makedirs(OUT_DIR, exist_ok=True)

    result = {"pieces": {}, "board": None}

    # 棋盘：缩放到宽 8，水平居中，上表面落在 y=0
    board = build(groups, WANT_BOARD, verts, normals)
    if not board:
        raise SystemExit("board group missing")
    lo, hi = bbox(board["pos"])
    width = max(hi[0] - lo[0], hi[2] - lo[2])
    scale = 8.0 / width
    cx = (lo[0] + hi[0]) / 2
    cz = (lo[2] + hi[2]) / 2
    transform(board, scale, (-cx * scale, -hi[1] * scale, -cz * scale))
    lo2, hi2 = bbox(board["pos"])
    print("board bbox", [round(v, 2) for v in lo2], [round(v, 2) for v in hi2])
    result["board"] = {
        "pos": rnd(board["pos"]), "nrm": rnd(board["nrm"]), "idx": board["idx"],
    }

    # 棋子：统一高度 0.86，底面 y=0，水平居中
    for key, group in WANT_PIECES.items():
        mesh = build(groups, group, verts, normals)
        if not mesh:
            print("MISSING", key, group)
            continue
        lo, hi = bbox(mesh["pos"])
        h = max(1e-6, hi[1] - lo[1])
        s = 0.86 / h
        cx = (lo[0] + hi[0]) / 2
        cz = (lo[2] + hi[2]) / 2
        transform(mesh, s, (-cx * s, -lo[1] * s, -cz * s))
        lo2, hi2 = bbox(mesh["pos"])
        print(f"{key}: {len(mesh['idx'])//3} tris, bbox y {lo2[1]:.2f}..{hi2[1]:.2f}, w {hi2[0]-lo2[0]:.2f}")
        result["pieces"][key] = {
            "pos": rnd(mesh["pos"]), "nrm": rnd(mesh["nrm"]), "idx": mesh["idx"],
        }

    with open(OUT, "w", encoding="utf-8") as fh:
        json.dump(result, fh, separators=(",", ":"))

    size = os.path.getsize(OUT)
    print(f"saved {OUT}  {size/1024:.0f} KB")


if __name__ == "__main__":
    main()
