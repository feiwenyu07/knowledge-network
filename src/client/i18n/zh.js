/**
 * Simplified Chinese dictionary for the plugin's Client namespace.
 *
 * Keys mirror `en.js` exactly; the Client locale service consults the active
 * language first and falls back to English per key.
 */
export const zh = {
  'tab.title': '知识网络',
  'guide.description': '把当前会话的问答画成一张网络',
  'open.label': '打开知识网络',
  'open.tooltip': '打开知识网络',
  'panel.stats': '节点 {nodes} · 连线 {edges}',
  'toolbar.zoomIn': '放大',
  'toolbar.zoomOut': '缩小',
  'toolbar.fit': '适应视图',
  'toolbar.zoomLevel': '{percent}%',
  'canvas.label': '对话网络',
  'node.turn': '第 {turn} 轮',
  'node.untitled': '未命名问题',
  'node.noResponse': '未记录文字回答',
  'node.statusAnswered': '已回答',
  'node.statusNoText': '无文字',
  'inspector.title': '第 {turn} 轮',
  'inspector.prompt': '问题',
  'inspector.response': '回答',
  'inspector.noResponse': '这一轮没有记录文字回答。',
  'inspector.close': '关闭详情',
  'empty.title': '还没有轮次',
  'empty.body': '发送一条消息后，本次会话的问答会在这里长成一张网络。',
  'legend.hint': '滚动缩放 · 拖动平移 · 点击节点',
}
