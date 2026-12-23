import test from 'node:test'
import assert from 'node:assert/strict'
import vm from 'node:vm'
import { readFile } from 'node:fs/promises'

const source = await readFile(new URL('../client.js', import.meta.url), 'utf8')

async function mount({ draft = 'Can you also', active = false, stream = '', items = [' update the README'], caret = 100, width = 600, insert = true, delaySeconds = 5, settingsFail = false, enabled = true, predict, route = { provider: '', model: '' } } = {}) {
  let definition, registered, request
  let index = 0
  let refIndex = 0
  const refs = [], windowListeners = new Map()
  const state = [{ mode: draft === '' ? 'next' : 'continue', items, index: 0, stream, active }, { left: 100, top: 10, maxWidth: 400, height: 24 }, 0]
  const effects = [], layouts = [], listeners = new Map(), inserted = []
  const editor = { contains: () => true, getBoundingClientRect: () => ({ width, height: 100 }) }
  const card = { contains: () => true, querySelector: () => editor, getBoundingClientRect: () => ({ left: 0, top: 0, right: width, width, height: 100 }) }
  // Every listener for one document event fires, as in the browser. Effects are
  // not torn down between test rerenders, so handlers are tracked by identity.
  const documentListeners = new Map()
  const listen = (name, fn) => {
    const list = documentListeners.get(name) ?? []
    if (!list.includes(fn)) list.push(fn)
    documentListeners.set(name, list)
    listeners.set(name, (event) => { for (const handler of [...list]) handler(event) })
  }
  const unlisten = (name, fn) => {
    const list = documentListeners.get(name)
    if (list === undefined) return
    const at = list.indexOf(fn)
    if (at >= 0) list.splice(at, 1)
  }
  const document = { activeElement: editor, hidden: false, querySelector: () => card, createRange: () => ({ selectNodeContents() {}, setEnd() {}, toString: () => draft }), addEventListener: listen, removeEventListener: unlisten }
  const window = { localStorage: { getItem: key => (key && !enabled ? 'false' : 'true'), setItem() {} }, __ModuleLoader__: { load: value => { definition = value } }, getSelection: () => ({ rangeCount: 1, getRangeAt: () => ({ collapsed: true, startContainer: {}, startOffset: draft.length, getBoundingClientRect: () => ({ left: caret, top: 10, width: 0, height: 24 }) }) }), getComputedStyle: () => ({ lineHeight: '24px' }), addEventListener: (name, fn) => windowListeners.set(name, fn), removeEventListener() {} }
  const react = { Fragment: 'fragment', createElement: (type, props, ...children) => {
    const element = { type, props, children }
    // React assigns refs before effects; the harness does the same so the
    // overlay can locate the composer card that owns it.
    if (props && props.ref && typeof props.ref === 'object') props.ref.current = element
    if (props && props['data-composer-prediction-anchor'] !== undefined) {
      element.isConnected = true
      element.closest = selector => (selector === '[data-composer-card]' ? card : null)
    }
    return element
  }, useState: (initial) => { const i = index++; if (!(i in state)) state[i] = initial; return [state[i], value => { state[i] = typeof value === 'function' ? value(state[i]) : value }] }, useRef: () => { const i = refIndex++; return (refs[i] ??= { current: null }) }, useCallback: fn => { request = fn; return fn }, useEffect: fn => effects.push(fn), useLayoutEffect: fn => layouts.push(fn), useSyncExternalStore: (_subscribe, read) => read() }
  const timers = [], requests = []
  const fetch = async (path, options) => {
    requests.push({ path, ...options })
    if (path === '/composer-prediction/settings' && settingsFail) return new Response('', { status: 500 })
    if (path === '/composer-prediction/settings') return Response.json({ delaySeconds, ...route })
    if (path === '/composer-prediction/v2' && predict) return predict()
    throw new Error(`Unexpected request to ${path}`)
  }
  vm.runInNewContext(source, { window, document, fetch, AbortController, TextDecoder, ReadableStream,
    requestAnimationFrame: () => 1, cancelAnimationFrame() {},
    setTimeout: (run, delay) => timers.push({ run, delay }), clearTimeout() {},
  })
  const module = definition.factory(id => id === 'react' ? react : { Switch: 'switch' })
  module.apply({ locale: { bind: () => key => key, register() {} }, effect: fn => fn(), slots: { inject: (_name, fn) => fn(), register: (spec, component) => { if (spec.name === 'conversation.input.overlay') registered = component } } })
  // Let the plugin's initial GET publish its settings before rendering the overlay.
  await new Promise(resolve => setImmediate(resolve))
  const inputActions = { captureInsertion: () => ({}), insertText: value => { inserted.push(value); return insert }, setDraft: () => { throw new Error('Must never replace the draft') } }
  const wrapper = registered({ sessionId: 's1', useInput: select => select({ draft }), useSessionStatus: select => select(new Map()), inputActions })
  const tree = wrapper.type(wrapper.props)
  const rerender = () => {
    index = 0
    refIndex = 0
    effects.length = 0
    layouts.length = 0
    return wrapper.type(wrapper.props)
  }
  const setRoute = (value) => { route = value }
  return { state, effects, layouts, listeners, windowListeners, inserted, request, requests, timers, tree, rerender, setRoute }
}

