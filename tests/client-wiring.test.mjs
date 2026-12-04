import assert from 'node:assert/strict'
import test from 'node:test'

test('the built Client artifact wires the tab, body, and header control', async () => {
  let loaded = null
  globalThis.window = {
    __ModuleLoader__: {
      load(definition) { loaded = definition },
    },
  }

  await import('../client.js')
  assert.notEqual(loaded, null)
  assert.equal(loaded.id, '@local/knowledge-network')

  const registrations = []
  const effects = []
  let tabDefinition = null
  const ctx = {
    effect(effect, label) {
      effects.push(label)
      return effect()
    },
    locale: {
      register: () => () => {},
      bind: () => (key, params) => `${key}${params === undefined ? '' : `:${JSON.stringify(params)}`}`,
      subscribe: () => () => {},
      getSnapshot: () => ({ active: 'en' }),
    },
    sidebarRightTabs: {
      register(definition) {
        tabDefinition = definition
        return () => {}
      },
    },
    slots: {
      inject(key, callback) {
        assert.ok(key.length > 0)
        return callback()
      },
      register(options, component) {
        registrations.push({ options, component })
        return () => {}
      },
    },
    sidebarRight: { openTab() {} },
  }

  const fakeReact = { createElement: () => null, Fragment: 'Fragment' }
  const plugin = loaded.factory(name => {
    assert.equal(name, 'react')
    return fakeReact
  })

  assert.equal(plugin.name, '@local/knowledge-network')
  assert.deepEqual(plugin.inject, ['slots', 'sidebarRightTabs', 'sidebarRight', 'locale', 'sessions', 'uiWorkspace', 'conversation'])
  plugin.apply(ctx)

  assert.equal(effects.length, 3)
  assert.equal(tabDefinition.id, '@local/knowledge-network')
  assert.equal(tabDefinition.kind, 'knowledge-network')
  assert.equal(tabDefinition.priority, 'extension')
  assert.equal(tabDefinition.keepMounted, true)
  assert.equal(tabDefinition.guide.length, 1)
  assert.equal(tabDefinition.guide[0].id, 'knowledge-network')
  assert.equal(typeof tabDefinition.guide[0].title(), 'string')

  assert.equal(registrations.length, 2)
  const body = registrations.find(entry => entry.options.name === 'sidebar.right.pane.tab')
  assert.equal(body.options.key, tabDefinition.id)
  assert.equal(typeof body.component, 'function')
  const open = registrations.find(entry => entry.options.name === 'conversation.session.header.utilities')
  assert.equal(open.options.id, 'knowledge-network.open')
  assert.equal(typeof open.component, 'function')
})
