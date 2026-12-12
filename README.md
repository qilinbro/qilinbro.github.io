# Kirin · 夏日手记

[首页](https://qilinbro.github.io/) · [影集](https://qilinbro.github.io/life/) · [技术手账](https://qilinbro.github.io/blog.html) · [项目手册](https://qilinbro.github.io/projects.html) · [编程统计](https://qilinbro.github.io/dashboard.html) · [创意画廊](https://qilinbro.github.io/gallery/) · [友邻](https://qilinbro.github.io/neighborhood/)

点击首页左下角的太阳、落日或月亮切换时分。点草地会吹起叶片，右下角可隐藏文字看风景，按 Esc 恢复。右上角的声音由浏览器合成，默认静音。主页、手账和影集均可直接打开。编程统计的第三方图表需要联网。

## 预览与迁移

- 在仓库目录运行 `python -m http.server 8000 --bind 127.0.0.1`，打开 http://127.0.0.1:8000/ 预览。无需数据库。
- 运行 `python tools/package-site.py`。将仓库上一级生成的 `Kirin-Summer.zip` 解压到新服务器的网站根目录，保持目录结构与文件名大小写。使用静态站服务，默认文件为 `index.html`。检查 WebP、WebM、MP4、WOFF2 与 JavaScript 的媒体类型，允许视频分段读取。
- 更换正式域名时更新 HTML 中的 canonical、og:url、og:image 和 README 链接，再重新打包。页面内部使用相对路径。GitHub Pages 目前从 main 提供静态文件。

## 更新影集

本地影集工具和本站仓库并排放置。原始素材始终留在仓库之外。

1. 把手机原图放入本机的 `../kirin-live/待上架`，运行 `../kirin-live/更新影集.cmd`。先在本地检查新照片、说明、年月和 Live 循环。
2. 在本仓库执行 `python -X utf8 tools/sync-life.py`，同步网页素材。工具只同步影集需要的文件，保留返回主页的导航。若有清单外的历史文件，会提示人工核对。
3. 检查 `life/index.html`、`git status --short` 和可公开的媒体范围。同步只更新本地文件。确认后再提交发布或重新打包。公开过的内容可能留在 Git 历史中。
4. 首页的三张相纸是从影集中单独精选的，位置在 `index.html` 的 `.prints`，按月归档和最新八张在影集内部自动更新。

## 修改动效

- `summer.css` 与 `js/summer.js` 负责首页排版、签名、项目交互和滚动。手账等页面共用 `style.css` 和 `script.js`。
- `tools/summer-scene.js` 是 Three.js 源码。修改后执行 `npm ci` 和 `npm run build`，提交更新后的 `js/scene.min.js`。普通部署直接使用仓库内已有的浏览器文件。
- 横屏和竖屏各有晴昼、黄昏、星夜三幅插画。Three.js 在透明画布上绘制飞鸟、叶片和光点。离开可视区域或标签页时暂停，减少动态效果或 WebGL 不可用时保留插画及操作。
- Three.js 许可见 `js/Three-LICENSE.txt`，马善政毛笔字体子集许可见 `images/brush-license.txt`。影集字体及动效文件在 `life/vendor/`。