function keyEvent(key, extra = {}) {
  return { key, prevented: false, preventDefault() { this.prevented = true }, stopPropagation() {}, ...extra }
}

test('Tab leaves a streaming preview alone and accepts only final text', async () => {
  const preview = await mount({ active: true, items: [], stream: 'Can you also update the README' })
  for (const effect of preview.effects) effect()
  const early = keyEvent('Tab')
  preview.listeners.get('keydown')(early)
  assert.equal(early.prevented, false)
  assert.deepEqual(preview.inserted, [])
  const ready = await mount()
  for (const effect of ready.effects) effect()
  const tab = keyEvent('Tab')
  ready.listeners.get('keydown')(tab)
  assert.equal(tab.prevented, true)
  assert.deepEqual(ready.inserted, [' update the README'])
})

test('refused insertion never replaces the existing draft', async () => {
  const view = await mount({ insert: false })
  for (const effect of view.effects) effect()
  assert.doesNotThrow(() => view.listeners.get('keydown')(keyEvent('Tab')))
  assert.equal(view.state[0].items.length, 0)
  assert.equal(view.state[1], null)
})

test('ending IME composition re-arms prediction timers even without another draft change', async () => {
  const view = await mount()
  for (const effect of view.effects) effect()
  view.listeners.get('compositionstart')()
  assert.equal(view.state[0].items.length, 0)
  view.listeners.get('compositionend')()
  assert.equal(view.state[2], 1)
})

test('draft continuation falls back to a one-second pause when settings fail to load', async () => {
  const view = await mount({ settingsFail: true, predict: () => Response.json({ suggestions: [] }) })
  for (const effect of view.effects) effect()
  assert.deepEqual(view.timers.map(({ delay }) => delay), [1000])
  view.timers[0].run()
  assert.equal(view.requests.at(-1).path, '/composer-prediction/v2')
})

test('draft continuation waits for the delay returned by the Host', async () => {
  for (const delaySeconds of [5, 12]) {
    const view = await mount({ delaySeconds, predict: () => Response.json({ suggestions: [] }) })
    for (const effect of view.effects) effect()
    assert.deepEqual(view.requests.map(({ path }) => path), ['/composer-prediction/settings'])
    assert.equal(view.requests[0].method ?? 'GET', 'GET')
    assert.deepEqual(view.timers.map(({ delay }) => delay), [delaySeconds * 1000])
    view.timers[0].run()
    assert.equal(view.requests.length, 2)
    assert.equal(view.requests[1].path, '/composer-prediction/v2')
    assert.equal(view.requests[1].method, 'POST')
    assert.deepEqual(JSON.parse(view.requests[1].body), { sessionId: 's1', mode: 'continue', draft: 'Can you also' })
  }
})

