# 架构说明

这份文档给维护者看：代码按什么分层、依赖朝哪个方向、加新东西时该改哪一层。产品用法和安装步骤见根目录的 [README](../README.md)。

## 一句话结构

DSH 的 `turnOutline` 投影 → 适配器 → 纯图模型 → 分支/会话附加 → 纯布局 → React 画布；Host 半侧只负责分支关系的 JSON 持久化。

## 目录与职责

```
index.js                     Host 半侧：注册 `/knowledge-network-branches`，把分支关系写入 `$DSH_HOME/knowledge-network/branches.json`；没有 webServer 时静默不注册。
client.js                    由 scripts/build-client.mjs 生成的浏览器产物（不提交，构建后出现）。
src/client/
  index.jsx                  浏览器入口：接住 loader，拿到 React，创建插件。
  plugin.jsx                 唯一的接线层：注册 locale、tab 类型、tab 正文、标题栏按钮。
  constants.js               包名、tab kind、tab 类型 id。
  runtime.js                 React 绑定与 JSX 工厂（Client 包不能直接 import React）。
  i18n/                      命名空间字典、useT()、useLocaleRevision()（随语言切换实时更新）。
  domain/
    graph.js                 纯图模型：节点、边、根、邻居；不依赖 React/DSH。
    branches.js              纯分支记录、子节点挂载与折叠。
    session-graph.js         纯会话总览：工作区会话 + 分支 + 子 agent 父指针。
    export.js                纯 Markdown / SVG 导出。
    layout.js                纯布局：分层、两列网格、边路径、手动偏移重排、内容包围盒。
    search.js                纯搜索：标题/回答预览的大小写无关匹配。
    gesture.js               纯手势数学：屏幕↔图坐标、拖动偏移、边缘自动滚动速度。
  adapters/
    turns.js                 DSH `turnOutline` 投影 → 图模型，唯一知道 wire 形状的地方。
  actions/
    turns.js                 定位主对话、开新会话继续话题、从轮次 fork；唯一触碰 Chat DOM 锚点和跨界面导航的地方。
    download.js              浏览器下载：文本、SVG 转 PNG、文件名清理。
  hooks/
    useViewport.js           缩放、平移、适配视图、按会话恢复视口。
    useNodeOffsets.js        手动节点偏移与 localStorage 记忆。
    useBranchLinks.js        分支关系 Host 持久化 + localStorage 缓存 + 离线回退。
    useNetworkActions.js     动作的 pending/error 状态与互斥。
  components/
    NetworkPanel.jsx         面板编排：数据、分支、总览、布局、搜索、导出、快捷键。
    NetworkCanvas.jsx        画布：坐标变换、边、节点、拖拽/平移手势、拖到边缘时的自动滚动、迷你地图。
    NodeCard.jsx             轮次 / 分支 / 会话节点，含进行中/搜索淡化/拖动状态。
    NodeInspector.jsx        选中节点的详情与「定位 / 新会话继续 / 开分支」。
    Toolbar.jsx              缩放、搜索、重置控件与快捷键提示。
    SearchBar.jsx            搜索输入、匹配数与清除/关闭。
    Minimap.jsx              全图缩略、节点状态与当前视口框。
    ExportMenu.jsx           页脚 Markdown / SVG / PNG 导出菜单。
    EmptyState.jsx           无数据状态。
    NetworkIcon.jsx          插件图标。
    OpenNetworkButton.jsx    标题栏打开按钮。
  styles.js                  面板与按钮的 CSS 字符串（只用主题 token，窄面板容器查询）。
tests/                       纯模型、布局、搜索、性能与产物接线测试。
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
3. `actions/` 是唯一跨出面板的地方：读 Chat 的 `data-chat-turn` 锚点、调用 `loadThrough`、创建会话。组件只调用注入的 action 函数。
4. `components/` 不调用 `ctx.*` 服务，只收 props。需要服务时由 `plugin.jsx` 通过工厂闭包注入（例如 `createNetworkPanel(ctx)`）。
5. `plugin.jsx` 是唯一做注册的地方。新增插槽、命令、tab 类型都集中在这里。
6. `runtime.js` 是唯一持有 React 的地方。任何组件文件都不能 `import React from 'react'`，否则浏览器产物会试图打包第二个 React。

## 数据流

```
Host 会话日志
  └─ sessionProjections: turnOutline   (Host 计算，Client 只读)
       └─ useProjection('turnOutline')  (插槽标准 props)
            └─ graphFromTurnOutline()   (adapters/turns.js)
                 └─ createGraph()       (domain/graph.js)
                      └─ attachBranchNodes() (domain/branches.js, 分支子会话)
                           └─ layoutGraph() / layoutGrid() (domain/layout.js)
                                └─ NetworkCanvas / NodeCard

