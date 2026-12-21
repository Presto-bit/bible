#!/usr/bin/env python3
"""圣诞 Hero 壁纸维护说明。

成品 JPG 位于 apps/web/public/daily-wallpapers/nativity-01.jpg … 05.jpg。
每年可重做图后统一裁切：

  magick input.jpg -resize 1280x960^ -gravity center -extent 1280x960 -quality 88 nativity-0N.jpg

公历覆盖见 apps/web/lib/daily_verse_wallpaper.ts · nativityWallpaperFileForChinaDate。
"""
from __future__ import annotations

print(__doc__)