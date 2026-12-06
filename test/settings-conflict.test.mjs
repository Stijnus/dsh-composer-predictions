import test from 'node:test'
import assert from 'node:assert/strict'
import vm from 'node:vm'
import { readFile } from 'node:fs/promises'

const source = await readFile(new URL('../client.js', import.meta.url), 'utf8')
const CONFLICT_ENDPOINT = '/api/michengai/dsh-codex-ui/composer'

/**
 * Render the Settings section with a minimal hook runtime. The browser half has
 * no exports, so the test loads it through the same module-loader entry the
 * Harness uses and captures the `settings.section` registration.
 */
async function mountSettings({ codexPrediction, enabled = true, codexUiMode = null } = {}) {
  let definition
  let settingsComponent
  const requests = []
  const effects = []
  const state = []
  let index = 0

  const react = {
    Fragment: 'fragment',
    createElement: (type, props, ...children) => ({ type, props, children }),
    useState: (initial) => {
      const at = index++
      if (!(at in state)) state[at] = typeof initial === 'function' ? initial() : initial
      return [state[at], (value) => {
        state[at] = typeof value === 'function' ? value(state[at]) : value
      }]
    },
    useReducer: (reducer, initial) => {
      const at = index++
      if (!(at in state)) state[at] = initial
      return [state[at], (value) => {
        state[at] = reducer(state[at], value)
      }]
    },
    useEffect: (fn) => effects.push(fn),
    useSyncExternalStore: (_subscribe, read) => read(),
  }

  const fetch = async (path) => {
    requests.push(path)
    if (path === '/composer-prediction/settings') {
      return Response.json({ delaySeconds: 5, provider: '', model: '' })
    }
    if (path === '/composer-prediction/models') return Response.json([])
    if (path === CONFLICT_ENDPOINT) {
      if (codexPrediction === null || codexPrediction === undefined) {
        return new Response('', { status: 404 })
      }
      return Response.json({ enabled: true, prediction: codexPrediction })
    }
    throw new Error(`Unexpected request to ${path}`)
  }

  const window = {
    localStorage: {
      getItem: (key) => {
        if (key === 'dsh-composer-predictions.enabled' && !enabled) return 'false'
        if (key === 'codex-ui.composer.prediction' && codexUiMode !== null) return codexUiMode
        return null
      },
      setItem() {},
    },
    __ModuleLoader__: { load: (value) => { definition = value } },
    addEventListener() {},
    removeEventListener() {},
  }

  vm.runInNewContext(source, {
    window,
    document: {},
    fetch,
    AbortController,
    Response,
    ReadableStream,
    TextDecoder,
    requestAnimationFrame: () => 1,
    cancelAnimationFrame() {},
    setTimeout: () => 0,
    clearTimeout() {},
  })

  const module = definition.factory((id) => (id === 'react' ? react : {}))
  module.apply({
    locale: { bind: () => (key) => key, register() {} },
    effect: (fn) => { fn() },
    slots: {
      inject: (_name, fn) => fn(),
      register: (spec, component) => {
        if (spec.name === 'settings.section') settingsComponent = component
        return () => {}
      },
    },
  })
  // Let apply()'s initial settings GET land before the section renders.
  await new Promise((resolve) => setImmediate(resolve))

  return {
    requests,
    render() {
      index = 0
      effects.length = 0
      const element = settingsComponent()
      return element.type(element.props)
    },
    runEffects() {
      for (const fn of effects) fn()
    },
  }
}

function textOf(node) {
  if (node === null || node === undefined || node === false) return ''
  if (typeof node === 'string' || typeof node === 'number') return String(node)
  if (Array.isArray(node)) return node.map(textOf).join('')
  if (typeof node === 'object') return textOf(node.children)
  return ''
}

test('Settings warns when Codex UI predictions are active', async () => {
  const view = await mountSettings({ codexPrediction: true })
  view.render()
  view.runEffects()
  // The probe is cached per page load, even when the section re-renders.
  view.runEffects()
  await new Promise((resolve) => setImmediate(resolve))

  const text = textOf(view.render())
  assert.match(text, /conflictTitle/)
  assert.match(text, /prediction: false/)
  assert.equal(
    view.requests.filter((path) => path === CONFLICT_ENDPOINT).length,
    1,
    'the status route is probed once',
  )
})

test('Settings stays quiet when Codex UI predictions are off or absent', async () => {
  for (const codexPrediction of [false, null]) {
    const view = await mountSettings({ codexPrediction })
    view.render()
    view.runEffects()
    await new Promise((resolve) => setImmediate(resolve))

    const text = textOf(view.render())
    assert.doesNotMatch(text, /conflictTitle/)
    assert.ok(view.requests.includes(CONFLICT_ENDPOINT), 'the absent status route is still probed')
  }
})

test("Settings respects Codex UI's own off switch", async () => {
  const view = await mountSettings({ codexPrediction: true, codexUiMode: 'off' })
  view.render()
  view.runEffects()
  await new Promise((resolve) => setImmediate(resolve))

  assert.doesNotMatch(textOf(view.render()), /conflictTitle/)
  assert.ok(view.requests.includes(CONFLICT_ENDPOINT), 'the host status is still checked')
})

test('Settings does not probe while predictions are switched off', async () => {
  const view = await mountSettings({ codexPrediction: true, enabled: false })
  view.render()
  view.runEffects()
  await new Promise((resolve) => setImmediate(resolve))

  assert.equal(view.requests.includes(CONFLICT_ENDPOINT), false)
  assert.doesNotMatch(textOf(view.render()), /conflictTitle/)
})