Host 分支 JSON (`$DSH_HOME/knowledge-network/branches.json`)
  └─ GET/POST `/knowledge-network-branches`
       └─ useBranchLinks()   (Host 优先，localStorage 缓存/离线回退)
            └─ childrenOf() / attachBranchNodes()
```

面板不写会话事件。显示内容来自 `turnOutline`；分支关系是插件自己的附属数据，存在 Host JSON 里，不改变会话日志。离线或 `file://` 环境下，分支关系退回 localStorage，并在代码注释与 README 中明确这一边界。

分支记录的存活由两张表决定：Host 会话列表说明会话是否还存在，工作区的 `archivedSessionIds` 说明它是否还出现在侧栏。`splitLinks()` 同时读两者：归档只让节点从图上消失、记录保留（取消归档即恢复），会话真的从列表里消失才删除记录。会话列表首次拉取完成（`phase === 'ready'`）之前不做判定，避免把「还没加载」当成「已删除」。

## 关键设计选择

### 为什么用 `turnOutline`

右侧栏拿不到 Chat 的完整 `ConversationSnapshot`，但每个 Session 作用域插槽都有 `useProjection`。`turnOutline` 是 Host 已经折叠好的整值投影，包含：

- `turn`：轮次号；
- `seq`：该轮 `turn/start` 的事件序号（定位用得上）；fork 时需要的是该轮 `turn/end`，`actions/turns.js` 从 Session 事件窗口里找，找不到才退回 `turn/start`；
- `prompt` / `response`：有界预览。

它比让 Client 自己 fold 原始事件更符合 DSH 的「框架驱动，插件计算」原则，也不需要维护事件游标。

### 为什么图模型不直接等于轮次数组

节点和边是显式对象。当前的适配器生成一条链，但布局、悬停、选中都只认 `node.id` / `edge.from` / `edge.to`。将来要画分支会话，只需要让适配器产出多个根和跨会话的边，画布层不用改。

### 为什么布局是纯函数

`layoutGraph(graph, metrics)` 输入图、输出坐标和边路径。这样：

- 单元测试不需要 DOM；
- 可以整体替换成径向布局、力导向布局或分栏布局；
- 画布只负责 viewport 变换，不参与拓扑计算。

### 为什么拖动不设边界

节点位置是「呈现偏好」，不是布局的一部分：分层/网格只决定初始坐标，手动偏移是相对初始坐标的 `dx/dy`，按会话存 localStorage。旧实现把偏移夹在 `layout.width/height` 里，纵向范围随轮次变长，横向却只有一列宽，用户会觉得「上下能拖、左右拖不动」。

现在画布是无边的：

- 拖动不夹取，节点可以落在自动布局盒之外；偏移为空时 `applyNodeOffsets()` 原样返回布局对象，未拖动过的图完全不额外渲染。
- 拖到画布边缘时用 `requestAnimationFrame` 自动平移视图，并在每帧把节点重新锚到指针的图坐标上，所以一次手势就能把节点送到屏幕外很远的地方。指针离开面板后仍按真实位置决定滚动速度，但锚点用 `clampToRect()` 夹在画布内，节点不会被 `overflow: hidden` 裁到看不见。
- 「图的范围」不再等于 `layout.width/height`：`contentBounds()` 从节点实际坐标求包围盒，适应视图（`useViewport.fit`）、迷你地图和 SVG/PNG 导出都用它取景。没有偏移时包围盒仍等于布局盒，原有行为不变。
- 「重置节点位置」清空偏移后，若自动布局已经不在视野内（视口停在拖远的节点那边），会顺带 fit 回来；否则保留用户当前的缩放和平移。

## 扩展点

### 加一种数据来源

1. 在 `src/client/adapters/` 新建适配器，把来源转成 `createGraph({ id, sessionId, turns })` 需要的形状，或直接构造 `{ nodes, edges, roots }`。
2. 在 `NetworkPanel` 里选择适配器。理想情况下只改一行。
3. 如果来源是新的 Host 投影，先确认它出现在 `Slots.listSubTree` 对应插槽的 `standardProps` 里，或通过 `useProjection` 的 key 读取。

