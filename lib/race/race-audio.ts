export class RaceAudio {
  private static instance: RaceAudio
  private context: AudioContext | null = null
  private engine: OscillatorNode | null = null
  private subEngine: OscillatorNode | null = null
  private harmonicEngine: OscillatorNode | null = null
  private engineGain: GainNode | null = null
  private engineFilter: BiquadFilterNode | null = null
  private musicGain: GainNode | null = null
  private scoreTimer: number | null = null
  private beat = 0
  private constructor() {}
  static getInstance() { return (this.instance ??= new RaceAudio()) }

  async enable() {
    this.context ??= new AudioContext()
    await this.context.resume()
    if (!this.engine) {
      this.engine = this.context.createOscillator()
      this.subEngine = this.context.createOscillator()
      this.harmonicEngine = this.context.createOscillator()
      this.engineFilter = this.context.createBiquadFilter()
      this.engineGain = this.context.createGain()
      this.musicGain = this.context.createGain()
      const compressor = this.context.createDynamicsCompressor()
      this.engine.type = 'sawtooth'
      this.subEngine.type = 'triangle'
      this.harmonicEngine.type = 'sawtooth'
      this.engine.frequency.value = 95
      this.subEngine.frequency.value = 47.5
      this.harmonicEngine.frequency.value = 190
      this.engineFilter.type = 'lowpass'
      this.engineFilter.frequency.value = 620
      this.engineGain.gain.value = 0
      this.musicGain.gain.value = 0.28
      const harmonicGain = this.context.createGain()
      harmonicGain.gain.value = 0.25
      this.engine.connect(this.engineFilter)
      this.subEngine.connect(this.engineFilter)
      this.harmonicEngine.connect(harmonicGain)
      harmonicGain.connect(this.engineFilter)
      this.engineFilter.connect(this.engineGain)
      this.engineGain.connect(compressor)
      this.musicGain.connect(compressor)
      compressor.connect(this.context.destination)
      this.engine.start()
      this.subEngine.start()
      this.harmonicEngine.start()
    }
    this.engineGain?.gain.setTargetAtTime(0.055, this.context.currentTime, 0.1)
    this.musicGain?.gain.setTargetAtTime(0.28, this.context.currentTime, 0.3)
    if (this.scoreTimer === null) {
      this.beat = 0
      this.scoreTimer = window.setInterval(() => this.playScoreBeat(), 260)
      this.playScoreBeat()
    }
  }

  disable() {
    if (!this.context) return
    if (this.scoreTimer !== null) window.clearInterval(this.scoreTimer)
    this.scoreTimer = null
    this.engineGain?.gain.setTargetAtTime(0, this.context.currentTime, 0.08)
    this.musicGain?.gain.setTargetAtTime(0, this.context.currentTime, 0.16)
  }

  setEngineSpeed(speed: number, active: boolean, rpm?: number) {
    if (!this.context || !this.engine || !this.subEngine || !this.engineFilter || !this.engineGain) return
    const now = this.context.currentTime
    const normalizedRpm = rpm !== undefined ? Math.max(0.1, Math.min(1, rpm)) : Math.max(0.1, Math.min(1, speed / 340))
    const baseFreq = 82 + normalizedRpm * 285 + (speed / 340) * 65
    this.engine.frequency.setTargetAtTime(baseFreq, now, 0.035)
    this.subEngine.frequency.setTargetAtTime(baseFreq * 0.5, now, 0.04)
    this.harmonicEngine?.frequency.setTargetAtTime(baseFreq * 2.0, now, 0.035)
    this.engineFilter.frequency.setTargetAtTime(320 + normalizedRpm * 2200, now, 0.05)
    this.engineGain.gain.setTargetAtTime(active ? 0.04 + normalizedRpm * 0.035 : 0.008, now, 0.1)
  }

  playShift() {
    if (!this.context || !this.musicGain) return
    const now = this.context.currentTime
    const oscillator = this.context.createOscillator()
    const gain = this.context.createGain()
    oscillator.type = 'triangle'
    oscillator.frequency.setValueAtTime(880, now)
    oscillator.frequency.exponentialRampToValueAtTime(1600, now + 0.045)
    oscillator.frequency.exponentialRampToValueAtTime(500, now + 0.17)
    gain.gain.setValueAtTime(0.045, now)
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.19)
    oscillator.connect(gain)
    gain.connect(this.musicGain)
    oscillator.start(now)
    oscillator.stop(now + 0.2)
  }

  playImpact(intensity: number = 0.5) {
    if (!this.context || !this.musicGain) return
    const now = this.context.currentTime
    const osc = this.context.createOscillator()
    const gain = this.context.createGain()
    const filter = this.context.createBiquadFilter()

    osc.type = 'sawtooth'
    osc.frequency.setValueAtTime(140, now)
    osc.frequency.exponentialRampToValueAtTime(32, now + 0.16)

    filter.type = 'lowpass'
    filter.frequency.setValueAtTime(420, now)
    filter.frequency.exponentialRampToValueAtTime(90, now + 0.16)

    const volume = Math.min(0.28, Math.max(0.08, intensity * 0.22))
    gain.gain.setValueAtTime(volume, now)
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2)

    osc.connect(filter)
    filter.connect(gain)
    gain.connect(this.musicGain)

    osc.start(now)
    osc.stop(now + 0.2)
  }

  playScrape(intensity: number = 0.4) {
    if (!this.context || !this.musicGain) return
    const now = this.context.currentTime
    const duration = 0.14
    const sampleCount = Math.floor(this.context.sampleRate * duration)
    const buffer = this.context.createBuffer(1, sampleCount, this.context.sampleRate)
    const data = buffer.getChannelData(0)
    for (let i = 0; i < sampleCount; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / sampleCount)
    }
    const noise = this.context.createBufferSource()
    noise.buffer = buffer
    const filter = this.context.createBiquadFilter()
    filter.type = 'bandpass'
    filter.frequency.setValueAtTime(1600 + intensity * 1200, now)
    filter.Q.value = 3.2
    const gain = this.context.createGain()
    const volume = Math.min(0.18, Math.max(0.05, intensity * 0.16))
    gain.gain.setValueAtTime(volume, now)
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration)
    noise.connect(filter)
    filter.connect(gain)
    gain.connect(this.musicGain)
    noise.start(now)
    noise.stop(now + duration)
  }

  setSkid(amount: number) {
    if (!this.context || !this.musicGain) return
    const now = this.context.currentTime
    const intensity = Math.max(0, Math.min(amount, 1))
    this.musicGain.gain.setTargetAtTime(0.34 - intensity * 0.12, now, 0.08)
  }

  private playScoreBeat() {
    if (!this.context || !this.musicGain || this.musicGain.gain.value < 0.001) return
    const now = this.context.currentTime
    const scale = [110, 130.81, 164.81, 196, 220, 196, 164.81, 130.81, 98, 130.81, 146.83, 196, 220, 196, 146.83, 130.81]
    const note = this.context.createOscillator()
    const envelope = this.context.createGain()
    note.type = this.beat % 4 === 0 ? 'triangle' : 'sine'
    note.frequency.value = scale[this.beat % scale.length]
    envelope.gain.setValueAtTime(this.beat % 4 === 0 ? 0.09 : 0.045, now)
    envelope.gain.exponentialRampToValueAtTime(0.001, now + 0.24)
    note.connect(envelope)
    envelope.connect(this.musicGain)
    note.start(now)
    note.stop(now + 0.25)
    if (this.beat % 4 === 0) {
      const kick = this.context.createOscillator()
      const kickGain = this.context.createGain()
      kick.type = 'sine'
      kick.frequency.setValueAtTime(130, now)
      kick.frequency.exponentialRampToValueAtTime(42, now + 0.13)
      kickGain.gain.setValueAtTime(0.08, now)
      kickGain.gain.exponentialRampToValueAtTime(0.001, now + 0.15)
      kick.connect(kickGain)
      kickGain.connect(this.musicGain)
      kick.start(now)
      kick.stop(now + 0.16)
    }
    this.beat = (this.beat + 1) % scale.length
  }
}
