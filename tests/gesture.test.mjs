import assert from 'node:assert/strict'
import test from 'node:test'
import {
  canDragNode, clampToRect, EDGE_PAN_SPEED, edgePanSpeed, graphPointAt, offsetForPointerDrag,
} from '../src/client/domain/gesture.js'

test('maps a client point to graph coordinates through the viewport', () => {
  const rect = { left: 40, top: 10 }
  const view = { scale: 2, x: 100, y: -50 }

  const point = graphPointAt(240, 110, rect, view)
  assert.equal(point.x, (240 - 40 - 100) / 2)
  assert.equal(point.y, (110 - 10 + 50) / 2)
})

test('a dragged node tracks the pointer even after the canvas scrolls', () => {
  const rect = { left: 0, top: 0 }
  const layoutX = 24
  const grabClientX = 150
  const grabInsideNode = grabClientX - layoutX
  const start = { dx: 0, dy: 0 }
  const startGraph = graphPointAt(grabClientX, 50, rect, { scale: 1, x: 0, y: 0 })

  // The pointer travels 2500px right while edge scrolling moves the view
  // 2400px in the same direction: the node ends up 4900 graph units away.
  const view = { scale: 1, x: -2400, y: 0 }
  const pointerGraph = graphPointAt(grabClientX + 2500, 50, rect, view)
  const offset = offsetForPointerDrag(start, startGraph, pointerGraph)

  assert.equal(offset.dx, 4900)
  assert.ok(offset.dx > 2500, 'the node travels beyond the pointer delta')
  assert.equal(view.x + (layoutX + offset.dx) * view.scale, grabClientX + 2500 - grabInsideNode)
})

test('the grabbed point stays under the pointer when zoom changes mid-drag', () => {
  const rect = { left: 0, top: 0 }
  const layoutX = 24
  const start = { dx: 0, dy: 0 }
  const startGraph = graphPointAt(150, 50, rect, { scale: 1, x: 0, y: 0 })

  const view = { scale: 2, x: -100, y: 0 }
  const pointerGraph = graphPointAt(650, 50, rect, view)
  const offset = offsetForPointerDrag(start, startGraph, pointerGraph)

  assert.equal(view.x + (layoutX + offset.dx) * view.scale, 650 - (150 - layoutX) * view.scale)
})

test('turns and branch nodes are placeable; overview nodes are not', () => {
  assert.equal(canDragNode({ kind: 'turn' }), true)
  assert.equal(canDragNode({ kind: 'branch' }), true)
  assert.equal(canDragNode({ kind: 'session' }), false)
  assert.equal(canDragNode({}), false)
})

test('clamps a pointer that leaves the canvas so the node stays visible', () => {
  const rect = { left: 40, top: 10, right: 500, bottom: 400 }

  assert.deepEqual(clampToRect(-100, 200, rect), { x: 40, y: 200 })
  assert.deepEqual(clampToRect(900, 900, rect), { x: 500, y: 400 })
  assert.deepEqual(clampToRect(200, 200, rect), { x: 200, y: 200 })
})

test('edge scrolling ramps near a canvas edge and is capped outside it', () => {
  assert.equal(edgePanSpeed(250, 0, 500), 0)
  assert.ok(edgePanSpeed(20, 0, 500) < 0)
  assert.ok(edgePanSpeed(480, 0, 500) > 0)
  assert.ok(edgePanSpeed(30, 0, 500) > edgePanSpeed(10, 0, 500))
  assert.equal(edgePanSpeed(-200, 0, 500), -EDGE_PAN_SPEED)
  assert.equal(edgePanSpeed(900, 0, 500), EDGE_PAN_SPEED)
  assert.equal(edgePanSpeed(0, 0, 30), -EDGE_PAN_SPEED)
  assert.equal(edgePanSpeed(30, 0, 30), EDGE_PAN_SPEED)
})
