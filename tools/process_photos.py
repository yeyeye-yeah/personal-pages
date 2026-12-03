# -*- coding: utf-8 -*-
"""
把摄影原图处理成网页用的两档尺寸，并生成 photos.js 元数据。
输入：photo-src/黑白之梦/<系列>/...、photo-src/彩色/...
输出：personal-site-v3/assets/photos/{full,thumb}/<slug>-<nn>.jpg
"""
import json
import os
import re
from pathlib import Path

from PIL import Image, ImageOps

ROOT = Path(r"C:\Users\ye1sn\Documents\deepseek-harness\default-workspace")
SRC = ROOT / "photo-src"
OUT = ROOT / "personal-site-v3" / "assets" / "photos"

# 文件夹名 -> (slug, 显示名, 英文名, 简介, 是否彩色)
SERIES = {
    "1 迷梦": ("mimeng", "迷梦", "Reverie", "雾、光与遮不住的东西。", False),
    "2 颓垣": ("tuiyuan", "颓垣", "Ruins", "旧墙、天窗与仍在生活的人。", False),
    "3 禽兽": ("qinshou", "禽兽", "Creatures", "它们比我更习惯被注视。", False),
    "5 神佛": ("shenfo", "神佛", "Deities", "香火之上，光落下来的方式。", False),
    "6 人 我": ("renwo", "人我", "Others & Self", "人群里，偶然认出自己。", False),
    "彩色": ("xianghuo", "香火", "Incense", "一组彩色的例外：寺院、灯笼与夜。", True),
}

FULL_MAX = 1600
THUMB_MAX = 800
FULL_Q = 82
THUMB_Q = 76


def clean_title(filename: str) -> str:
    stem = os.path.splitext(filename)[0]
    stem = re.sub(r"^\d+\s*", "", stem)          # 去掉序号
    stem = stem.replace("？", "").replace("?", "")
    return stem.strip() or "无题"


def main():
    for sub in ("full", "thumb"):
        (OUT / sub).mkdir(parents=True, exist_ok=True)

    photos = []
    series_list = []

    for folder, (slug, name, en, desc, color) in SERIES.items():
        dir_path = (SRC / folder) if color else (SRC / "黑白之梦" / folder)
        if not dir_path.exists():
            print(f"[skip] {dir_path}")
            continue

        files = sorted(
            [p for p in dir_path.iterdir() if p.suffix.lower() in {".jpg", ".jpeg", ".png"}],
            key=lambda p: int(re.match(r"^(\d+)", p.name).group(1)) if re.match(r"^(\d+)", p.name) else 999,
        )

        count = 0
        for idx, path in enumerate(files, start=1):
            try:
                im = Image.open(path)
                im = ImageOps.exif_transpose(im).convert("RGB")
            except Exception as exc:  # noqa: BLE001
                print(f"[fail] {path.name}: {exc}")
                continue

            w, h = im.size
            base = f"{slug}-{idx:02d}"

            full = im.copy()
            full.thumbnail((FULL_MAX, FULL_MAX), Image.LANCZOS)
            full.save(OUT / "full" / f"{base}.jpg", "JPEG", quality=FULL_Q, optimize=True, progressive=True)

            thumb = im.copy()
            thumb.thumbnail((THUMB_MAX, THUMB_MAX), Image.LANCZOS)
            thumb.save(OUT / "thumb" / f"{base}.jpg", "JPEG", quality=THUMB_Q, optimize=True, progressive=True)

            photos.append({
                "slug": slug,
                "series": name,
                "file": base + ".jpg",
                "title": clean_title(path.name),
                "w": w,
                "h": h,
                "color": color,
            })
            count += 1

        series_list.append({
            "slug": slug, "name": name, "en": en, "desc": desc, "count": count, "color": color,
        })
        print(f"{name}: {count} 张")

    payload = {"series": series_list, "photos": photos}
    target = ROOT / "personal-site-v3" / "assets" / "js" / "photos.js"
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(
        "/* 由 process_photos.py 生成，请勿手工编辑 */\nwindow.PHOTOS = "
        + json.dumps(payload, ensure_ascii=False, indent=2)
        + ";\n",
        encoding="utf-8",
    )

    total = sum(p.stat().st_size for p in OUT.rglob("*.jpg"))
    print(f"\n共 {len(photos)} 张，输出 {total/1024/1024:.1f} MB")
    print(f"元数据：{target}")


if __name__ == "__main__":
    main()
