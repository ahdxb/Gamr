function secondsAtLeastZero(value) {
    if (!Number.isFinite(value) || value < 0) {
        throw new RangeError(`Expected finite, non-negative seconds, received ${value}`);
    }
}
/** Create a clock that runs due timers before each game update. */
export function createClock(options = {}) {
    const { frequency = 60, maxSteps = 5, suspendAfter = 10, onSuspend } = options;
    if (!Number.isFinite(frequency) || frequency <= 0 || !Number.isFinite(1 / frequency)) {
        throw new RangeError(`Expected a positive frequency with a finite step, received ${frequency}`);
    }
    if (!Number.isSafeInteger(maxSteps) || maxSteps <= 0) {
        throw new RangeError(`Expected a positive integer step limit, received ${maxSteps}`);
    }
    if (suspendAfter !== false)
        secondsAtLeastZero(suspendAfter);
    if (onSuspend !== undefined && typeof onSuspend !== 'function') {
        throw new TypeError(`Expected an onSuspend callback, received ${typeof onSuspend}`);
    }
    const step = 1 / frequency;
    let accepted = 0;
    let approvedThrough = 0;
    let rounding = 0;
    let steps = 0;
    let elapsed = 0;
    let delta = 0;
    let paused = false;
    let suspended = false;
    let advancing = false;
    const timers = new Set();
    function schedule(seconds, callback, repeat) {
        secondsAtLeastZero(seconds);
        if (seconds === 0)
            throw new RangeError('Expected a timer delay greater than zero, received 0');
        if (typeof callback !== 'function') {
            throw new TypeError(`Expected a timer callback function, received ${typeof callback}`);
        }
        const due = elapsed + seconds;
        if (!Number.isFinite(due) || due <= elapsed) {
            throw new RangeError(`Timer delay ${seconds} is out of range at elapsed time ${elapsed}`);
        }
        const timer = { start: elapsed, due, interval: repeat ? seconds : 0, cycle: 1, callback };
        timers.add(timer);
        return () => { timers.delete(timer); };
    }
    function fireTimers() {
        // New timers scheduled by a callback first become eligible on the next step.
        const active = [...timers];
        while (true) {
            let next;
            for (const timer of active) {
                if (timers.has(timer) && timer.due - elapsed <= Number.EPSILON * elapsed
                    && (!next || timer.due < next.due))
                    next = timer;
            }
            if (!next)
                return;
            if (next.interval === 0)
                timers.delete(next);
            else {
                const due = next.start + ++next.cycle * next.interval;
                if (due <= next.due) {
                    timers.delete(next);
                    throw new RangeError(`Timer interval ${next.interval} is too small at ${next.due} seconds`);
                }
                next.due = due;
            }
            next.callback();
        }
    }
    return {
        step,
        get elapsed() { return elapsed; },
        get delta() { return delta; },
        get backlog() { return Math.max(0, accepted - elapsed); },
        get paused() { return paused || suspended; },
        get suspended() { return suspended; },
        advance(seconds, update) {
            secondsAtLeastZero(seconds);
            if (typeof update !== 'function') {
                throw new TypeError(`Expected a fixed-step update function, received ${typeof update}`);
            }
            if (advancing)
                throw new Error('Cannot advance a clock from inside its callbacks');
            delta = 0;
            if (paused || suspended)
                return 0;
            const adjusted = seconds - rounding;
            const next = accepted + adjusted;
            const ratio = next * frequency;
            if (!Number.isFinite(next) || ratio >= Number.MAX_SAFE_INTEGER) {
                throw new RangeError(`Accumulated seconds are out of range: ${next}`);
            }
            rounding = (next - accepted) - adjusted;
            accepted = next;
            advancing = true;
            try {
                // Once elapsed reaches the approved time, count the whole remaining queue.
                const unapprovedStart = Math.max(elapsed, approvedThrough);
                if (suspendAfter !== false && accepted > unapprovedStart + suspendAfter) {
                    suspended = true;
                    onSuspend?.(accepted - elapsed);
                    return 0;
                }
                // Snap roundoff at tick boundaries, such as two 60 Hz steps in 1/30 second.
                const nearest = Math.round(ratio);
                const atBoundary = Math.abs(ratio - nearest) <= Number.EPSILON * Math.max(1, ratio);
                const available = Math.floor(atBoundary ? nearest : ratio) - steps;
                let count = 0;
                while (count < available && count < maxSteps && !paused) {
                    count++;
                    elapsed = ++steps / frequency;
                    delta = step;
                    fireTimers();
                    update(step);
                }
                return count;
            }
            finally {
                advancing = false;
                if (paused || suspended)
                    delta = 0;
            }
        },
        pause() {
            paused = true;
            if (!advancing)
                delta = 0;
        },
        resume() {
            if (suspended)
                approvedThrough = accepted;
            paused = false;
            suspended = false;
        },
        after: (seconds, callback) => schedule(seconds, callback, false),
        every: (seconds, callback) => schedule(seconds, callback, true)
    };
}
