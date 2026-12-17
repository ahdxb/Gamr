interface ActionState {
  readonly pressed: boolean
  readonly held: boolean
  readonly released: boolean
}

/** Combine keyboard and pointer controls by action name. */
export interface Input {
  /** Bind a physical key code such as KeyA. Returns a function to unbind it. */
  bindKey(action: string, code: string): () => void
  /** Bind a mouse, pen or touch control. Returns a function to unbind it. */
  bindPointer(action: string, element: HTMLElement): () => void
  /** Call once per game update. Action reads stay stable until the next call. */
  update(): void
  /** True if the action started since the previous update, even for a quick tap. */
  pressed(action: string): boolean
  /** True if any bound control was down at the latest update. */
  held(action: string): boolean
  /** True if the last held control was released since the previous update. */
  released(action: string): boolean
  /** Detach and clear controls. Further bindings throw. Updates remain safe and action reads return false. */
  destroy(): void
}

const idle: ActionState = Object.freeze({ pressed: false, held: false, released: false })

function name(value: string, label: string) {
  if (typeof value !== 'string' || value.trim() === '') {
    throw new TypeError(`Expected a non-empty ${label}, received ${String(value)}`)
  }
}

function element(value: HTMLElement, label: string) {
  const view = value?.ownerDocument?.defaultView
  if (!view || !(value instanceof view.HTMLElement)) {
    throw new TypeError(`Expected an HTML element with a window for ${label}, received ${String(value)}`)
  }
  return view
}

/** Handle keys within keyboardRoot and pointers on explicitly bound elements. */
export function createInput(keyboardRoot: HTMLElement): Input {
  const view = element(keyboardRoot, 'keyboard root')
  const doc = keyboardRoot.ownerDocument
  const listeners = new AbortController()
  const keys = new Map<string, Map<string, object>>()
  const pointers = new Set<{ clear(): void; unbind(): void }>()
  const held = new Map<string, Set<object>>()
  const pressed = new Set<string>()
  const released = new Set<string>()
  let destroyed = false
  let states = new Map<string, ActionState>()

  function state(action: string) {
    name(action, 'action')
    return states.get(action) ?? idle
  }

  function requireLive() {
    if (destroyed) throw new Error('This input controller has been destroyed')
  }

  function press(action: string, source: object) {
    let sources = held.get(action)
    if (!sources) {
      sources = new Set()
      held.set(action, sources)
      pressed.add(action)
    }
    sources.add(source)
  }

  function release(action: string, source: object) {
    const sources = held.get(action)
    if (!sources?.delete(source) || sources.size > 0) return
    held.delete(action)
    released.add(action)
  }

  function clearKeys() {
    for (const bindings of keys.values()) {
      for (const [action, source] of bindings) release(action, source)
    }
  }

  function clearAll() {
    clearKeys()
    for (const pointer of pointers) pointer.clear()
  }

  const options = { signal: listeners.signal }
  keyboardRoot.addEventListener('keydown', event => {
    const bindings = keys.get(event.code)
    if (!bindings || event.defaultPrevented || event.isComposing
      || event.ctrlKey || event.metaKey || event.altKey) return
    if (event.target instanceof view.HTMLElement
      && (event.target.isContentEditable || event.target.closest('input, textarea, select'))) return
    event.preventDefault()
    if (!event.repeat) {
      for (const [action, source] of bindings) press(action, source)
    }
  }, options)
  view.addEventListener('keyup', event => {
    for (const [action, source] of keys.get(event.code) ?? []) release(action, source)
  }, { ...options, capture: true })
  keyboardRoot.addEventListener('focusout', event => {
    if (!(event.relatedTarget instanceof view.Node) || !keyboardRoot.contains(event.relatedTarget)) {
      clearKeys()
    }
  }, options)
  view.addEventListener('blur', clearAll, options)
  doc.addEventListener('visibilitychange', () => {
    if (doc.hidden) clearAll()
  }, options)

  return {
    bindKey(action, code) {
      requireLive()
      name(action, 'action')
      name(code, 'keyboard code')
      let bindings = keys.get(code)
      if (!bindings) {
        bindings = new Map()
        keys.set(code, bindings)
      }
      if (bindings.has(action)) throw new Error(`Action "${action}" is already bound to "${code}"`)
      const source = {}
      bindings.set(action, source)
      return () => {
        // An old unbind callback must leave any later binding intact.
        if (bindings.get(action) !== source) return
        release(action, source)
        bindings.delete(action)
        if (!bindings.size) keys.delete(code)
      }
    },
    bindPointer(action, target) {
      requireLive()
      name(action, 'action')
      element(target, 'pointer control')
      if (target.ownerDocument !== doc) throw new TypeError('Expected pointer control in the keyboard root document')
      const events = new AbortController()
      const active = new Map<number, object>()

      function end(id: number) {
        const source = active.get(id)
        if (!source) return
        active.delete(id)
        release(action, source)
        if (target.hasPointerCapture(id)) target.releasePointerCapture(id)
      }

      const binding = {
        clear() {
          for (const id of active.keys()) end(id)
        },
        unbind() {
          events.abort()
          binding.clear()
          pointers.delete(binding)
        }
      }
      pointers.add(binding)
      const opts = { signal: events.signal }
      target.addEventListener('pointerdown', event => {
        if (event.button !== 0 || active.has(event.pointerId)) return
        // Synthetic events may not belong to an active browser pointer.
        try { target.setPointerCapture(event.pointerId) } catch (error) {
          if (!(error instanceof view.DOMException) || error.name !== 'NotFoundError') throw error
        }
        const source = {}
        active.set(event.pointerId, source)
        press(action, source)
      }, opts)
      for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) {
        target.addEventListener(type, event => end(event.pointerId), opts)
      }
      return binding.unbind
    },
    update() {
      states = new Map()
      for (const action of new Set([...held.keys(), ...pressed, ...released])) {
        states.set(action, {
          pressed: pressed.has(action), held: held.has(action), released: released.has(action)
        })
      }
      pressed.clear()
      released.clear()
    },
    pressed: action => state(action).pressed,
    held: action => state(action).held,
    released: action => state(action).released,
    destroy() {
      if (destroyed) return
      destroyed = true
      listeners.abort()
      for (const pointer of pointers) pointer.unbind()
      keys.clear()
      held.clear()
      states.clear()
      pressed.clear()
      released.clear()
    }
  }
}
