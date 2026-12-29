#!/usr/bin/env python3
"""把本机 HarmonyOS Sans SC TTF 子集化为 woff2(只含站点用到的字符 + 基础拉丁 / 标点)。
用法: python3 work/build_fonts.py
"""
import re, sys
from pathlib import Path
from fontTools.ttLib import TTFont
from fontTools.subset import Subsetter, Options

PROJ = Path(__file__).resolve().parent.parent
SITE = PROJ / "site"
OUT = SITE / "assets/fonts"
SOURCES = {
    "Black": "/usr/local/share/fonts/harmonyos/HarmonyOS_Sans_SC_Black.ttf",
    "Bold": str(Path.home() / ".local/share/fonts/HarmonyOS_Sans_SC_Bold.ttf"),
    "Medium": str(Path.home() / ".local/share/fonts/HarmonyOS_Sans_SC_Medium.ttf"),
    "Regular": "/usr/local/share/fonts/harmonyos/HarmonyOS_Sans_SC_Regular.ttf",
}
# 基础字符集:ASCII、Latin-1 补充、常用标点、箭头与符号、中文标点
BASE = set(range(0x20, 0x7F)) | set(range(0xA0, 0x100)) | set("–—‘’“”…•·©®™°±×÷→←↑↓↗↘●○◆◇★☆✓✔✕✖")
BASE |= set("，。、；：？！“”‘’（）《》〈〉【】「」『』…—～·")
BASE |= set("〇一二三四五六七八九十百千万亿年月日时分秒周早晚上下午")


def site_chars():
    text = ""
    for p in list(SITE.rglob("*.html")) + list(SITE.rglob("*.js")) + list(SITE.rglob("*.css")) + list(SITE.rglob("*.svg")):
        text += p.read_text(encoding="utf-8", errors="ignore")
    return set(text)


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    chars = {ord(c) if isinstance(c, str) else c for c in BASE} | {ord(c) for c in site_chars() if not c.isspace()}
    unicodes = sorted(chars)
    print(f"目标字符数: {len(unicodes)}")
    for weight, src in SOURCES.items():
        font = TTFont(src)
        cmap = font.getBestCmap()
        missing = [chr(u) for u in unicodes if u not in cmap]
        opts = Options()
        opts.flavor = "woff2"
        opts.layout_features = ["kern", "liga", "calt", "locl", "tnum", "lnum", "ss01"]
        opts.name_IDs = ["*"]
        opts.notdef_outline = True
        opts.hinting = False
        opts.desubroutinize = True
        opts.drop_tables += ["DSIG"]
        sub = Subsetter(options=opts)
        sub.populate(unicodes=unicodes)
        sub.subset(font)
        dst = OUT / f"HarmonyOS_Sans_SC_{weight}.sub.woff2"
        font.flavor = "woff2"
        font.save(dst)
        print(f"{weight:8s} {dst.stat().st_size/1024:7.1f} KB  缺字: {''.join(missing) or '-'}")


if __name__ == "__main__":
    main()
