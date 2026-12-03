# -*- coding: utf-8 -*-
"""把每枚棋子内部包一层 .piece-stand，用于 3D 站立。"""
import io, re

path = r"C:\Users\ye1sn\Documents\deepseek-harness\default-workspace\personal-site-v3\index.html"
s = io.open(path, encoding="utf-8").read()

pattern = re.compile(r'(<button class="piece[^"]*"[^>]*>)(.*?)(\n\s*</button>)', re.S)
count = 0

def repl(m):
    global count
    count += 1
    open_tag, inner, close_tag = m.group(1), m.group(2), m.group(3)
    lines = [ln for ln in inner.splitlines() if ln.strip()]
    body = "\n".join("  " + ln for ln in lines)
    return open_tag + '\n              <span class="piece-stand">\n' + body + '\n              </span>' + close_tag

s2 = pattern.sub(repl, s)
io.open(path, "w", encoding="utf-8").write(s2)
print("wrapped:", count)
