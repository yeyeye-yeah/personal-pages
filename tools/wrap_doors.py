# -*- coding: utf-8 -*-
"""给每个画框门加上「正面 / 背面」两层，实现真正的柜门效果。"""
import io
import re

path = r"C:\Users\ye1sn\Documents\deepseek-harness\default-workspace\personal-site-v3\index.html"
s = io.open(path, encoding="utf-8").read()

pattern = re.compile(r'(<button class="frame-door"[^>]*>)(.*?)(</button>)', re.S)
count = 0

def repl(m):
    global count
    count += 1
    open_tag, inner, close_tag = m.group(1), m.group(2), m.group(3)
    inner_clean = inner.strip("\n ")
    return (
        open_tag + "\n"
        '              <span class="door-face">\n'
        + "\n".join("                " + line.strip() for line in inner_clean.splitlines() if line.strip())
        + "\n              </span>\n"
        '              <span class="door-back" aria-hidden="true"></span>\n'
        "            " + close_tag
    )

s2 = pattern.sub(repl, s)
io.open(path, "w", encoding="utf-8").write(s2)
print("doors wrapped:", count)
