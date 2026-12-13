'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Headphones, Pause, Play, Radio, RotateCcw, ShieldAlert, Volume2, VolumeX, Wrench, Zap } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { RaceSimulation, RaceSnapshot, DrivingInput } from '@/lib/race/simulation'
import { RaceObserver, RaceStatus } from '@/lib/race/patterns'

const patterns = [
  ['Singleton', 'Création', 'RaceEventBus : un seul canal d’événements partagé par le jeu.'],
  ['Factory Method', 'Création', 'GrandPrixDriverFactory : construit les 22 pilotes et leurs réglages.'],
  ['Abstract Factory', 'Création', 'GrandPrixTeamFactory : crée voitures et stratégies par écurie.'],
  ['Command', 'Comportement', 'PitStopCommand : transforme une consigne en action de stand.'],
  ['Observer', 'Comportement', 'RaceObserver : transmet les drapeaux et événements à l’interface.'],
  ['State', 'Comportement', 'GreenFlag, Caution, Finished : chaque état change les règles de course.'],
  ['Decorator', 'Structure', 'DRSDecorator et FreshTyresDecorator ajoutent des capacités à la voiture.'],
  ['Composite', 'Structure', 'TeamGarage rassemble plusieurs voitures derrière la même interface.'],
  ['Strategy', 'Comportement', 'La stratégie adapte le rythme et les pneus au scénario de course.'],
]
const statusLabel: Record<RaceStatus, string> = { green: 'DRAPEAU VERT', 'safety-car': 'SAFETY CAR', 'virtual-safety-car': 'VIRTUAL SAFETY CAR', 'red-flag': 'DRAPEAU ROUGE', finished: 'DAMIER' }

class EngineSound {
  private static instance: EngineSound
  private context: AudioContext | null = null
  private oscillator: OscillatorNode | null = null
  private sub: OscillatorNode | null = null
  private gain: GainNode | null = null
  private filter: BiquadFilterNode | null = null
  private constructor() {}
  static getInstance() { return (this.instance ??= new EngineSound()) }
  async enable() {
    this.context ??= new AudioContext()
    await this.context.resume()
    if (!this.oscillator) {
      this.oscillator = this.context.createOscillator(); this.sub = this.context.createOscillator(); this.filter = this.context.createBiquadFilter(); this.gain = this.context.createGain()
      this.oscillator.type = 'sawtooth'; this.sub.type = 'square'; this.filter.type = 'lowpass'; this.gain.gain.value = 0
      this.oscillator.connect(this.filter); this.sub.connect(this.filter); this.filter.connect(this.gain); this.gain.connect(this.context.destination); this.oscillator.start(); this.sub.start()
    }
    this.gain!.gain.setTargetAtTime(0.065, this.context.currentTime, 0.12)
  }
  setSpeed(speed: number, active: boolean) {
    if (!this.context || !this.oscillator || !this.sub || !this.filter || !this.gain) return
    const time = this.context.currentTime
    this.oscillator.frequency.setTargetAtTime(65 + speed * 1.8, time, 0.07)
    this.sub.frequency.setTargetAtTime(33 + speed * 0.9, time, 0.08)
    this.filter.frequency.setTargetAtTime(220 + speed * 6, time, 0.08)
    this.gain.gain.setTargetAtTime(active ? 0.065 : 0.012, time, 0.12)
  }
  mute() { if (this.context && this.gain) this.gain.gain.setTargetAtTime(0, this.context.currentTime, 0.08) }
}

type HeldKeys = { accelerate: boolean; brake: boolean; left: boolean; right: boolean; boost: boolean }
const blankInput: HeldKeys = { accelerate: false, brake: false, left: false, right: false, boost: false }
const trackPoint = (t: number, cx: number, cy: number, rx: number, ry: number) => {
  const angle = t * Math.PI * 2 - Math.PI / 2
  const corner = 1 + Math.sin(3 * angle + 0.8) * 0.075 + Math.sin(5 * angle) * 0.025
  return { x: cx + Math.cos(angle) * rx * corner, y: cy + Math.sin(angle) * ry * corner }
}