test('an empty composer still requests the next message after 600 ms', async () => {
  const view = await mount({ draft: '', delaySeconds: 12, predict: () => Response.json({ suggestions: [] }) })
  for (const effect of view.effects) effect()
  assert.deepEqual(view.timers.map(({ delay }) => delay), [600])
  view.timers[0].run()
  assert.deepEqual(JSON.parse(view.requests[1].body), { sessionId: 's1', mode: 'next', draft: '' })
})

test('right edge hides the ghost instead of moving it over the draft', async () => {
  const edge = await mount({ caret: 590 })
  for (const effect of edge.layouts) effect()
  assert.equal(edge.state[1], null)
  const fits = await mount({ caret: 400 })
  for (const effect of fits.layouts) effect()
  assert.equal(fits.state[1].left, 400)
  assert.equal(fits.state[1].maxWidth, 184)
})

test('a stream ending without done clears the partial ghost', async () => {
  let streamController
  const body = new ReadableStream({ start(controller) { streamController = controller } })
  const view = await mount({ predict: () => new Response(body, { headers: { 'content-type': 'text/event-stream' } }) })
  const pending = view.request('continue', 'Can you also')
  streamController.enqueue(new TextEncoder().encode('data: {"type":"delta","text":"partial text"}\n\n'))
  await new Promise(resolve => setImmediate(resolve))
  assert.equal(view.state[0].stream, 'partial text')
  streamController.close()
  await pending
  assert.equal(view.state[0].active, false)
  assert.equal(view.state[0].stream, '')
  assert.equal(view.state[0].items.length, 0)
})

test('final suggestions have an accessible announcement, previews do not', async () => {
  const { tree: ready } = await mount()
  assert.equal(ready.children[0].props.role, 'status')
  assert.equal(ready.children[0].props['aria-live'], 'polite')
  const { tree: preview } = await mount({ active: true, items: [], stream: 'preview text' })
  assert.equal(preview.children[0].children[0], '')
})

test('the ghost lets a click fall through to the editor underneath', async () => {
  const continuation = (await mount()).tree
  const ghost = continuation.children[1]
  assert.equal(ghost.props['data-composer-prediction'], 'continue')
  assert.equal(ghost.props.style.pointerEvents, 'none')
  const next = (await mount({ draft: '' })).tree
  assert.equal(next.children[1].props.style.pointerEvents, 'none')
})

test('a visible ghost hides the host placeholder it is painted over', async () => {
  const ready = (await mount()).tree
  const rule = ready.children.find((child) => child !== undefined && child !== null && child.type === 'style')
  assert.ok(rule !== undefined, 'the overlay ships the placeholder rule')
  assert.match(
    rule.children[0],
    /\[data-composer-card\]:has\(\[data-composer-prediction\]\) \[data-composer-placeholder\]\{visibility:hidden !important\}/,
  )
  const preview = (await mount({ active: true, items: [], stream: 'preview text' })).tree
  assert.ok(
    preview.children.some((child) => child !== undefined && child !== null && child.type === 'style'),
    'and it rides the streaming preview too',
  )
})

test('both ghosts stack above themed input layers and paint on the theme surface', async () => {
  for (const draft of ['', 'Can you also']) {
    const ghost = (await mount({ draft })).tree.children[1]
    const mode = draft === '' ? 'next' : 'continue'
    assert.equal(ghost.props['data-composer-prediction'], mode)
    assert.equal(ghost.props.style.zIndex, 3, `${mode} ghost sits above the theme's z-index 2 input wrapper`)
    assert.equal(ghost.props.style.background, 'transparent', `${mode} ghost does not paint its own surface`)
  }
})

