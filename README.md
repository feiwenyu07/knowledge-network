<div align="center">

# 🕸️ KnowledgeNetwork

**把一次 DSH 会话，画成一张可缩放的对话网络**

[![License](https://img.shields.io/badge/license-MIT-2ea44f.svg)](LICENSE)
[![CI](https://github.com/feiwenyu07/knowledge-network/actions/workflows/ci.yml/badge.svg)](https://github.com/feiwenyu07/knowledge-network/actions/workflows/ci.yml)
[![DSH](https://img.shields.io/badge/DSH-0.2.2--rc.5-1B4D8F.svg)](https://deepseek.com)
[![Tests](https://img.shields.io/badge/tests-node%3Atest-2ea44f.svg)](tests)
[![Status](https://img.shields.io/badge/status-P1%20in%20progress-orange.svg)](#-路线图)

右侧栏面板 · 每个节点是一轮问答 · 连线表示谁接在谁后面

</div>

---

每次翻聊天记录找「当时到底问了什么」，都要滚很久。KnowledgeNetwork 把会话折叠成一张图：一轮问答一个节点，先后关系自动连成线，缩放、拖拽、点开看细节。

这是一个装在本机的 [DeepSeek Harness](https://deepseek.com)（DSH）桌面端插件，不依赖任何外部服务：数据来自 DSH 已经算好的 `turnOutline` 投影，插件只读，不写会话、不上传。

## ✨ 能做什么

- **右侧栏面板** —— 注册独立的「知识网络」tab，打开后实时读取当前会话的轮次。
- **自动成图** —— 每个已开始的轮次一个节点，相邻轮次自动连边，纵向分层排布。
- **顺手浏览** —— 滚轮缩放、拖拽平移、一键适应视图；悬停高亮相邻节点与连线。
- **点开看细节** —— 点节点展开这一轮的问题与回答预览，再点、按 `Esc` 或点 × 关闭。
- **两个入口** —— 会话标题栏的网络图标，以及右侧栏引导页里的「知识网络」卡片。
- **跟随宿主** —— 中英文案随 DSH 语言切换，颜色全部走宿主主题 token，明暗主题都适配。
- **可维护** —— 图模型、布局、适配器、画布、接线分层，纯逻辑有单元测试。

## 🚧 已知边界

| 能力 | 状态 | 原因 |
| --- | --- | --- |
| 点节点跳回对话中的那一轮 | 未实现 | DSH 当前没有公开的「滚动到某一轮」Client API，靠 DOM 猜测不可靠 |
| 从节点开分支会话 | 未实现（P2） | fork 出的子会话不带持久父指针，需要插件自己的关系存储 |
| 完整消息正文 | 不提供 | 读的是 `turnOutline` 投影：问题 50 字符、回答 120 字符封顶 |
| 流式中的回答 | 不显示 | 投影在 `turn/end` 才提交回答预览 |
| 拖动单个节点改布局 | 未实现 | 布局保持自动、可复现；拖节点与画布平移的冲突留给后续版本 |

## 📦 安装

插件以本地目录形式装进 DSH，不需要发布到 npm。

**前置条件**

- DSH Desktop，能打开「插件」设置页。
- Node.js 与 pnpm（仅从源码构建时需要）。

**构建**

```bash
git clone https://github.com/feiwenyu07/knowledge-network.git
cd knowledge-network
pnpm install
pnpm build:client
```

**装进 DSH**

1. 打开 **设置 → 插件**（Settings → Plugins）。
2. 点 **添加插件**（Add plugin），选择本仓库根目录。
3. 打开任意会话，点标题栏右侧的**网络图标**；或先打开右侧栏，在引导页里点「知识网络」。

> 安装是把当前文件复制到 profile。改完源码要重新 `pnpm build:client`，再在插件页重新安装/更新——只刷新页面不一定能加载新代码。

**验证**

- 插件列表里出现 **Knowledge network / 知识网络**，图标是三个连在一起的圆点。
- 会话标题栏出现网络图标。
- 右侧栏引导页出现「知识网络」卡片。
- 打开面板后，有轮次的会话应该长出节点；没有轮次时显示空状态。

## 🖱️ 使用

| 操作 | 效果 |
| --- | --- |
| 滚轮 | 以光标为中心缩放（0.1%–250%） |
| 按住空白处拖动 | 平移画布 |
| 悬停节点 | 高亮该节点、相邻节点和连线 |
| 点击节点 | 打开详情；点同一节点或另一个节点切换/关闭 |
| `Esc` / 详情右上角 × | 关闭详情 |
| 工具栏 `+` / `−` | 以画布中心缩放 |
| 工具栏适应图标 | 把整张图放进当前画布 |

节点右上角直接标状态：实心成功色圆点 +「已回答」，或空心空闲色圆点 +「无文字」——后者可能是纯工具轮次，也可能这一轮还没结束。

## 🧭 路线图

| 阶段 | 交付物 | 状态 |
| --- | --- | --- |
| **P0 骨架** | 面板出现在右栏，画出当前会话的节点和连线 | ✅ 已完成 |
| **P1 好用** | 缩放拖拽、悬停高亮、节点详情、节点摘要 | 🚧 大部分完成，「点节点跳转」等 DSH 稳定接口 |
| **P2 分支** | 从任意节点开分支会话，自动连回父节点 | ⬜ 未开始，需先定父子关系存储 |

## 🗂️ 项目结构

```
index.js                  Host 半侧（当前为空：数据由 Host 投影送达 Client）
client.js                 构建产物：浏览器端单文件模块，不要手改
src/client/               浏览器端源码
  plugin.jsx              注册 tab、正文、标题栏按钮、locale
  domain/                 纯图模型与纯布局（不碰 React / DSH / DOM）
  adapters/               DSH 投影 → 图模型
  hooks/                  缩放与平移
  components/             面板、画布、节点、详情、工具栏
  i18n/                   中英文案
  styles.js               主题 token 样式
tests/                    纯逻辑与产物接线测试
docs/                     架构说明、协作指南
scripts/                  客户端构建、指南生成、目录页码测量
```

更细的分层规则、依赖方向和扩展方式见 **[docs/architecture.md](docs/architecture.md)**。

## 🛠️ 开发

```bash
pnpm install          # 安装 esbuild
pnpm build:client     # src/client -> client.js
pnpm test             # 构建后跑 node:test
pnpm check            # 构建 + 语法检查 + 全部测试
```

### 🧱 代码约定

- `domain/`、`layout.js` 不依赖 React、Cordis、DSH 或 DOM，可以直接在 Node 里测。
- 只有 `adapters/turns.js` 认识 `turnOutline` 的字段；换数据源只改这一层。
- 组件不直接访问 `ctx`；需要服务时在 `plugin.jsx` 里用闭包注入。
- 组件不 `import React from 'react'`；统一从 `runtime.js` 取 loader 提供的 React。
- UI 文案走 `i18n` 字典；颜色只用 `--dsw-alias-*` / `--dsw-specific-*` token。

### 🧩 扩展点

加数据源、换布局、加节点类型、加一个操作（比如「从该轮分支」）——做法都在 [docs/architecture.md](docs/architecture.md) 的「扩展点」一节。核心一句话：适配器负责把数据变成 `{ nodes, edges, roots }`，布局只认节点的 `id/order`，画布只认坐标和边路径。

## 📚 文档

| 文档 | 给谁看 |
| --- | --- |
| [docs/architecture.md](docs/architecture.md) | 维护者：分层、边界、扩展点 |
| [docs/DSH插件开发协作指南.docx](docs/DSH插件开发协作指南.docx) | 不写代码的人：怎么和 AI 一起把插件做到能用 |

那份指南不是插件使用手册，而是一份协作方法：怎么分工、怎么描述一次故障、怎么把一轮的目标说清楚、怎么控制时间和费用。七套提示词模板和「反馈四要素」换个项目也能用。

**重新生成指南**

```bash
pip install -r requirements.txt
python scripts/build_guide.py        # 默认输出到 docs/

# 目录页码是实测回填的，正文增删后重新测量：
powershell -File scripts/measure-toc-pages.ps1 -Path docs/DSH插件开发协作指南.docx
```

页码写在 `scripts/build_guide.py` 的 `PAGES` 常量里；测量脚本给出 JSON，改完重跑一次即可。

## 🤝 参与

项目还在早期。欢迎开 issue 聊交互设计、图布局算法，或者 DSH 插件接口的可行性；也可以直接说你想在这张图上看到什么。

标了 `good first issue` 的方向通常不用改核心分层：布局参数、文案、节点样式、无障碍细节。

## 📄 许可证

[MIT](LICENSE) © feiwenyu07