### 加一种节点类型

1. `domain/` 里给节点一个 `kind` 和它需要的字段（当前有 `turn`、`branch`、`session`）。
2. `components/NodeCard.jsx` 按 `kind` 分发文案与样式；`NetworkPanel.selectNode` 按 `kind` 决定打开详情、子会话还是父会话。
3. 布局不需要知道节点类型，只要节点有 `id` 和 `order`。分支/子 agent 的连线只是不同 `edge.kind`，画布统一画路径。

### 换布局

实现一个同签名的布局函数，返回 `{ nodes, edges, width, height }`，其中节点带 `x/y/width/height`，边带 `path`。当前有 `layoutGraph()`（分层）和 `layoutGrid(graph, metrics, columns)`（网格）；`NetworkPanel` 按模式选择，并在切换后重新 fit。

### 加一个操作（例如「从该轮分支」）

1. 在 `plugin.jsx` 里拿到所需 Client 服务（`sessions.fork` / `uiWorkspace` / `conversation` 等），通过闭包或 props 传给组件。
2. 组件只调用传入的回调，不直接访问 `ctx`。
3. 跨会话关系不要只写 localStorage：优先走 Host 路由和 `$DSH_HOME` 下的 JSON；localStorage 只做缓存/离线回退。
4. 切到另一个会话前关闭旧右侧栏 tab，否则 session 作用域的面板会继续显示旧图。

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
- `tests/layout.test.mjs`：单列、分叉、环、尺寸覆盖、手动偏移重排、网格布局、拖出布局范围后的内容包围盒。
- `tests/search.test.mjs`：大小写/空白归一化、标题与回答匹配。
- `tests/gesture.test.mjs`：指针→图坐标换算、拖出布局范围后仍跟随指针、缩放中拖动、边缘滚动速度。
- `tests/branches.test.mjs`：分支记录校验、子节点排序、挂载/折叠、归档/删除后的链接拆分。
- `tests/session-graph.test.mjs`：工作区会话、分支边、子 agent 父指针。
- `tests/export.test.mjs`：Markdown 标题/空值、SVG 转义与边/节点数、拖到布局外的节点也能被导出。
- `tests/performance.test.mjs`：500/1000 轮图的折叠与布局回归。
- `tests/client-wiring.test.mjs`：产物能被 loader 接住，tab 类型/正文/标题栏按钮都注册到正确位置。

UI 的视觉检查要在真实 DSH 页面里完成：打开面板、悬停、选中、缩放并对照截图。没有可用的 DSH Web 实例时，只能验证 JS 语法、清单和插槽注册，不能声称截图层面的结论。

## 已知边界

- 节点文字是 `turnOutline` 的预览（问题 50 字符、回答 120 字符封顶），不是完整消息。
- 回答在 `turn/end` 后才出现在投影里；进行中的最后一轮显示「进行中」，不显示回答草稿。
- 「定位」通过 Chat 的 `data-chat-turn` 锚点完成；它要求主对话当前渲染的是 Chat 视图。切到 Trajectory 等视图时，动作会报告无法定位。
- 分支关系优先存 Host JSON；`file://` 环境没有同源 HTTP 路由时退回 localStorage，此时换浏览器不同步。Host 路由只做同源/跨站头检查，数据只有会话 id 和轮次号。
- 会话总览是会话级：只画会话节点和分支/子 agent 连线，不加载其他会话的轮次。
- 节点耗时/模型/工具数不在 `turnOutline` 里，仍未实现。
- 大图性能用 memo 与 `contain` 保证平移不重渲染行；超过数千节点时仍需要视口裁剪。
- 拖动节点与平移/点击的分界是 3px 阈值；拖动不设边界，节点可以放到自动布局之外，靠近画布边缘会自动平移视图；适应视图、迷你地图、导出按节点实际范围取景。偏移按会话存 localStorage，只影响呈现，不影响会话数据。
- 搜索只匹配 `turnOutline` 的标题/回答预览；要匹配完整正文需要 Host 新投影。
- 分支折叠只隐藏当前会话的分支节点；跨会话折叠未做。
- 归档的分支会话：节点立刻从图上消失，记录保留到取消归档（恢复节点）或会话被彻底删除（连带清记录）。
- 每次安装是复制到 profile；改完代码要重新构建并重新安装，不能只刷新页面。
