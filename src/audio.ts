/** A group of sounds with its own volume control. */
export type AudioBus = 'music' | 'effects'
/** The master volume affects both groups. */
export type AudioChannel = AudioBus | 'master'

/** Choose a volume group and whether the clip repeats. */
export interface PlayOptions {
  /** Defaults to effects. Use music for the soundtrack. */
  bus?: AudioBus
  /** Repeat until stopped. Defaults to false. */
  loop?: boolean
}

/** One playback of a sound, independent of other plays of the same clip. */
export interface Voice {
  readonly state: 'playing' | 'paused' | 'stopped'
  /** Keep the current playback position for resume. */
  pause(): void
  /** Continue a paused voice while the audio session is active. */
  resume(): void
  /** End this voice permanently. Call play again to start another. */
  stop(): void
}

/** Owns the audio context, cached sounds and voices for one game. */
export interface AudioSession {
  /** True while the audio context is running and the session is live. */
  readonly active: boolean
  /** Call and await from a click or tap to start or restore browser audio. */
  activate(): Promise<void>
  /** Fetch, decode and cache a clip by URL. Throws before activation. */
  load(url: string): Promise<AudioBuffer>
  /** Start a new voice in an active session. Multiple voices can overlap. */
  play(buffer: AudioBuffer, options?: PlayOptions): Voice
  /** Set a level from 0 to 1 (default 1). Master multiplies each group level. */
  setVolume(channel: AudioChannel, level: number): void
  /** Silence or restore output without pausing playback. */
  setMuted(muted: boolean): void
  /** Stop all playing and paused voices. */
  stopAll(): void
  /** Stop playback, clear clips and close the session. Repeated calls return the same promise. */
  dispose(): Promise<void>
}

/** Create an independent session. Call activate from a click or tap to start audio. */
export function createAudio(): AudioSession {
  let context: AudioContext | undefined
  let gains: Record<AudioChannel, GainNode> | undefined
  let muted = false
  let disposal: Promise<void> | undefined
  const volumes = { master: 1, music: 1, effects: 1 }
  const loads = new Map<string, Promise<AudioBuffer>>()
  const requests = new AbortController()
  const voices = new Set<Voice>()

  function requireLive() {
    if (disposal) throw new Error('This audio session has been disposed')
  }

  function applyVolumes() {
    if (!gains) return
    gains.master.gain.value = muted ? 0 : volumes.master
    gains.music.gain.value = volumes.music
    gains.effects.gain.value = volumes.effects
  }

  function stopAll() {
    for (const voice of voices) voice.stop()
  }

  return {
    get active() { return context?.state === 'running' && !disposal },
    async activate() {
      requireLive()
      if (!context) {
        if (typeof AudioContext !== 'function') throw new Error('Web Audio is unavailable in this browser')
        context = new AudioContext()
        gains = { master: context.createGain(), music: context.createGain(), effects: context.createGain() }
        gains.master.connect(context.destination)
        gains.music.connect(gains.master)
        gains.effects.connect(gains.master)
        applyVolumes()
      }
      if (context.state !== 'running') await context.resume()
      requireLive()
    },
    load(url) {
      requireLive()
      if (typeof url !== 'string' || url.trim() === '') {
        throw new TypeError(`Expected a non-empty audio URL, received ${String(url)}`)
      }
      const current = context
      if (!current) throw new Error('Call activate before loading audio')
      const cached = loads.get(url)
      if (cached) return cached
      const request = (async () => {
        try {
          const response = await fetch(url, { signal: requests.signal })
          if (!response.ok) throw new Error(`HTTP ${response.status}`)
          const buffer = await current.decodeAudioData(await response.arrayBuffer())
          requireLive()
          return buffer
        } catch (error) {
          loads.delete(url)
          throw new Error(`Could not load audio "${url}": ${error instanceof Error ? error.message : String(error)}`,
            { cause: error })
        }
      })()
      loads.set(url, request)
      return request
    },
    play(buffer, options = {}) {
      requireLive()
      if (typeof AudioBuffer !== 'function' || !(buffer instanceof AudioBuffer)) {
        throw new TypeError(`Expected an AudioBuffer, received ${String(buffer)}`)
      }
      if (!options || typeof options !== 'object') {
        throw new TypeError(`Expected playback options, received ${String(options)}`)
      }
      const { bus = 'effects', loop = false } = options
      if (bus !== 'music' && bus !== 'effects') {
        throw new RangeError(`Expected music or effects bus, received ${String(bus)}`)
      }
      if (typeof loop !== 'boolean') throw new TypeError(`Expected a boolean loop setting, received ${String(loop)}`)
      const current = context
      const output = gains?.[bus]
      if (!current || current.state !== 'running' || !output) {
        throw new Error('Activate the audio session from a user gesture before playing')
      }

      let state: Voice['state'] = 'paused'
      let offset = 0
      let startedAt = 0
      let source: AudioBufferSourceNode | undefined

      function disconnect() {
        if (!source) return
        source.onended = null
        source.stop()
        source.disconnect()
        source = undefined
      }

      const voice: Voice = {
        get state() { return state },
        pause() {
          if (state !== 'playing') return
          offset += current.currentTime - startedAt
          if (!loop && offset >= buffer.duration) {
            voice.stop()
            return
          }
          if (loop) offset %= buffer.duration
          disconnect()
          state = 'paused'
        },
        resume() {
          if (state !== 'paused') return
          if (current.state !== 'running') throw new Error('Activate the audio session before resuming playback')
          const next = current.createBufferSource()
          next.buffer = buffer
          next.loop = loop
          next.connect(output)
          next.onended = () => {
            next.disconnect()
            if (source !== next) return
            source = undefined
            state = 'stopped'
            voices.delete(voice)
          }
          startedAt = current.currentTime
          next.start(startedAt, offset)
          source = next
          state = 'playing'
        },
        stop() {
          if (state === 'stopped') return
          disconnect()
          state = 'stopped'
          voices.delete(voice)
        }
      }
      voice.resume()
      voices.add(voice)
      return voice
    },
    setVolume(channel, level) {
      requireLive()
      if (channel !== 'master' && channel !== 'music' && channel !== 'effects') {
        throw new RangeError(`Expected master, music or effects channel, received ${String(channel)}`)
      }
      if (!Number.isFinite(level) || level < 0 || level > 1) {
        throw new RangeError(`Expected a volume from 0 to 1, received ${level}`)
      }
      volumes[channel] = level
      applyVolumes()
    },
    setMuted(value) {
      requireLive()
      if (typeof value !== 'boolean') throw new TypeError(`Expected a boolean mute setting, received ${String(value)}`)
      muted = value
      applyVolumes()
    },
    stopAll,
    dispose() {
      if (disposal) return disposal
      disposal = Promise.resolve().then(async () => {
        requests.abort()
        stopAll()
        loads.clear()
        if (gains) {
          gains.music.disconnect()
          gains.effects.disconnect()
          gains.master.disconnect()
          gains = undefined
        }
        if (context && context.state !== 'closed') await context.close()
        context = undefined
      })
      return disposal
    }
  }
}
