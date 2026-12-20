// Spatialized Malaysian Monsoon & Sky Lab Web Audio Engine:
// Warm EQ + DynamicsCompressor limiter + wind/rain reactive bed + panned thunder echoes.
export class Soundscape {
  private context?: AudioContext
  private output?: GainNode
  private windGain?: GainNode
  private windFilter?: BiquadFilterNode
  private windPan?: StereoPannerNode
  private noise?: AudioBuffer
  private chord = 0
  private timer = 0
  private volume = 0.74
  enabled = false

  async toggle() {
    if (!this.context) {
      this.context = new AudioContext()
      const ctx = this.context

      this.output = ctx.createGain()
      this.output.gain.value = 0

      const lowWarm = ctx.createBiquadFilter()
      lowWarm.type = 'lowshelf'
      lowWarm.frequency.value = 140
      lowWarm.gain.value = 2.4

      const limiter = ctx.createDynamicsCompressor()
      limiter.threshold.value = -15
      limiter.knee.value = 14
      limiter.ratio.value = 4.5

      this.output.connect(lowWarm).connect(limiter).connect(ctx.destination)

      this.noise = ctx.createBuffer(2, ctx.sampleRate * 6, ctx.sampleRate)
      for (let c = 0; c < 2; c++) {
        const data = this.noise.getChannelData(c)
        for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
      }

      // Soft filtered tropical rain-on-zinc-roof bed
      for (const hz of [680, 5200]) {
        const src = ctx.createBufferSource(),
          filter = ctx.createBiquadFilter(),
          gain = ctx.createGain()
        src.buffer = this.noise
        src.loop = true
        filter.type = 'bandpass'
        filter.frequency.value = hz
        filter.Q.value = 0.56
        gain.gain.value = hz === 680 ? 0.095 : 0.028
        src.connect(filter).connect(gain).connect(this.output)
        src.start()
      }

      // Spatial altitude wind bed reactive to Wind slider, camera yaw & Fly-through speed
      const wSrc = ctx.createBufferSource()
      wSrc.buffer = this.noise
      wSrc.loop = true
      this.windFilter = ctx.createBiquadFilter()
      this.windFilter.type = 'bandpass'
      this.windFilter.frequency.value = 280
      this.windFilter.Q.value = 1.4
      this.windGain = ctx.createGain()
      this.windGain.gain.value = 0.045
      if (ctx.createStereoPanner) {
        this.windPan = ctx.createStereoPanner()
        wSrc.connect(this.windFilter).connect(this.windGain).connect(this.windPan).connect(this.output)
      } else {
        wSrc.connect(this.windFilter).connect(this.windGain).connect(this.output)
      }
      wSrc.start()
    }
    await this.context.resume()
    this.enabled = !this.enabled
    this.output!.gain.setTargetAtTime(this.enabled ? this.volume : 0, this.context.currentTime, 0.16)
    if (this.enabled) this.pad()
    else {
      clearTimeout(this.timer)
      this.timer = window.setTimeout(() => {
        if (!this.enabled) void this.context?.suspend()
      }, 900)
    }
    return this.enabled
  }

  setVolume(vol: number) {
    this.volume = Math.max(0, Math.min(1, vol))
    if (this.output && this.context && this.enabled) {
      this.output.gain.setTargetAtTime(this.volume, this.context.currentTime, 0.04)
    }
  }

  duck(hidden: boolean) {
    if (!this.output || !this.context) return
    this.output.gain.setTargetAtTime(!hidden && this.enabled ? this.volume : 0, this.context.currentTime, 0.06)
  }

  updateSpatial(windSpeed: number, yaw: number, flyBoost: number) {
    if (!this.enabled || !this.context || !this.windFilter || !this.windGain) return
    const now = this.context.currentTime
    const norm = Math.min(1, windSpeed / 10)
    this.windFilter.frequency.setTargetAtTime(190 + norm * 480 + flyBoost * 240, now, 0.12)
    this.windGain.gain.setTargetAtTime(0.032 + norm * 0.085 + flyBoost * 0.05, now, 0.12)
    if (this.windPan) {
      this.windPan.pan.setTargetAtTime(Math.sin(yaw) * 0.55, now, 0.12)
    }
  }

  private pad() {
    clearTimeout(this.timer)
    if (!this.enabled || !this.context) return
    const ctx = this.context,
      now = ctx.currentTime
    const notes = [
      [41, 48, 52, 57, 60],
      [40, 47, 55, 59, 62],
      [38, 45, 53, 57, 60],
      [36, 43, 52, 55, 59],
    ][this.chord++ % 4]
    for (const note of notes) {
      const wave = ctx.createOscillator(),
        gain = ctx.createGain()
      wave.type = 'sine'
      wave.frequency.value = 440 * 2 ** ((note - 69) / 12)
      wave.detune.value = Math.random() * 8 - 4
      gain.gain.setValueAtTime(0.0001, now)
      gain.gain.linearRampToValueAtTime(note < 46 ? 0.068 : 0.028, now + 2 + Math.random())
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 10)
      wave.connect(gain).connect(this.output!)
      wave.start(now)
      wave.stop(now + 10.05)
    }
    if (this.chord % 3 === 0) this.thunder((Math.random() - 0.5) * 0.7)
    this.timer = window.setTimeout(() => this.pad(), 6700)
  }

  thunder(pan = 0, immediate = false) {
    if (!this.enabled || !this.context || !this.noise) return
    const ctx = this.context,
      now = ctx.currentTime + (immediate ? 0.18 : 0.85)
    const source = ctx.createBufferSource(),
      low = ctx.createBiquadFilter(),
      gain = ctx.createGain()
    source.buffer = this.noise
    low.type = 'lowpass'
    low.frequency.setValueAtTime(immediate ? 240 : 148, now)
    low.frequency.exponentialRampToValueAtTime(44, now + 4.2)
    gain.gain.setValueAtTime(0.0001, now)
    gain.gain.linearRampToValueAtTime(immediate ? 1.65 : 1.35, now + 0.18)
    gain.gain.linearRampToValueAtTime(0.72, now + 0.44)
    gain.gain.linearRampToValueAtTime(1.15, now + 0.65)
    gain.gain.exponentialRampToValueAtTime(0.005, now + 4.8)
    if (ctx.createStereoPanner) {
      const p = ctx.createStereoPanner()
      p.pan.value = Math.max(-0.85, Math.min(0.85, pan))
      source.connect(low).connect(gain).connect(p).connect(this.output!)
    } else {
      source.connect(low).connect(gain).connect(this.output!)
    }
    source.start(now, Math.random())
    source.stop(now + 5)
  }

  discoveryChime() {
    if (!this.enabled || !this.context) return
    const ctx = this.context,
      now = ctx.currentTime
    ;[523.25, 659.25, 783.99, 1046.5].forEach((hz, i) => {
      const osc = ctx.createOscillator(),
        g = ctx.createGain()
      osc.type = 'sine'
      osc.frequency.value = hz
      g.gain.setValueAtTime(0.0001, now + i * 0.08)
      g.gain.linearRampToValueAtTime(0.075, now + i * 0.08 + 0.02)
      g.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.08 + 1.4)
      osc.connect(g).connect(this.output!)
      osc.start(now + i * 0.08)
      osc.stop(now + i * 0.08 + 1.45)
    })
  }
}
