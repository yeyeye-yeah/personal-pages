# -*- coding: utf-8 -*-
import io, json
root = r"C:\Users\ye1sn\Documents\deepseek-harness\default-workspace\personal-site-v3"
src = root + r"\assets\models\chess.json"
dst = root + r"\assets\models\chess-data.js"
data = json.load(io.open(src, encoding="utf-8"))
out = "/* 由 extract_chess.py 生成：OBJ LOD0 几何 */\nwindow.CHESS_GEO = " + json.dumps(data, separators=(",", ":")) + ";\n"
io.open(dst, "w", encoding="utf-8").write(out)
import os
print("chess-data.js", round(os.path.getsize(dst)/1024), "KB")
