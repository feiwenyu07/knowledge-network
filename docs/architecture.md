# 架构说明

这份文档给维护者看：代码按什么分层、依赖朝哪个方向、加新东西时该改哪一层。产品用法和安装步骤见根目录的 [README](../README.md)。

## 一句话结构

DSH 的 `turnOutline` 投影 → 适配器 → 纯图模型 → 纯布局 → React 画布；插件入口只负责把这几层接到右侧栏。

## 目录与职责

```
index.js                     Host 半侧。当前不做任何事：数据已经由 Host 投影送到 Client。
client.js                    由 scripts/build-client.mjs 生成的浏览器产物，不手改。
src/client/
  index.jsx                  浏览器入口：接住 loader，拿到 React，创建插件。
  plugin.jsx                 唯一的接线层：注册 locale、tab 类型、tab 正文、标题栏按钮。
  constants.js               包名、tab kind、tab 类型 id。
  runtime.js                 React 绑定与 JSX 工厂（Client 包不能直接 import React）。
  i18n/                      命名空间字典与 useT()（随语言切换实时更新）。
  domain/
    graph.js                 纯图模型：节点、边、根、邻居；不依赖 React/DSH。
    layout.js                纯布局：分层坐标、边路径、尺寸；不依赖 DOM。
  adapters/
    turns.js                 DSH `turnOutline` 投影 → 图模型，唯一知道 wire 形状的地方。
  hooks/
    useViewport.js           缩放、平移、适配视图、滚轮缩放、尺寸观察。
  components/
    NetworkPanel.jsx         面板编排：数据、布局、选中状态、快捷键。
    NetworkCanvas.jsx        画布：坐标变换、边、节点、拖拽与悬停。
    NodeCard.jsx             单个问答节点。
    NodeInspector.jsx        选中节点的详情。
    Toolbar.jsx              计数与缩放控件。
    EmptyState.jsx           无数据状态。
    NetworkIcon.jsx          插件图标。
    OpenNetworkButton.jsx    标题栏打开按钮。
  styles.js                  面板与按钮的 CSS 字符串（只用主题 token）。
tests/                       纯模型、布局和产物接线的单元测试。
docs/                        文档（本文件、协作指南）。
scripts/                     构建与文档生成脚本。
```

## 依赖方向

```
domain  ←  adapters
  ↑         ↑
layout      |
  ↑         |
hooks  ←  components  ←  plugin  ←  index
```

硬规则：

1. `domain/` 和 `layout.js` 不 import React、Cordis、DSH 包，也不读 DOM。它们可以直接用 `node --test` 跑。
2. `adapters/` 是唯一知道 DSH 投影字段名的地方。换数据源只改这一层。
3. `components/` 不调用 `ctx.*` 服务，只收 props。需要服务时由 `plugin.jsx` 通过工厂闭包注入（例如标题栏按钮的 `openTab`）。
4. `plugin.jsx` 是唯一做注册的地方。新增插槽、命令、tab 类型都集中在这里。
5. `runtime.js` 是唯一持有 React 的地方。任何组件文件都不能 `import React from 'react'`，否则浏览器产物会试图打包第二个 React。

## 数据流

```
Host 会话日志
  └─ sessionProjections: turnOutline   (Host 计算，Client 只读)
       └─ useProjection('turnOutline')  (插槽标准 props)
            └─ graphFromTurnOutline()   (adapters/turns.js)
                 └─ createGraph()       (domain/graph.js)
                      └─ layoutGraph()  (domain/layout.js)
                           └─ NetworkCanvas / NodeCard
```

面板不写会话事件，也不持有自己的持久状态。所有显示内容都能从会话日志的投影重建；插件重新加载后自动恢复。

## 关键设计选择

### 为什么用 `turnOutline`

右侧栏拿不到 Chat 的完整 `ConversationSnapshot`，但每个 Session 作用域插槽都有 `useProjection`。`turnOutline` 是 Host 已经折叠好的整值投影，包含：

