# 叶吴承 · 个人网站

多页面静态站点：HTML + CSS + 原生 JavaScript，无构建、无依赖，双击 `index.html` 即可打开。

设计参考 [MUUUUU.ORG](https://muuuuu.org/zh/) 的编辑型排版：纸白底、发丝线分隔、编号索引、极小号大写标签，把注意力留给内容本身。

## 页面结构

| 文件 | 内容 |
| --- | --- |
| `index.html` | 首页：3D 棋盘（模型来自 chess-board-simple，薄荷绿 + 黑抖动渲染，拖动棋子推倒后镜头推近看内容） |
| `about.html` | 完整履历：关于、经历（实习 + 学生工作）、技能、荣誉 |
| `photography/index.html` | 黑白摄影《黑白之梦》，50 张，五个系列，瀑布流 + 灯箱 |
| `photography/color.html` | 彩色作品 10 张（摄影的二级页面），图片随笔 + 吸顶索引 |
| `writing.html` | 文字：公众号推文与工作内容说明 |
| `pages/project-blockout.html` | 项目三：共同声明（内嵌可玩白模） |
| `projects/arknights-analysis.html` | 项目详情：活动周期与二创流量（含 10 张图表） |
| `projects/card-roguelike.html` | 项目详情：人生主题卡牌肉鸽 |

导航由 `config.js` 的 `nav` 统一定义；子目录页用 `<html data-base="../">` 处理相对路径。

## 打开方式

- **直接双击** `index.html`
- **本地服务器（推荐）**：在本文件夹打开终端运行

  ```bash
  python -m http.server 8080
  ```

  然后访问 <http://localhost:8080>。

## 修改内容

文字内容全在 **`assets/js/config.js`**，刷新即可生效。

| 字段 | 内容 |
| --- | --- |
| `meta` / `person` | 站点信息、个人资料、首屏信息表 |
| `nav` | 导航（`href` 支持跨页） |
| `about` / `experience` / `projects` / `skills` / `honors` / `interests` / `contact` | 各区块 |
| `experience` | 按 `[{ group, en, note, items: [...] }]` 分组，首页自动渲染成「实习 / 学生工作」两块 |
| `photography` | 摄影页引导语与彩色专辑入口 |
| `writing` | 文字页：推文列表、工作内容、待补说明 |

摄影与彩色的元数据分别在 `assets/js/photos.js`、`assets/js/colors.js`，**均由脚本生成，不要手改**。

### 更新照片

1. 原图按系列放进 `photo-src/黑白之梦/<系列>/`，彩色放 `photo-src/彩色/`（文件名 `序号 标题.jpg`）。
2. 运行：

   ```bash
   python tools/process_photos.py   # 黑白：生成尺寸 + photos.js
   python tools/build_color.py      # 彩色：生成尺寸 + colors.js
   ```

新系列需要在脚本顶部的 `SERIES`（或 `NEW_TITLES`）里登记。

### 关于手机号

简历里有手机号，但公开网页暴露手机号有被爬取的风险，`showPhone` 默认 `false`。要公开就改成 `true`。

## 交互与细节

- **拖动棋盘**：空白处拖动（或滚轮）平移视角，棋盘无限延伸；拖棋子会把它拿起来、跟随指针，松手吸附到最近的格子（不会打开内容）；单击棋子才会推倒并打开
- **光扫到哪里，哪里的棋子就浮现**（按到光心距离做抖动显形），光移开就隐去；点中的棋子会倒下，镜头飞过去并停在数据面板左侧；再点画面任意处回到主面板
- **深浅色切换**：右下角按钮切换全站主题（`assets/js/theme.js`，localStorage 记忆，3D 场景同步换色），默认浅色
- **3D 棋盘首页**（风格参考 dapan.es）：Three.js 场景，棋盘来自 `chess-board-simple` 的 OBJ LOD0，六枚棋子来自 `Harry_Potter_chess_set_.3mf`（顶点聚类简化后提取成 `assets/models/chess-data.js`）；亮色：黑白棋盘 + 米白棋子，自定义着色器做 8×8 Bayer 抖动与跟随指针的光；六枚棋子按 7 格周期循环复用，棋盘按世界坐标无限延伸；拖动或点击棋子 → 倒下，镜头推近、棋盘压暗虚化，内容面板在正中放大出现；Esc / 点遮罩收起
- **自定义光标**：圆环 + 中心点跟随鼠标（`mix-blend-mode: difference`），悬停可交互元素放大并显示标签；触屏与减少动效环境自动关闭
- 深浅双主题，默认纸白，可切换并记住选择
- 顶栏滚动后浮现发丝线，当前页 / 当前区块高亮
- 履历页经历按「实习 / 学生工作」分组，手风琴展开，同组自动收起
- 摄影页：系列筛选、不裁切瀑布流、灯箱（`←` `→` 翻页、`Esc` 关闭、触屏滑动）
- 彩色页：图片随笔版式交替，吸顶章节索引随滚动高亮，点击放大
- 项目页：真实图表、数据表、关键指标
- 全部图片带 `width` / `height`，加载前即占好位
- 遵循 `prefers-reduced-motion`

## 目录结构

```
个人网站/
├─ index.html            幻灯片首页
├─ about.html            完整履历
├─ photography/
│  ├─ index.html         黑白之梦
│  └─ color.html         彩色（二级页）
├─ writing.html          文字
├─ projects/
│  ├─ arknights-analysis.html
│  └─ card-roguelike.html
├─ assets/
│  ├─ css/style.css      主样式
│  ├─ css/gallery.css    摄影页
│  ├─ css/color.css      彩色页
│  ├─ css/chess.css      棋盘首页\n│  ├─ models/chess-data.js  棋盘几何（脚本生成）\n│  ├─ js/vendor/three.min.js
│  ├─ js/config.js       ★ 文案配置
│  ├─ js/main.js         通用渲染与交互
│  ├─ js/gallery.js      摄影页逻辑
│  ├─ js/color.js        彩色页逻辑
│  ├─ js/chess.js        棋盘交互
│  ├─ js/cursor.js       自定义光标
│  ├─ js/photos.js       黑白照片元数据（生成）
│  ├─ js/colors.js       彩色照片元数据（生成）
│  ├─ img/charts/        项目图表
│  └─ photos/{thumb,full}
├─ tools/                图片处理脚本
└─ README.md
```

## 发布

纯静态，拖到 GitHub Pages / Vercel / Netlify 或上传服务器即可。

















