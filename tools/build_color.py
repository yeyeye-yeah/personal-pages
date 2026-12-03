# -*- coding: utf-8 -*-
"""
把彩色作品从《黑白之梦》中拆出来，生成独立的 color.js：
- 已处理的 xianghuo-01..03 复制为 color-01..03
- photo-src/彩色 下的 7 张新图处理为 color-04..10
- 重写 photos.js（只保留 50 张黑白）
"""
import json
import os
import re
from pathlib import Path

from PIL import Image, ImageOps

ROOT = Path(r"C:\Users\ye1sn\Documents\deepseek-harness\default-workspace\personal-site-v3")
PHOTOS_DIR = ROOT / "assets" / "photos"
SRC_COLOR = Path(r"C:\Users\ye1sn\Documents\deepseek-harness\default-workspace\photo-src\彩色")
JS = ROOT / "assets" / "js"

FULL_MAX, THUMB_MAX = 1600, 800
FULL_Q, THUMB_Q = 82, 76

# 新图的标题（按文件名序号）
NEW_TITLES = {
    4: ("夜莲", "Water Lilies at Night"),
    5: ("合欢", "Silk Tree"),
    6: ("黑天鹅", "Black Swan"),
    7: ("蓝睡莲", "Blue Lotus"),
    8: ("搁浅", "Ashore"),
    9: ("窗中黄鹤", "Crane Through a Frame"),
    10: ("夜殿", "Hall at Night"),
}
OLD = {
    1: ("铜炉青霞", "Bronze Censer, Green Haze"),
    2: ("红檐夜色", "Red Eaves at Night"),
    3: ("千灯", "A Thousand Lanterns"),
}
CAPTIONS = {
    1: "香炉、经幡与一束打穿树冠的光。",
    2: "仰角下的重檐，红色被夜压得更重。",
    3: "成串的灯笼把走廊变成一条发光的隧道。",
    4: "夜里只剩几朵莲，浮在几乎全黑的水面上。",
    5: "颗粒很粗，像是隔着一段旧胶片看花。",
    6: "黑天鹅划开水面，光在波纹上碎成一片。",
    7: "两朵睡莲，蓝色比绿色更响。",
    8: "一条搁浅的皮划艇，被水草围住。",
    9: "从屋顶菜园的框架里，看见远处的黄鹤楼。",
    10: "老图书馆的屋顶在夜里亮着，云被压得很低。",
}


def load_photos_js() -> dict:
    text = (JS / "photos.js").read_text(encoding="utf-8")
    body = text.split("window.PHOTOS =", 1)[1].rsplit("};", 1)[0] + "}"
    return json.loads(body)


def save_photos_js(payload: dict) -> None:
    (JS / "photos.js").write_text(
        "/* 由 process_photos.py 生成，请勿手工编辑 */\nwindow.PHOTOS = "
        + json.dumps(payload, ensure_ascii=False, indent=2)
        + ";\n",
        encoding="utf-8",
    )


def main():
    data = load_photos_js()

    # 1. 拆出彩色三条，photos.js 只留黑白
    color_old = [p for p in data["photos"] if p["slug"] == "xianghuo"]
    color_old.sort(key=lambda p: p["file"])
    data["photos"] = [p for p in data["photos"] if p["slug"] != "xianghuo"]
    data["series"] = [s for s in data["series"] if s["slug"] != "xianghuo"]
    save_photos_js(data)
    print(f"photos.js 保留 {len(data['photos'])} 张黑白，{len(data['series'])} 个系列")

    # 2. 老的彩色文件改名为 color-01..03
    entries = []
    for i, p in enumerate(color_old, start=1):
        title, en = OLD[i]
        new_file = f"color-{i:02d}.jpg"
        for sub in ("full", "thumb"):
            src = PHOTOS_DIR / sub / p["file"]
            dst = PHOTOS_DIR / sub / new_file
            if src.exists():
                dst.write_bytes(src.read_bytes())
                os.remove(src)
        entries.append({
            "title": title, "en": en, "file": new_file,
            "caption": CAPTIONS[i], "w": p["w"], "h": p["h"],
        })

    # 3. 处理新图
    files = sorted(
        [p for p in SRC_COLOR.iterdir() if p.suffix.lower() in {".jpg", ".jpeg", ".png"}],
        key=lambda p: int(re.match(r"^(\d+)", p.name).group(1)),
    )
    for path in files:
        n = int(re.match(r"^(\d+)", path.name).group(1))
        if n < 4:
            continue
        im = ImageOps.exif_transpose(Image.open(path)).convert("RGB")
        w, h = im.size
        name = f"color-{n:02d}.jpg"

        full = im.copy()
        full.thumbnail((FULL_MAX, FULL_MAX), Image.LANCZOS)
        full.save(PHOTOS_DIR / "full" / name, "JPEG", quality=FULL_Q, optimize=True, progressive=True)

        thumb = im.copy()
        thumb.thumbnail((THUMB_MAX, THUMB_MAX), Image.LANCZOS)
        thumb.save(PHOTOS_DIR / "thumb" / name, "JPEG", quality=THUMB_Q, optimize=True, progressive=True)

        title, en = NEW_TITLES[n]
        entries.append({
            "title": title, "en": en, "file": name,
            "caption": CAPTIONS[n], "w": w, "h": h,
        })
        print(f"  + {name}  {title}  {w}x{h}")

    entries.sort(key=lambda e: e["file"])
    payload = {
        "intro": "与《黑白之梦》分开的一组彩色习作。拍的都是水、花、动物和夜里的建筑——颜色在这里不是修饰，而是这些照片真正的主体。",
        "photos": entries,
    }
    (JS / "colors.js").write_text(
        "/* 由 build_color.py 生成，请勿手工编辑 */\nwindow.COLORS = "
        + json.dumps(payload, ensure_ascii=False, indent=2)
        + ";\n",
        encoding="utf-8",
    )
    print(f"colors.js 共 {len(entries)} 张")


if __name__ == "__main__":
    main()