- `turn`：轮次号；
- `seq`：该轮 `turn/start` 的事件序号（未来做「定位」时用得上）；
- `prompt` / `response`：有界预览。

它比让 Client 自己 fold 原始事件更符合 DSH 的「框架驱动，插件计算」原则，也不需要维护事件游标。

### 为什么图模型不直接等于轮次数组

节点和边是显式对象。当前的适配器生成一条链，但布局、悬停、选中都只认 `node.id` / `edge.from` / `edge.to`。将来要画分支会话，只需要让适配器产出多个根和跨会话的边，画布层不用改。

### 为什么布局是纯函数

`layoutGraph(graph, metrics)` 输入图、输出坐标和边路径。这样：

- 单元测试不需要 DOM；
- 可以整体替换成径向布局、力导向布局或分栏布局；
- 画布只负责 viewport 变换，不参与拓扑计算。

## 扩展点

### 加一种数据来源

1. 在 `src/client/adapters/` 新建适配器，把来源转成 `createGraph({ id, sessionId, turns })` 需要的形状，或直接构造 `{ nodes, edges, roots }`。
2. 在 `NetworkPanel` 里选择适配器。理想情况下只改一行。
3. 如果来源是新的 Host 投影，先确认它出现在 `Slots.listSubTree` 对应插槽的 `standardProps` 里，或通过 `useProjection` 的 key 读取。

### 加一种节点类型

1. `domain/graph.js` 里给节点一个 `kind` 和它需要的字段。
2. `components/` 里加渲染器，在 `NetworkCanvas` 中按 `kind` 分发（当前只有 `turn`）。
3. 布局不需要知道节点类型，只要节点有 `id` 和 `order`。

### 换布局

实现一个同签名的 `layoutGraph(graph, metrics)`，返回 `{ nodes, edges, width, height }`，其中节点带 `x/y/width/height`，边带 `path`。在 `NetworkPanel` 替换 import 即可。

### 加一个操作（例如「从该轮分支」）

1. 在 `plugin.jsx` 里拿到所需 Client 服务（`sessions.fork` / `uiWorkspace` 等），通过闭包或 props 传给组件。
2. 组件只调用传入的回调，不直接访问 `ctx`。
3. 分支的父子关系目前没有可靠的持久来源；不要只靠 `localStorage` 伪造，先把关系记录方案定下来。

## 国际化与主题

- 文案：`src/client/i18n/{zh,en}.js`，通过 `ctx.locale.register` 注册，`useT()` 订阅语言快照。`t('key', { name })` 支持 `{name}` 占位符。
- 颜色：只用 `--dsw-alias-*` / `--dsw-specific-*` 主题 token；字面色只出现在 `icon.svg`。
- 规格：间距、字号、圆角参考右侧栏现有页面（文件树、文档预览）。按钮、焦点环、`prefers-reduced-motion` 都按宿主习惯处理。

## 测试与检查

```bash
pnpm install
pnpm test          # 先构建 client.js，再跑 node:test
pnpm check         # 构建 + node --check + 全部测试
```

覆盖范围：

- `tests/graph.test.mjs`：过滤坏数据、链式边、邻居、空输入。
- `tests/layout.test.mjs`：单列、分叉、环、尺寸覆盖。
- `tests/client-wiring.test.mjs`：产物能被 loader 接住，tab 类型/正文/标题栏按钮都注册到正确位置。

UI 的视觉检查需要在运行中的 DSH 页面完成；没有浏览器控制时只能验证 JS 语法、清单、插槽注册，不能声称截图层面的结论。

## 已知边界

- 节点文字是 `turnOutline` 的预览（问题 50 字符、回答 120 字符封顶），不是完整消息。
- 回答在 `turn/end` 后才出现在投影里；流式中的轮次没有回答预览。
- 目前不提供「跳回对话」：DSH 没有公开的「滚动到某一轮」Client API，硬找 DOM 不可靠。
- 目前不提供分支会话：fork 子会话不携带持久父指针，需要插件自己的关系存储，属于 P2。
- 每次安装是复制到 profile；改完代码要重新构建并重新安装，不能只刷新页面。
