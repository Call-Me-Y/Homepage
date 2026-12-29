#!/bin/bash
# 把 assets/js/main.js(+ scene.js + vendor/three)打成单个经典脚本 assets/js/app.js,
# 这样直接双击 index.html(file://)也能跑 —— ES Module 在 file:// 下会被浏览器拦截。
# 用法: bash tools/build.sh   (需要 node ≥ 18,首次会下载 esbuild)
set -euo pipefail
cd "$(dirname "$0")/.."
npx --yes esbuild@0.28 assets/js/main.js \
  --alias:three=./vendor/three/three.module.min.js \
  --bundle --format=iife --minify --target=es2020 \
  --legal-comments=none --outfile=assets/js/app.js
echo "built assets/js/app.js ($(du -k assets/js/app.js | cut -f1) KB)"
