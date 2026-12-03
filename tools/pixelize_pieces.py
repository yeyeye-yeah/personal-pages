# -*- coding: utf-8 -*-
"""把棋子换成点阵 sprite + 像素标签，并加入 scrim。"""
import io, re

path = r"C:\Users\ye1sn\Documents\deepseek-harness\default-workspace\personal-site-v3\index.html"
s = io.open(path, encoding="utf-8").read()

pieces = {
    "piece-01": ("king", "PROFILE", "基本信息", "♚"),
    "piece-02": ("knight", "INTERNSHIP", "实习经验", "♞"),
    "piece-03": ("bishop", "CAMPUS", "校内任职", "♝"),
    "piece-04": ("rook", "PROJECTS", "项目经历", "♜"),
    "piece-05": ("queen", "SKILLS", "技能与荣誉", "♛"),
    "piece-06": ("pawn", "PHOTO", "摄影辑录", "♟"),
}

count = 0
for pid, (kind, en, zh, glyph) in pieces.items():
    # 替换 glyph
    old_glyph = '<span class="piece-glyph" aria-hidden="true">%s</span>' % glyph
    new_sprite = '<span class="piece-sprite" data-piece="%s" aria-hidden="true"></span>' % kind
    if old_glyph in s:
        s = s.replace(old_glyph, new_sprite)
        count += 1

# 替换标签内容
old_label = re.compile(r'<span class="piece-label">.*?</span>', re.S)
labels = [
    ("PROFILE", "基本信息"), ("INTERNSHIP", "实习经验"), ("CAMPUS", "校内任职"),
    ("PROJECTS", "项目经历"), ("SKILLS", "技能与荣誉"), ("PHOTO", "摄影辑录"),
]
idx = {"i": 0}
def repl(m):
    en, zh = labels[idx["i"]]
    idx["i"] += 1
    return ('<span class="piece-label">\n'
            '                  <span class="en">%s</span>\n'
            '                  <span class="zh">%s</span>\n'
            '                </span>' % (en, zh))
s = old_label.sub(repl, s)

# 插入 scrim
if 'id="scrim"' not in s:
    s = s.replace('<aside class="sheet"', '<div class="scrim" id="scrim" aria-hidden="true"></div>\n\n        <aside class="sheet"')

io.open(path, "w", encoding="utf-8").write(s)
print("glyphs replaced:", count, "labels:", idx["i"])