test('a changed prediction model re-arms the next-message request, the first settings load does not', async () => {
  const view = await mount({ draft: '', predict: () => Response.json({ suggestions: [] }) })
  for (const effect of view.effects) effect()
  assert.equal(view.state[3], 0, 'loading the saved route is not a change')
  view.setRoute({ provider: 'alternate', model: 'quick' })
  view.windowListeners.get('focus')()
  await new Promise(resolve => setImmediate(resolve))
  view.rerender()
  for (const effect of view.effects) effect()
  assert.equal(view.state[3], 1, 'a real route change bumps the revision the next-message timer depends on')
  view.rerender()
  for (const effect of view.effects) effect()
  assert.equal(view.state[3], 1, 'an unchanged route does not bump it again')
})

test('Ctrl+Alt+Enter asks for the continuation without waiting for the pause', async () => {
  const view = await mount({
    draft: 'Can you also',
    delaySeconds: 12,
    predict: () => Response.json({ suggestions: [' update the README'] }),
  })
  for (const effect of view.effects) effect()
  assert.deepEqual(view.timers.map(({ delay }) => delay), [12000])
  const press = keyEvent('Enter', { ctrlKey: true, altKey: true })
  view.listeners.get('keydown')(press)
  assert.equal(press.prevented, true, 'the shortcut owns the key')
  const post = view.requests.find(({ method }) => method === 'POST')
  assert.deepEqual(JSON.parse(post.body), { sessionId: 's1', mode: 'continue', draft: 'Can you also' })
  assert.deepEqual(view.timers.map(({ delay }) => delay), [12000], 'the pause timer is left alone')
})

test('Ctrl+Alt+Enter with an empty composer asks for the next message', async () => {
  const view = await mount({ draft: '', delaySeconds: 12, predict: () => Response.json({ suggestions: ['next'] }) })
  for (const effect of view.effects) effect()
  const press = keyEvent('Enter', { ctrlKey: true, altKey: true })
  view.listeners.get('keydown')(press)
  assert.equal(press.prevented, true)
  assert.deepEqual(JSON.parse(view.requests.at(-1).body), { sessionId: 's1', mode: 'next', draft: '' })
})

test('the Settings switch still turns Ctrl+Alt+Enter off', async () => {
  const view = await mount({
    draft: 'Can you also',
    enabled: false,
    predict: () => Response.json({ suggestions: [] }),
  })
  for (const effect of view.effects) effect()
  const press = keyEvent('Enter', { ctrlKey: true, altKey: true })
  view.listeners.get('keydown')(press)
  assert.equal(press.prevented, false)
  assert.equal(view.requests.filter(({ method }) => method === 'POST').length, 0)
})

test('Cmd+Alt+Enter asks too, for Mac keyboards', async () => {
  const view = await mount({
    draft: 'Can you also',
    delaySeconds: 12,
    predict: () => Response.json({ suggestions: [' update the README'] }),
  })
  for (const effect of view.effects) effect()
  const press = keyEvent('Enter', { metaKey: true, altKey: true })
  view.listeners.get('keydown')(press)
  assert.equal(press.prevented, true, 'the shortcut owns the key')
  const post = view.requests.find(({ method }) => method === 'POST')
  assert.deepEqual(JSON.parse(post.body), { sessionId: 's1', mode: 'continue', draft: 'Can you also' })
})

test('Cmd+Enter without Option stays with the composer', async () => {
  const view = await mount({
    draft: 'Can you also',
    delaySeconds: 12,
    predict: () => Response.json({ suggestions: [] }),
  })
  for (const effect of view.effects) effect()
  const press = keyEvent('Enter', { metaKey: true })
  view.listeners.get('keydown')(press)
  assert.equal(press.prevented, false)
  assert.equal(view.requests.filter(({ method }) => method === 'POST').length, 0)
})
