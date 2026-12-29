# WHAY 个人主页 — 设计与实现说明

> 仓库根目录的 `README.md` 由站长自写,本文件只说明页面本身的技术与可改之处。

## 1. 这是什么

一个**纯静态**的个人主页。直接双击 `index.html`(`file://`)即可打开,也可开 GitHub Pages。

页面加载的是单个经典脚本 `assets/js/app.js`(由 `main.js` + `scene.js` + Three.js 打包而来),所以不依赖 ES Module,`file://` 下也能跑。改了 `assets/js/*.js` 后执行 `bash tools/build.sh` 重新打包(需要 Node ≥ 18,首次会自动下载 esbuild)。

```
index.html                 唯一页面
assets/css/style.css       全部样式(含响应式 / 降低动效)
assets/js/app.js           实际加载的打包产物(勿手改)
assets/js/main.js          页面交互源码(预加载、光标、滚动、入场、倾斜、磁性按钮、菜单)
assets/js/scene.js         Three.js 3D 舞台源码(星空 / 彩虹渐变球 / 玻璃体 / 光束)
tools/build.sh             重新打包 app.js
tools/build_fonts.py       重新子集化字体
assets/img/                人物照片(裁剪 / 抠像后)与 favicon
assets/fonts/              HarmonyOS Sans SC 子集(Black / Bold / Medium / Regular,woff2)
vendor/three/              Three.js r188 源(打包用,MIT,见同目录 LICENSE)
docs/                      本说明与预览图
```

## 2. 视觉系统

- **参考**:深海军蓝星空 + 细网格线 + 彩虹渐变球体 + 透射玻璃方块 + 巨型黑体标题 + 角落小标签 UI。
- **色板**:`--bg #050a1e`、`--ink #f4f7ff`;强调色 `--violet #8b5cf6`、`--sky #38bdf8`、`--amber #fbbf24`、`--rose #fb7185`、`--mint #5eead4`;彩虹渐变 `--irid` 用于按钮悬停、预加载 Logo、进度条等。
- **字体**:全站 HarmonyOS Sans SC。标题 / 大字 **Black(900)**,导航与卡片标题 Bold(700),正文 Medium(500),长段落 Regular(400)。四个字重各自子集化为约 52 KB 的 woff2,只包含站点用到的字符 + 基础拉丁与标点。
- **网格叠层**:1px 线、约 14vw 一格、用 `mask-image` 做中心到边缘的淡出。

## 3. 3D 与动效清单

| 效果 | 实现 | 位置 |
|---|---|---|
| 星空粒子(2200 颗,移动端 900) | `THREE.Points` + 自定义 shader:闪烁、十字光芒、冷暖微差 | `scene.js` |
| 彩虹渐变球 ×5 | 球体 + fresnel / 三段渐变 shader,随时间呼吸、随鼠标视差、随滚动上浮并压暗 | `scene.js` |
| 玻璃体 | `MeshPhysicalMaterial`:transmission / iridescence / clearcoat,环境贴图由程序生成的渐变天球 + 发光板经 PMREM 得到 | `scene.js` |
| 光束 ×2 | 加法混合 shader 平面,脉冲呼吸 | `scene.js` |
| 相机视差 | 指针位置 lerp 到相机与各物体 | `scene.js` |
| 巨型 WHAY | 逐字入场(位移 + 旋转)、渐变光泽流动 | CSS |
| 预加载 | 百分比计数 + 进度条 + 幕布上掀 | `main.js` |
| 自定义光标 | 圆点 + 圆环,`mix-blend-mode: difference`,悬停放大 | `main.js` |
| 入场动画 | `IntersectionObserver` + `data-reveal` | `main.js` |
| 数字滚动 | `data-count` 缓动计数 | `main.js` |
| 3D 倾斜卡片 | `data-tilt` 透视旋转 | `main.js` |
| 磁性按钮 / 链接 | `data-magnetic` 跟随指针偏移 | `main.js` |
| 跑马灯 ×3 | CSS `@keyframes` 无限滚动 | CSS |
| 浮动照片图块 | 视差 + 悬停放大 + 玻璃边框 | CSS + `main.js` |
| 顶部进度条 / 章节指示 / 实时时钟 | 滚动比例 + `Asia/Shanghai` 时区 | `main.js` |

所有动效在 `prefers-reduced-motion: reduce` 下关闭;WebGL 不可用时自动退回 CSS 渐变背景。

## 4. 照片处理

| 源图 | 处理 | 产物 |
|---|---|---|
| 牛仔外套(灰绿背景) | 裁掉上下黑边 → BiRefNet 抠像 → 裁到人物包围盒 → 1000 px WebP | `whay-cutout.webp`(关于区块主视觉) |
| 窗边侧影 | 缩放 720 px / 1280×1540 | `tile-window.webp`、`shot-window.webp` |
| 贝雷帽自拍 | 裁掉上下黑边(430–1490 行) | `tile-selfie.webp`、`shot-selfie.webp` |

抠像在本机 ComfyUI 用 `LoadBackgroundRemovalModel` + `RemoveBackground`(BiRefNet_HR-matting,1024)完成;遮罩再由 PIL 合成到 alpha 通道。

## 5. 如何修改

- **改文案**:全部在 `index.html`,每个区块都有注释 `<!-- ============ XXX ============ -->`。
- **改色板 / 间距**:改 `style.css` 顶部的 `:root` 变量即可。
- **改 3D 物体**:`scene.js` 里的 `orbDefs` 数组(颜色 a/b/c、半径 r、位置 p、视差深度 depth),删一行就少一个球。
- **改字体内容后**:若新增了站点里原本没有的汉字,需要重新子集化字体,否则该字会回退到系统字体。命令:`python3 tools/build_fonts.py`(在仓库根目录,需要 fontTools + brotli;默认读本机字体路径,可改脚本顶部 `SOURCES`)。
- **性能**:移动端自动降到 1.25 像素比、900 颗星;标签页隐藏时停止渲染。

## 6. 许可

- 字体:HarmonyOS Sans SC(华为,免费商用授权)。
- Three.js:MIT。
- 页面代码与照片:版权归 WHAY 所有。
