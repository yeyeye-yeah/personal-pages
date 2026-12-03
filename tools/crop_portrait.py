# -*- coding: utf-8 -*-
"""把证件照裁成 4:5 竖构图并输出两档尺寸。"""
import os

from PIL import Image, ImageOps

DEST = r"C:\Users\ye1sn\Documents\deepseek-harness\default-workspace\personal-site-v3\assets\img"
SRC = os.path.join(DEST, "portrait-src.jpg")

im = ImageOps.exif_transpose(Image.open(SRC)).convert("RGB")
w, h = im.size
print("orig", im.size)

ratio = 4 / 5
top = int(h * 0.02)
crop_h = h - top
crop_w = int(crop_h * ratio)
if crop_w > w:
    crop_w = w
    crop_h = int(crop_w / ratio)
left = (w - crop_w) // 2
im2 = im.crop((left, top, left + crop_w, top + crop_h))

for size, name in ((1000, "portrait.jpg"), (480, "portrait-sm.jpg")):
    c = im2.copy()
    c.thumbnail((size, size), Image.LANCZOS)
    out = os.path.join(DEST, name)
    c.save(out, "JPEG", quality=86, optimize=True, progressive=True)
    print(name, c.size, f"{os.path.getsize(out) / 1024:.0f} KB")

os.remove(SRC)
print("done")