export function RaceGame() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const simRef = useRef<RaceSimulation>(RaceSimulation.getInstance())
  const inputRef = useRef<HeldKeys>({ ...blankInput })
  const frameRef = useRef(0)
  const lastTimeRef = useRef(0)
  const observerRef = useRef(new RaceObserver())
  const [snapshot, setSnapshot] = useState<RaceSnapshot>(() => simRef.current.snapshot())
  const [message, setMessage] = useState('La voie est libre. Bonne course, Max.')
  const [showPatterns, setShowPatterns] = useState(true)
  const [soundOn, setSoundOn] = useState(false)
  const [touchPressed, setTouchPressed] = useState('')
  const audioRef = useRef<EngineSound | null>(null)

  const updateFromSimulation = useCallback(() => setSnapshot(simRef.current.snapshot()), [])
  useEffect(() => {
    audioRef.current = EngineSound.getInstance()
    observerRef.current.observe((event) => {
      if (event.message) setMessage(event.message)
      if (event.status) updateFromSimulation()
    })
    return () => observerRef.current.disconnect()
  }, [updateFromSimulation])

  useEffect(() => {
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return
    const resize = () => {
      const rect = canvas.getBoundingClientRect(); const dpr = Math.min(window.devicePixelRatio || 1, 2)
      canvas.width = Math.round(rect.width * dpr); canvas.height = Math.round(rect.height * dpr); ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }
    const observer = new ResizeObserver(resize); observer.observe(canvas); resize()
    const draw = (time: number) => {
      const dt = lastTimeRef.current ? (time - lastTimeRef.current) / 1000 : 0
      lastTimeRef.current = time
      const next = simRef.current.advance(dt, inputRef.current as DrivingInput)
      frameRef.current++
      const width = canvas.clientWidth; const height = canvas.clientHeight; const cx = width * 0.5; const cy = height * 0.5
      const rx = Math.min(width * 0.355, (height - 48) * 0.59); const ry = Math.min(height * 0.34, width * 0.245)
      ctx.clearRect(0, 0, width, height)
      ctx.fillStyle = '#101714'; ctx.fillRect(0, 0, width, height)
      ctx.save(); ctx.globalAlpha = 0.12; ctx.strokeStyle = '#9caa9b'; ctx.lineWidth = 1
      for (let x = -height; x < width + height; x += 23) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x + height, height); ctx.stroke() }
      ctx.restore()
      const path = (inset = 0) => { ctx.beginPath(); for (let i = 0; i <= 220; i++) { const p = trackPoint(i / 220, cx, cy, rx - inset, ry - inset * 0.72); if (!i) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y) } ctx.closePath() }
      path(-43); ctx.strokeStyle = '#bf3030'; ctx.lineWidth = 5; ctx.stroke()
      path(-37); ctx.strokeStyle = '#f0ece4'; ctx.lineWidth = 5; ctx.setLineDash([9, 8]); ctx.stroke(); ctx.setLineDash([])
      path(0); ctx.strokeStyle = '#383c3c'; ctx.lineWidth = 69; ctx.stroke()
      path(0); ctx.strokeStyle = '#545958'; ctx.lineWidth = 1.5; ctx.setLineDash([9, 12]); ctx.stroke(); ctx.setLineDash([])
      path(34); ctx.strokeStyle = '#b93131'; ctx.lineWidth = 4; ctx.setLineDash([9, 7]); ctx.stroke(); ctx.setLineDash([])
      const start = trackPoint(0, cx, cy, rx, ry)
      ctx.save(); ctx.translate(start.x, start.y); ctx.rotate(0); ctx.fillStyle = '#f5f1e8'; ctx.fillRect(-5, -35, 10, 70); ctx.fillStyle = '#17191a'; for (let y = -34; y < 34; y += 10) ctx.fillRect(-5, y, 5, 5); ctx.restore()
      ctx.fillStyle = '#adb5a9'; ctx.font = '700 9px Arial'; ctx.textAlign = 'center'; ctx.fillText('MONACO · 3,337 KM', cx, cy + 4)
      ctx.fillStyle = '#69746b'; ctx.font = '8px Arial'; ctx.fillText('PORT HERCULE', cx, cy + 19)
      const drawCar = (progress: number, lane: number, color: string, player: boolean, number: number) => {
        const p = trackPoint(progress % 1, cx, cy, rx, ry); const ahead = trackPoint((progress % 1) + 0.001, cx, cy, rx, ry)
        const angle = Math.atan2(ahead.y - p.y, ahead.x - p.x); const nx = -Math.sin(angle); const ny = Math.cos(angle)
        const x = p.x + nx * lane * 31; const y = p.y + ny * lane * 31
        ctx.save(); ctx.translate(x, y); ctx.rotate(angle)
        ctx.fillStyle = '#080909'; ctx.fillRect(-10, -12, 5, 9); ctx.fillRect(5, -12, 5, 9); ctx.fillRect(-10, 6, 5, 9); ctx.fillRect(5, 6, 5, 9)
        ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(0, -20); ctx.lineTo(6, -12); ctx.lineTo(7, 8); ctx.lineTo(12, 12); ctx.lineTo(12, 15); ctx.lineTo(-12, 15); ctx.lineTo(-12, 12); ctx.lineTo(-7, 8); ctx.lineTo(-6, -12); ctx.closePath(); ctx.fill()
        ctx.fillStyle = '#f2f1eb'; ctx.fillRect(-2, -17, 4, 9); ctx.fillStyle = '#151719'; ctx.beginPath(); ctx.ellipse(0, -3, 4, 5, 0, 0, Math.PI * 2); ctx.fill()
        if (player) { ctx.shadowColor = '#e10600'; ctx.shadowBlur = 18; ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.4; ctx.stroke() }
        ctx.restore()
        if (player) { ctx.fillStyle = '#fff'; ctx.font = '700 9px Arial'; ctx.textAlign = 'center'; ctx.fillText(`▼ ${number}`, x, y - 27) }
      }
      next.cars.filter((car) => !car.isPlayer).forEach((car) => drawCar(car.progress, car.lane, car.color, false, car.number))
      const player = next.cars.find((car) => car.isPlayer)
      if (player) drawCar(player.progress, player.lane, '#e10600', true, 1)
      ctx.fillStyle = '#0b0d0e'; ctx.fillRect(14, 14, 157, 42); ctx.strokeStyle = '#ffffff20'; ctx.strokeRect(14, 14, 157, 42)
      ctx.fillStyle = '#828a85'; ctx.font = '700 8px Arial'; ctx.textAlign = 'left'; ctx.fillText('ÉTAT DE COURSE', 25, 29)
      ctx.fillStyle = next.status === 'green' ? '#58df8d' : next.status === 'finished' ? '#fff' : '#ffc24d'; ctx.font = '800 10px Arial'; ctx.fillText(statusLabel[next.status], 25, 45)
      ctx.fillStyle = '#0b0d0e'; ctx.fillRect(width - 116, 14, 102, 42); ctx.strokeStyle = '#ffffff20'; ctx.strokeRect(width - 116, 14, 102, 42)
      ctx.fillStyle = '#858d87'; ctx.font = '700 8px Arial'; ctx.fillText('TOUR', width - 103, 29); ctx.fillStyle = '#fff'; ctx.font = '800 17px Arial'; ctx.fillText(`${Math.min(next.lap, 3)} / 3`, width - 103, 47)
      if (Math.abs(next.cars.find((car) => car.isPlayer)?.lane ?? 0) > 0.62) { ctx.fillStyle = '#ffcc59'; ctx.font = '800 11px Arial'; ctx.textAlign = 'center'; ctx.fillText('HORS PISTE · RELÂCHEZ L’ACCÉLÉRATEUR', cx, height - 20) }
      if (frameRef.current % 5 === 0) { setSnapshot(next); audioRef.current?.setSpeed(next.speed, next.running && soundOn) }
      frameRef.current = frameRef.current % 100000
      frameHandle = requestAnimationFrame(draw)
    }
    let frameHandle = requestAnimationFrame(draw)
    return () => { cancelAnimationFrame(frameHandle); observer.disconnect() }
  }, [soundOn])

  useEffect(() => {
    const mapKey = (key: string, value: boolean) => {
      const k = key.toLowerCase()
      if (k === 'arrowup' || k === 'w' || k === 'z') inputRef.current.accelerate = value
      if (k === 'arrowdown' || k === 's') inputRef.current.brake = value
      if (k === 'arrowleft' || k === 'a' || k === 'q') inputRef.current.left = value
      if (k === 'arrowright' || k === 'd') inputRef.current.right = value
      if (k === ' ' || k === 'shift') inputRef.current.boost = value
    }
    const down = (event: KeyboardEvent) => { if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(event.key)) event.preventDefault(); mapKey(event.key, true) }
    const up = (event: KeyboardEvent) => mapKey(event.key, false)
    const blur = () => { inputRef.current = { ...blankInput } }
    window.addEventListener('keydown', down); window.addEventListener('keyup', up); window.addEventListener('blur', blur)
    return () => { window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); window.removeEventListener('blur', blur) }
  }, [])

  const start = () => { simRef.current.start(); updateFromSimulation() }
  const pause = () => { simRef.current.pause(); updateFromSimulation(); inputRef.current = { ...blankInput } }
  const reset = () => { simRef.current.reset(); updateFromSimulation(); setMessage('Grille de départ · trois tours pour gagner.'); inputRef.current = { ...blankInput } }
  const setStatus = (status: RaceStatus) => { simRef.current.setStatus(status); updateFromSimulation() }
  const pitStop = () => { if (simRef.current.pitStop()) updateFromSimulation() }
  const toggleSound = async () => { if (!soundOn) { await audioRef.current?.enable(); setSoundOn(true) } else { audioRef.current?.mute(); setSoundOn(false) } }
  const driveKey = (key: keyof HeldKeys, value: boolean) => { inputRef.current[key] = value; setTouchPressed(value ? key : '') }
  const player = snapshot.cars.find((car) => car.isPlayer)
  const pace = player ? player.name : 'Ari Laurent'

  return <main className="game-shell">
    <header className="game-header"><a className="game-brand" href="#game"><span className="brand-mark">A</span>APEX<span className="brand-muted"> / GP</span></a><div className="game-event"><span className="live-dot"/>MODE CARRIÈRE <span className="event-separator">/</span> RIVIERA GP · 3 TOURS</div><div className="game-header-actions"><span className="driver-tag">PILOTE <b>{pace}</b></span><button className="game-audio-button" onClick={toggleSound} aria-label={soundOn ? 'Désactiver le son moteur' : 'Activer le son moteur'}>{soundOn ? <Volume2/> : <VolumeX/>}</button></div></header>
    <div className="game-layout"><section className="game-main"><div className="game-titlebar"><div><span className="game-eyebrow">CHAMPIONNAT DU MONDE · SAISON 2025</span><h1>GRAND PRIX <em>RIVIERA GP</em></h1></div><div className="game-round">08<span> / 24</span></div></div>
      <div className="track-frame"><canvas ref={canvasRef} className="race-canvas" aria-label="Circuit Riviera GP vu du dessus, votre voiture est rouge et les voitures adverses sont affichées sur le circuit." role="img"/>{!snapshot.running && !snapshot.finished && <div className="race-start-overlay"><div className="starting-lights"><i/><i/><i/><i/><i/></div><span className="game-eyebrow">{snapshot.speed > 0 ? 'COURSE EN PAUSE' : 'VOTRE MONOPLACE EST PRÊTE'}</span><h2>{snapshot.speed > 0 ? 'Reprenez la course.' : 'À vous de jouer.'}</h2><p>Pilotez votre monoplace, dépassez les rivaux et franchissez le damier en premier.</p><Button className="green-flag-button" onClick={start}><Play/> {snapshot.speed > 0 ? 'REPRENDRE LA COURSE' : 'PRENDRE LE DÉPART'}</Button></div>}{snapshot.finished && <div className="race-finish-overlay"><span className="game-eyebrow">DRAPEAU À DAMIER</span><h2>{snapshot.position === 1 ? 'VICTOIRE !' : `P${snapshot.position} À L’ARRIVÉE`}</h2><p>{snapshot.position === 1 ? 'Vous remportez la course Riviera GP.' : 'La course est terminée. Prêt pour une revanche ?'}</p><Button className="green-flag-button" onClick={reset}><RotateCcw/> NOUVELLE COURSE</Button></div>}</div>
      <div className="hud-row"><div className="speed-hud"><span className="game-eyebrow">VITESSE</span><strong>{snapshot.speed}<small> km/h</small></strong><div className="speed-meter"><i style={{ width: `${Math.min(snapshot.speed / 3.45, 100)}%` }}/></div></div><div className="gear-hud"><span className="game-eyebrow">RAPPORT</span><strong>{snapshot.speed < 20 ? 'N' : Math.min(8, Math.floor(snapshot.speed / 43) + 1)}</strong></div><div className="position-hud"><span className="game-eyebrow">POSITION</span><strong>P{String(snapshot.position).padStart(2, '0')}<small> / 22</small></strong></div><div className="boost-hud"><span className="game-eyebrow"><Zap/> DÉPASSEMENT</span><div className="boost-meter"><i style={{ width: `${snapshot.boost}%` }}/></div><small>{snapshot.boost}% · {snapshot.tire} · {snapshot.tireAge} tours</small></div><div className="race-hud-buttons">{snapshot.running && <button onClick={pause} aria-label="Mettre en pause"><Pause/></button>}<button onClick={reset} aria-label="Recommencer la course"><RotateCcw/></button></div></div>
      <div className="controls-guide"><span className="game-eyebrow">COMMANDES</span><div className="key-hint"><kbd>↑</kbd><span>ACCÉLÉRER</span></div><div className="key-hint"><kbd>←</kbd><kbd>↓</kbd><kbd>→</kbd><span>PILOTER / FREINER</span></div><div className="key-hint"><kbd>ESPACE</kbd><span>BOOST</span></div><span className="touch-hint">Clavier ou boutons tactiles</span></div>
      <div className="touch-controls"><div className="steer-pad"><button aria-label="Tourner à gauche" onPointerDown={() => driveKey('left', true)} onPointerUp={() => driveKey('left', false)} onPointerLeave={() => driveKey('left', false)}><ArrowLeft/></button><button aria-label="Tourner à droite" onPointerDown={() => driveKey('right', true)} onPointerUp={() => driveKey('right', false)} onPointerLeave={() => driveKey('right', false)}><ArrowRight/></button></div><div className="pedal-pad"><button className="brake-pedal" aria-label="Freiner" onPointerDown={() => driveKey('brake', true)} onPointerUp={() => driveKey('brake', false)} onPointerLeave={() => driveKey('brake', false)}><ArrowDown/> FREIN</button><button className="gas-pedal" aria-label="Accélérer" onPointerDown={() => driveKey('accelerate', true)} onPointerUp={() => driveKey('accelerate', false)} onPointerLeave={() => driveKey('accelerate', false)}><ArrowUp/> ACCÉLÉRER</button></div></div>
    </section><aside className="game-sidebar"><section className="race-status-card"><div className="game-card-heading"><span><i className={`status-dot ${snapshot.status !== 'green' ? 'warning' : ''}`}/>{statusLabel[snapshot.status]}</span><span>TOUR {String(snapshot.lap).padStart(2, '0')} / 03</span></div><div className="progress-track"><i style={{ width: `${Math.min((snapshot.lap - 1) / 3 * 100 + (player ? (player.progress % 1) * 33.33 : 0), 100)}%` }}/></div><div className="race-control-title"><span className="game-eyebrow">DIRECTION DE COURSE</span><strong>{snapshot.status === 'green' ? 'Piste dégagée' : snapshot.status === 'safety-car' ? 'Ralentir · regrouper le peloton' : snapshot.status === 'virtual-safety-car' ? 'Respecter le delta VSC' : 'Course neutralisée'}</strong></div><div className="race-flag-actions"><button onClick={() => setStatus(snapshot.status === 'safety-car' ? 'green' : 'safety-car')}><ShieldAlert/> SAFETY CAR</button><button onClick={() => setStatus(snapshot.status === 'virtual-safety-car' ? 'green' : 'virtual-safety-car')}><Radio/> VSC</button></div></section>
      <section className="pit-box"><div className="pit-box-heading"><span className="pit-icon"><Wrench/></span><div><span className="game-eyebrow">STRATÉGIE</span><h3>Mur des stands</h3></div></div><p className="pit-message">{message}</p><div className="tire-stats"><span>PNEU <b>{snapshot.tire}</b></span><span>USURE <b>{snapshot.tireAge} tours</b></span></div><Button className="pit-action" onClick={pitStop} disabled={!snapshot.running || snapshot.pitTimer > 0}><Wrench/> {snapshot.pitTimer > 0 ? `AU STAND · ${snapshot.pitTimer.toFixed(1)} s` : 'EFFECTUER UN PIT STOP'}</Button><small className="pit-explain">Arrêt : 7,2 s · entrée, changement et sortie</small></section>
      <section className="opponents-card"><div className="game-card-heading"><span>GRILLE DE COURSE</span><span>22 PILOTES</span></div>{[...snapshot.cars].sort((a,b)=>b.progress-a.progress).slice(0,6).map((car,index)=><div key={car.id} className={`opponent-row ${car.isPlayer?'is-player':''}`}><strong>{String(index+1).padStart(2,'0')}</strong><i style={{background:car.color}}/><span>{car.isPlayer?'VOUS · ARI LAURENT':car.name}</span>{car.isPlayer&&<b className="you-label">VOUS</b>}</div>)}</section>
      <section className="game-engine-data"><span className="game-eyebrow">MONOPOSTE · {snapshot.engine.toUpperCase()}</span><strong>{snapshot.garage}</strong><small>Strategy active · {snapshot.pace}</small></section><section className="patterns-card"><button className="patterns-toggle" onClick={() => setShowPatterns(!showPatterns)} aria-expanded={showPatterns}><span><span className="game-eyebrow">ARCHITECTURE DU JEU</span><strong>Design patterns</strong></span><span className="patterns-count">{patterns.length} {showPatterns ? '−' : '+'}</span></button>{showPatterns && <div className="pattern-explanations">{patterns.map(([name,group,detail])=><article key={name} className="pattern-explanation"><span className="pattern-chip">{group}</span><strong>{name}</strong><p>{detail}</p></article>)}</div>}</section>
      <div className="game-radio"><span className="radio-wave"><Headphones/></span><p><small>RADIO · APEX GP</small><strong>« {message} »</strong></p></div>
    </aside></div>
  </main>
}
