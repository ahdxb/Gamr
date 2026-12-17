const idle = Object.freeze({ pressed: false, held: false, released: false });
function name(value, label) {
    if (typeof value !== 'string' || value.trim() === '') {
        throw new TypeError(`Expected a non-empty ${label}, received ${String(value)}`);
    }
}
function element(value, label) {
    const view = value?.ownerDocument?.defaultView;
    if (!view || !(value instanceof view.HTMLElement)) {
        throw new TypeError(`Expected an HTML element with a window for ${label}, received ${String(value)}`);
    }
    return view;
}
/** Handle keys within keyboardRoot and pointers on explicitly bound elements. */
export function createInput(keyboardRoot) {
    const view = element(keyboardRoot, 'keyboard root');
    const doc = keyboardRoot.ownerDocument;
    const listeners = new AbortController();
    const keys = new Map();
    const pointers = new Set();
    const held = new Map();
    const pressed = new Set();
    const released = new Set();
    let destroyed = false;
    let states = new Map();
    function state(action) {
        name(action, 'action');
        return states.get(action) ?? idle;
    }
    function requireLive() {
        if (destroyed)
            throw new Error('This input controller has been destroyed');
    }
    function press(action, source) {
        let sources = held.get(action);
        if (!sources) {
            sources = new Set();
            held.set(action, sources);
            pressed.add(action);
        }
        sources.add(source);
    }
    function release(action, source) {
        const sources = held.get(action);
        if (!sources?.delete(source) || sources.size > 0)
            return;
        held.delete(action);
        released.add(action);
    }
    function clearKeys() {
        for (const bindings of keys.values()) {
            for (const [action, source] of bindings)
                release(action, source);
        }
    }
    function clearAll() {
        clearKeys();
        for (const pointer of pointers)
            pointer.clear();
    }
    const options = { signal: listeners.signal };
    keyboardRoot.addEventListener('keydown', event => {
        const bindings = keys.get(event.code);
        if (!bindings || event.defaultPrevented || event.isComposing
            || event.ctrlKey || event.metaKey || event.altKey)
            return;
        if (event.target instanceof view.HTMLElement
            && (event.target.isContentEditable || event.target.closest('input, textarea, select')))
            return;
        event.preventDefault();
        if (!event.repeat) {
            for (const [action, source] of bindings)
                press(action, source);
        }
    }, options);
    view.addEventListener('keyup', event => {
        for (const [action, source] of keys.get(event.code) ?? [])
            release(action, source);
    }, { ...options, capture: true });
    keyboardRoot.addEventListener('focusout', event => {
        if (!(event.relatedTarget instanceof view.Node) || !keyboardRoot.contains(event.relatedTarget)) {
            clearKeys();
        }
    }, options);
    view.addEventListener('blur', clearAll, options);
    doc.addEventListener('visibilitychange', () => {
        if (doc.hidden)
            clearAll();
    }, options);
    return {
        bindKey(action, code) {
            requireLive();
            name(action, 'action');
            name(code, 'keyboard code');
            let bindings = keys.get(code);
            if (!bindings) {
                bindings = new Map();
                keys.set(code, bindings);
            }
            if (bindings.has(action))
                throw new Error(`Action "${action}" is already bound to "${code}"`);
            const source = {};
            bindings.set(action, source);
            return () => {
                // An old unbind callback must leave any later binding intact.
                if (bindings.get(action) !== source)
                    return;
                release(action, source);
                bindings.delete(action);
                if (!bindings.size)
                    keys.delete(code);
            };
        },
        bindPointer(action, target) {
            requireLive();
            name(action, 'action');
            element(target, 'pointer control');
            if (target.ownerDocument !== doc)
                throw new TypeError('Expected pointer control in the keyboard root document');
            const events = new AbortController();
            const active = new Map();
            function end(id) {
                const source = active.get(id);
                if (!source)
                    return;
                active.delete(id);
                release(action, source);
                if (target.hasPointerCapture(id))
                    target.releasePointerCapture(id);
            }
            const binding = {
                clear() {
                    for (const id of active.keys())
                        end(id);
                },
                unbind() {
                    events.abort();
                    binding.clear();
                    pointers.delete(binding);
                }
            };
            pointers.add(binding);
            const opts = { signal: events.signal };
            target.addEventListener('pointerdown', event => {
                if (event.button !== 0 || active.has(event.pointerId))
                    return;
                // Synthetic events may not belong to an active browser pointer.
                try {
                    target.setPointerCapture(event.pointerId);
                }
                catch (error) {
                    if (!(error instanceof view.DOMException) || error.name !== 'NotFoundError')
                        throw error;
                }
                const source = {};
                active.set(event.pointerId, source);
                press(action, source);
            }, opts);
            for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
                target.addEventListener(type, event => end(event.pointerId), opts);
            }
            return binding.unbind;
        },
        update() {
            states = new Map();
            for (const action of new Set([...held.keys(), ...pressed, ...released])) {
                states.set(action, {
                    pressed: pressed.has(action), held: held.has(action), released: released.has(action)
                });
            }
            pressed.clear();
            released.clear();
        },
        pressed: action => state(action).pressed,
        held: action => state(action).held,
        released: action => state(action).released,
        destroy() {
            if (destroyed)
                return;
            destroyed = true;
            listeners.abort();
            for (const pointer of pointers)
                pointer.unbind();
            keys.clear();
            held.clear();
            states.clear();
            pressed.clear();
            released.clear();
        }
    };
}
