'use client'

import dynamic from 'next/dynamic'
import { useCallback, useEffect, useRef, useState, type PointerEvent } from 'react'
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, ChevronDown, Flag, Gauge, Pause, Play, Radio, RotateCcw, ShieldAlert, Volume2, VolumeX, Wrench, Zap, ZoomIn, ZoomOut } from 'lucide-react'
import { DrivingInput, PaceMode, RaceSession, RaceSimulation, RaceSnapshot, SimCar } from '@/lib/race/simulation'
import { GRID, RaceObserver, RaceStatus } from '@/lib/race/patterns'
import { RaceAudio } from '@/lib/race/race-audio'
import { TRACK_LIST, TrackId, getTrack } from '@/lib/race/track'
import { DesignPatternsInspector } from '@/components/design-patterns-inspector'

const F1RaceScene = dynamic(() => import('@/components/f1-race-scene').then((module) => module.F1RaceScene), {
  ssr: false,
  loading: () => <div className="f1-scene-loading"><span className="f1-loading-mark">A</span><span>PRÉPARATION DU CIRCUIT</span></div>,
})

const statusLabel: Record<RaceStatus, string> = {
  green: 'DRAPEAU VERT',
  'safety-car': 'SAFETY CAR',
  'virtual-safety-car': 'VIRTUAL SAFETY CAR',
  'red-flag': 'DRAPEAU ROUGE',
  finished: 'DAMIER',
}

const emptyInput: DrivingInput = { accelerate: false, brake: false, left: false, right: false, boost: false }
const sessionNames: Record<RaceSession, string> = { practice: 'ESSAIS LIBRES', qualifying: 'QUALIFICATIONS', race: 'GRAND PRIX' }
const sessionOrder: RaceSession[] = ['practice', 'qualifying', 'race']
const formatLapTime = (time: number | null) => time === null ? '--:--.---' : `${String(Math.floor(time / 60)).padStart(2, '0')}:${(time % 60).toFixed(3).padStart(6, '0')}`

// Dynamic SVG minimap rendered from the active Grand Prix route and DRS zones
function buildMinimapData(trackId: TrackId) {
  const track = getTrack(trackId)
  const route = track.route
  const bounds = route.reduce(
    (acc, p) => ({
      minX: Math.min(acc.minX, p.x),
      maxX: Math.max(acc.maxX, p.x),
      minZ: Math.min(acc.minZ, p.z),
      maxZ: Math.max(acc.maxZ, p.z),
    }),
    { minX: Infinity, maxX: -Infinity, minZ: Infinity, maxZ: -Infinity },
  )
  const pad = 10
  const spanX = Math.max(1, bounds.maxX - bounds.minX)
  const spanZ = Math.max(1, bounds.maxZ - bounds.minZ)
  const toMap = (x: number, z: number) => ({
    x: pad + ((x - bounds.minX) / spanX) * (120 - pad * 2),
    y: pad + ((z - bounds.minZ) / spanZ) * (74 - pad * 2),
  })
  const pointAt = (progress: number) => {
    const wrapped = ((progress % 1) + 1) % 1
    const scaled = wrapped * route.length
    const i0 = Math.floor(scaled) % route.length
    const i1 = (i0 + 1) % route.length
    const t = scaled - Math.floor(scaled)
    return toMap(
      route[i0].x + (route[i1].x - route[i0].x) * t,
      route[i0].z + (route[i1].z - route[i0].z) * t,
    )
  }
  const path = route.map((p, i) => {
    const m = toMap(p.x, p.z)
    return `${i === 0 ? 'M' : 'L'}${m.x.toFixed(1)},${m.y.toFixed(1)}`
  }).join(' ') + ' Z'
  const drsPaths = track.drsZones.map((zone) => {
    const steps = 8
    const pts: string[] = []
    for (let i = 0; i <= steps; i++) {
      const p = pointAt(zone.start + (zone.end - zone.start) * (i / steps))
      pts.push(`${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`)
    }
    return pts.join(' ')
  })
  return { track, path, drsPaths, start: pointAt(0), pointAt }
}

function TrackMinimap({ cars, trackId }: { cars: SimCar[]; trackId: TrackId }) {
  const { track, path, drsPaths, start, pointAt } = buildMinimapData(trackId)
  return (
    <div className="f1-minimap" aria-label={`Carte du circuit ${track.name}`}>
      <svg viewBox="0 0 120 74" role="img" aria-label={`Minimap ${track.name}`}>
        <path d={path} fill="none" stroke="rgba(255,255,255,0.2)" strokeWidth="4" strokeLinejoin="round" />
        <path d={path} fill="none" stroke="rgba(255,255,255,0.65)" strokeWidth="1.4" strokeLinejoin="round" />
        {drsPaths.map((d, i) => (
          <path key={i} d={d} fill="none" stroke="#22c55e" strokeWidth="2.4" strokeLinecap="round" />
        ))}
        <circle cx={start.x} cy={start.y} r="2.2" fill="#ffffff" />
        {cars.filter((c) => !c.isPlayer && !c.retired).map((car) => {
          const p = pointAt(car.progress)
          return <circle key={car.id} cx={p.x} cy={p.y} r="1.7" fill={car.color} opacity="0.85" />
        })}
        {cars.filter((c) => c.isPlayer).map((car) => {
          const p = pointAt(car.progress)
          return (
            <g key={car.id}>
              <circle cx={p.x} cy={p.y} r="4.2" fill="#f10808" opacity="0.35" />
              <circle cx={p.x} cy={p.y} r="2.4" fill="#ff2b2b" stroke="#ffffff" strokeWidth="0.8" />
            </g>
          )
        })}
      </svg>
    </div>
  )
}

export function F1RacingGame() {
  const simulation = useRef(RaceSimulation.getInstance()).current
  const audio = useRef(RaceAudio.getInstance()).current
  const input = useRef<DrivingInput>({ ...emptyInput })
  const observer = useRef(new RaceObserver())
  const [snapshot, setSnapshot] = useState<RaceSnapshot>(() => simulation.snapshot())
  const [radioMessage, setRadioMessage] = useState('Radio ouverte. La voie des stands est prête.')
  const [soundOn, setSoundOn] = useState(false)
  const [soundTouched, setSoundTouched] = useState(false)
  const [touchPressed, setTouchPressed] = useState('')
  const [cameraZoom, setCameraZoom] = useState(1)
  const [countdown, setCountdown] = useState<number | null>(null)
  const [showInspector, setShowInspector] = useState(false)
  const countdownTimer = useRef<number | null>(null)
  const countdownRunId = useRef(0)
  const starting = useRef(false)
  const onSnapshot = useCallback((next: RaceSnapshot) => setSnapshot(next), [])
  const player = snapshot.cars.find((car) => car.isPlayer)
  const activeTrack = getTrack(snapshot.trackId)
  const rankedCars = [...snapshot.cars].sort((a, b) => b.progress - a.progress)
  const overallProgress = player ? Math.min(100, (snapshot.raceDistance / snapshot.totalLaps) * 100) : 0
  const gear = snapshot.gear === 0 ? 'N' : snapshot.gear
  const litLeds = snapshot.running ? Math.round(snapshot.rpm * 10) : 0

  useEffect(() => {
    observer.current.observe((event) => {
      if (event.message) {
        setRadioMessage(event.message)
      }
      if (event.status) setSnapshot(simulation.snapshot())
    })
    return () => observer.current.disconnect()
  }, [simulation])

  useEffect(() => () => {
    countdownRunId.current += 1
    if (countdownTimer.current !== null) window.clearInterval(countdownTimer.current)
    starting.current = false
  }, [])

  useEffect(() => {
    const mapKey = (key: string, pressed: boolean) => {
      const normalized = key.toLowerCase()
      if (normalized === 'arrowup' || normalized === 'w' || normalized === 'z') input.current.accelerate = pressed
      if (normalized === 'arrowdown' || normalized === 's') input.current.brake = pressed
      if (normalized === 'arrowleft' || normalized === 'a' || normalized === 'q') input.current.left = pressed
      if (normalized === 'arrowright' || normalized === 'd') input.current.right = pressed
      if (normalized === ' ' || normalized === 'shift') input.current.boost = pressed
    }
    const keyDown = (event: KeyboardEvent) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(event.key)) event.preventDefault()
      mapKey(event.key, true)
      if (event.repeat) return
      if (event.key.toLowerCase() === 'g' || event.key.toLowerCase() === 'i') {
        setShowInspector((v) => !v)
        return
      }
      if (event.key.toLowerCase() === 'p' && starting.current) cancelStartCountdown()
      else if (event.key.toLowerCase() === 'p' && snapshot.running) pauseRace()
      else if (event.key.toLowerCase() === 'p' && !snapshot.running && !snapshot.finished) startRace()
    }
    const keyUp = (event: KeyboardEvent) => mapKey(event.key, false)
    const clearKeys = () => { input.current = { ...emptyInput } }
    window.addEventListener('keydown', keyDown)
    window.addEventListener('keyup', keyUp)
    window.addEventListener('blur', clearKeys)
    return () => {
      window.removeEventListener('keydown', keyDown)
      window.removeEventListener('keyup', keyUp)
      window.removeEventListener('blur', clearKeys)
    }
  }, [snapshot.running, snapshot.finished])

  const cancelStartCountdown = () => {
    if (!starting.current) return
    countdownRunId.current += 1
    if (countdownTimer.current !== null) window.clearInterval(countdownTimer.current)
    countdownTimer.current = null
    starting.current = false
    setCountdown(null)
    setRadioMessage('Départ interrompu. Vous êtes toujours sur la grille.')
  }
  const startRace = async () => {
    if (starting.current) return
    const runId = countdownRunId.current + 1
    countdownRunId.current = runId
    starting.current = true
    if (!soundTouched && !soundOn) {
      try { await audio.enable(); setSoundOn(true) } catch { setSoundOn(false) }
    }
    if (!starting.current || countdownRunId.current !== runId) return
    let remaining = 3
    setCountdown(remaining)
    countdownTimer.current = window.setInterval(() => {
      if (countdownRunId.current !== runId) return
      if (remaining > 1) {
        remaining -= 1
        setCountdown(remaining)
        return
      }
      if (countdownTimer.current !== null) window.clearInterval(countdownTimer.current)
      countdownTimer.current = null
      starting.current = false
      setCountdown(null)
      simulation.start()
      setSnapshot(simulation.snapshot())
      setRadioMessage('Feux éteints · bon départ !')
    }, 1000)
  }
  const pauseRace = () => {
    simulation.pause()
    input.current = { ...emptyInput }
    setSnapshot(simulation.snapshot())
  }
  const resetRace = () => {
    cancelStartCountdown()
    simulation.reset()
    input.current = { ...emptyInput }
    const next = simulation.snapshot()
    setRadioMessage(`${sessionNames[next.session]} · ${next.totalLaps} ${next.totalLaps > 1 ? 'tours' : 'tour'} pour signer votre chrono.`)
    setSnapshot(next)
  }
  const toggleSound = async () => {
    setSoundTouched(true)
    if (soundOn) {
      audio.disable()
      setSoundOn(false)
      return
    }
    try { await audio.enable(); setSoundOn(true) } catch { setSoundOn(false) }
  }
  const toggleStatus = (status: 'safety-car' | 'virtual-safety-car') => {
    if (status === 'safety-car' && snapshot.status === 'virtual-safety-car') return
    if (status === 'virtual-safety-car' && snapshot.status === 'safety-car') return
    const nextStatus = snapshot.status === status ? 'green' : status
    simulation.setStatus(nextStatus)
    setSnapshot(simulation.snapshot())
    // RaceEventBus + Observer automatically deliver the official RaceDirector radio message
  }
  const pitStop = () => {
    if (simulation.pitStop()) {
      setSnapshot(simulation.snapshot())
      setRadioMessage(`Box, box · pneu ${snapshot.tire === 'SOFT' ? 'medium' : snapshot.tire === 'MEDIUM' ? 'dur' : 'tendre'} demandé. Arrêt mécanique estimé à 7,2 secondes.`)
    }
  }
  const chooseDriver = (driverId: string) => {
    if (simulation.setPlayerDriver(driverId)) {
      setSnapshot(simulation.snapshot())
      setRadioMessage(`${simulation.snapshot().cars.find((car) => car.isPlayer)?.name} · votre pilote prend place dans le cockpit.`)
    }
  }
  const chooseStartingTire = (tire: 'SOFT' | 'MEDIUM' | 'HARD') => {
    if (simulation.setStartingTire(tire)) setSnapshot(simulation.snapshot())
  }
  const choosePaceMode = (mode: PaceMode) => {
    if (simulation.setPaceMode(mode)) setSnapshot(simulation.snapshot())
  }
  const chooseSession = (session: RaceSession) => {
    if (simulation.setSession(session)) {
      setSnapshot(simulation.snapshot())
      setRadioMessage(`${sessionNames[session]} · votre ingénieur prépare la voiture.`)
    }
  }
  const chooseRaceLaps = (laps: number) => {
    if (simulation.setRaceLaps(laps)) setSnapshot(simulation.snapshot())
  }
  const chooseTrack = (trackId: TrackId) => {
    if (simulation.setTrack(trackId)) {
      const next = simulation.snapshot()
      setSnapshot(next)
      const track = getTrack(trackId)
      setRadioMessage(`${track.name} · ${track.tagline} (${track.lengthLabel}).`)
    }
  }
  const advanceWeekend = () => {
    if (simulation.advanceWeekend()) {
      setSnapshot(simulation.snapshot())
      setRadioMessage(`${sessionNames[simulation.snapshot().session]} · nouvelle session, nouvelle chance.`)
    }
  }
  const restartWeekend = () => {
    simulation.restartWeekend()
    setSnapshot(simulation.snapshot())
    setRadioMessage('Week-end relancé · rendez-vous en essais libres.')
  }
  const pressControl = (control: keyof DrivingInput, pressed: boolean) => {
    input.current[control] = pressed
    setTouchPressed(pressed ? control : '')
  }
  const captureControlPointer = (event: PointerEvent<HTMLButtonElement>, control: keyof DrivingInput) => {
    event.currentTarget.setPointerCapture(event.pointerId)
    pressControl(control, true)
  }

  return <main className={`f1-page ${snapshot.running ? 'is-racing' : snapshot.finished ? 'is-finished' : 'is-grid'}`} aria-label="Jeu de course de monoplaces Apex GP">
    <div className="f1-world-canvas"><F1RaceScene simulation={simulation} input={input} audio={audio} audioEnabled={soundOn} cameraZoom={cameraZoom} trackId={snapshot.trackId} onSnapshot={onSnapshot}/></div>
    <div className="f1-scene-shade" aria-hidden="true"/>
    <header className="f1-topbar">
      <a className="f1-brand" href="#race" aria-label={`Apex GP, ${activeTrack.name}`}><span className="f1-brand-mark">A</span><span>APEX<span className="f1-brand-light"> / GP</span></span></a>
      <div className="f1-session"><span className="f1-live-light"/><span>COURSE EN DIRECT</span><i/> <strong>{activeTrack.name}</strong><span className="f1-session-divider">·</span><span>SAISON 2026</span></div>
      <div className="f1-top-actions">
        <span className="f1-driver-name"><small>AU VOLANT</small><b>{player?.name ?? 'Lando Norris'}</b></span>
        <button
          type="button"
          className="f1-gof-button"
          onClick={() => setShowInspector((v) => !v)}
          title="Inspecteur des 10 Patrons de Conception GoF (Touche G)"
          aria-label="Ouvrir l'inspecteur des Patrons de Conception GoF"
        >
          <span className="gof-pill">GoF</span>
          <span>PATRONS POO</span>
        </button>
        <button className={`f1-sound-button ${soundOn ? 'is-on' : ''}`} onClick={toggleSound} aria-label={soundOn ? 'Couper le moteur et la musique' : 'Activer le moteur et la musique'} title={soundOn ? 'Couper le moteur et la musique' : 'Activer le moteur et la musique'}>{soundOn ? <Volume2/> : <VolumeX/>}<span>{soundOn ? 'SON ON' : 'SON OFF'}</span></button>
      </div>
    </header>

    <section className="f1-telemetry" aria-label="Télémétrie de course">
      <div className="f1-rpm-leds" aria-hidden="true">
        {Array.from({ length: 10 }, (_, idx) => {
          const color = idx < 4 ? 'green' : idx < 7 ? 'red' : 'blue'
          return <i key={idx} className={`${idx < litLeds ? 'is-on' : ''} is-${color}`} />
        })}
      </div>
      <div className={`f1-speed-readout${snapshot.speed > 290 ? ' is-fast' : ''}`}><div className="f1-label"><Gauge/> VITESSE</div><strong>{snapshot.speed}<small> km/h</small></strong><div className={`f1-speed-bar${snapshot.speed > 290 ? ' is-fast' : ''}`}><i style={{ width: `${Math.min(snapshot.speed / 3.45, 100)}%` }}/></div></div>
      <div className="f1-live-badges">
        <span className={`f1-chip-badge ${snapshot.drsActive ? 'is-drs-on' : snapshot.inDrsZone ? 'is-drs-ready' : ''}`}>{snapshot.drsActive ? 'DRS OUVERT' : snapshot.inDrsZone ? 'ZONE DRS' : 'DRS OFF'}</span>
        {snapshot.inSlipstream && <span className="f1-chip-badge is-slip">ASPIRATION</span>}
      </div>
      <div className="f1-telemetry-row"><div><small>RAPPORT</small><b>{gear}</b></div><span className="f1-divider"/><div className="f1-lap-counter-large"><small>TOUR</small><b>{String(Math.min(snapshot.lap, snapshot.totalLaps)).padStart(2, '0')}<i> / {String(snapshot.totalLaps).padStart(2, '0')}</i></b></div></div>
      <div className="f1-lap-clocks"><div><small>TOUR EN COURS</small><strong>{formatLapTime(snapshot.currentLapTime)}</strong></div><div><small>MEILLEUR TOUR</small><strong>{formatLapTime(snapshot.bestLapTime)}</strong></div></div>
      <div className="f1-race-gap"><span><small>POSITION</small><b>P{String(snapshot.position).padStart(2, '0')}</b></span><span><small>ÉCART</small><b>{snapshot.playerGap}</b></span></div>
      <div className="f1-telemetry-status"><span className={`f1-status-lamp ${snapshot.status !== 'green' && snapshot.status !== 'finished' || snapshot.aeroDamageRemaining > 0 ? 'is-caution' : ''}`}/><span>{statusLabel[snapshot.status]}</span>{snapshot.aeroDamageRemaining > 0 && <><i className="f1-status-divider"/><span title="Collision : grip aérodynamique réduit jusqu'à réparation au stand">AÉRO {snapshot.aeroDamageRemaining}s</span></>}<i className="f1-status-divider"/><span>OVERTAKE {snapshot.overtakes}</span>{snapshot.retiredCount > 0 && <><i className="f1-status-divider"/><span>DNF {snapshot.retiredCount}</span></>}</div>
    </section>

    <aside className="f1-leaderboard" aria-label="Classement de course">
      <div className="f1-board-heading"><span><i className="f1-board-pulse"/> CLASSEMENT</span><small>{sessionNames[snapshot.session]} · {String(Math.min(snapshot.lap, snapshot.totalLaps)).padStart(2, '0')} / {String(snapshot.totalLaps).padStart(2, '0')}</small></div>
      {rankedCars.slice(0, 5).map((car, index) => <div key={car.id} className={`f1-board-row ${car.isPlayer ? 'is-player' : ''}`}><strong>{String(index + 1).padStart(2, '0')}</strong><i style={{ backgroundColor: car.isPlayer ? '#f10808' : car.color }}/><span>{car.isPlayer ? 'VOUS' : car.name.split(' ').at(-1)?.toUpperCase()}</span>{car.isPlayer && <b className="f1-you-tag">YOU</b>}</div>)}
      <div className="f1-progress-label"><span>PROGRESSION</span><strong>{Math.round(overallProgress)}%</strong></div><div className="f1-progress-track"><i style={{ width: `${overallProgress}%` }}/></div>
      <TrackMinimap cars={snapshot.cars} trackId={snapshot.trackId} />
    </aside>

    <section className="f1-start-panel" aria-live="polite">
      {!snapshot.running && !snapshot.finished && <div className="f1-overlay-card">
        <div className="f1-start-kicker"><span className="f1-grid-indicator"/> {activeTrack.name} <span className="f1-start-line"/> {sessionNames[snapshot.session]} · {snapshot.totalLaps} {snapshot.totalLaps > 1 ? 'TOURS' : 'TOUR'}</div>
        {snapshot.raceTime === 0 && countdown === null && <div className="f1-gp-selector" role="group" aria-label="Choisir le Grand Prix">
          <div className="f1-gp-selector-heading"><span>GRAND PRIX</span><small>{activeTrack.lengthLabel}</small></div>
          <div className="f1-gp-options">
            {TRACK_LIST.map((track) => (
              <button
                type="button"
                key={track.id}
                className={`f1-gp-option ${snapshot.trackId === track.id ? 'is-selected' : ''}`}
                aria-pressed={snapshot.trackId === track.id}
                onClick={() => chooseTrack(track.id)}
              >
                <b>{track.shortName}</b>
                <small>{track.country}</small>
              </button>
            ))}
          </div>
        </div>}
        {snapshot.raceTime === 0 && countdown === null && <div className="f1-weekend-flow" aria-label="Progression du week-end de course">
          {sessionOrder.map((session, index) => <button type="button" key={session} className={`f1-weekend-step ${snapshot.session === session ? 'is-current' : ''} ${sessionOrder.indexOf(snapshot.session) > index ? 'is-complete' : ''}`} onClick={() => chooseSession(session)} aria-current={snapshot.session === session ? 'step' : undefined}><span>0{index + 1}</span>{sessionNames[session]}</button>)}
        </div>}
        {snapshot.session === 'race' && snapshot.raceTime === 0 && countdown === null && <div className="f1-lap-selector" role="group" aria-label="Choisir la distance du Grand Prix"><div className="f1-lap-selector-heading"><span>DISTANCE DE COURSE</span><small>{snapshot.totalLaps} TOURS</small></div><div className="f1-lap-options">{[3, 5, 10, 20].map((laps) => <button type="button" key={laps} className={snapshot.totalLaps === laps ? 'is-selected' : ''} aria-pressed={snapshot.totalLaps === laps} onClick={() => chooseRaceLaps(laps)}>{laps}<small>{laps === 1 ? 'TOUR' : 'TOURS'}</small></button>)}</div></div>}
        {snapshot.raceTime === 0 && countdown === null && <details className="f1-driver-picker">
          <summary className="f1-driver-picker-summary"><span className="f1-driver-picker-mark" style={{ backgroundColor: player?.color ?? '#f10808' }}/><span className="f1-driver-picker-copy"><small>VOTRE PILOTE · GRILLE 2026</small><b>{player?.name ?? 'Lando Norris'}</b><i>{GRID.find((driver) => driver.id === player?.id)?.team ?? 'McLaren'}</i></span><span className="f1-driver-picker-action">22 PILOTES <ChevronDown/></span></summary>
          <div className="f1-driver-grid" role="group" aria-label="Choisir parmi les 22 pilotes de la saison 2026">
            {GRID.map((driver) => <button type="button" key={driver.id} className={`f1-driver-option ${player?.id === driver.id ? 'is-selected' : ''}`} aria-pressed={player?.id === driver.id} onClick={(event) => { chooseDriver(driver.id); event.currentTarget.closest('details')?.removeAttribute('open') }}>
              <span className="f1-driver-option-number" style={{ color: driver.color }}>#{driver.number}</span><span className="f1-driver-option-name">{driver.name.split(' ').at(-1)}</span><small>{driver.team}</small>
            </button>)}
          </div>
        </details>}
        {snapshot.raceTime === 0 && countdown === null && <div className="f1-tyre-strategy" aria-label="Choisissez vos pneus de départ">
          <div className="f1-strategy-heading"><span>STRATÉGIE DE DÉPART</span><small>CHOIX LIBRE</small></div>
          <div className="f1-tyre-options" role="group" aria-label="Pneus de départ">
            {(['SOFT', 'MEDIUM', 'HARD'] as const).map((tire) => <button key={tire} type="button" className={`f1-tyre-option ${snapshot.tire === tire ? 'is-selected' : ''}`} aria-pressed={snapshot.tire === tire} onClick={() => chooseStartingTire(tire)}>
              <span className={`f1-tyre-dot tire-${tire.toLowerCase()}`}>{tire[0]}</span><span className="f1-tyre-copy"><b>{tire === 'SOFT' ? 'TENDRE' : tire === 'MEDIUM' ? 'MEDIUM' : 'DUR'}</b><small>{tire === 'SOFT' ? 'PLUS D’ADHÉRENCE' : tire === 'MEDIUM' ? 'ÉQUILIBRÉ' : 'LONGUE DURÉE'}</small></span><span className="f1-tyre-check" aria-hidden="true">{snapshot.tire === tire ? '✓' : ''}</span>
            </button>)}
          </div>
          <div className="f1-pace-strategy" role="group" aria-label="Choisissez le rythme de course"><span>RYTHME</span>{(['attack', 'balanced', 'conserve'] as const).map((mode) => <button key={mode} type="button" className={snapshot.paceMode === mode ? 'is-selected' : ''} aria-pressed={snapshot.paceMode === mode} onClick={() => choosePaceMode(mode)}>{mode === 'attack' ? 'ATTAQUE' : mode === 'balanced' ? 'ÉQUILIBRE' : 'GESTION'}</button>)}</div>
        </div>}
        <div className="f1-start-lights" aria-hidden="true">{Array.from({ length: 5 }, (_, index) => <i key={index} className={countdown !== null && index < 6 - countdown ? 'is-lit' : ''}/>)}</div>
        <h1>{countdown !== null ? <>FEUX DE<br/><em>DÉPART · {countdown}</em></> : snapshot.speed > 0 ? <>REPRENEZ<br/><em>LA COURSE.</em></> : <>TOUT EST À<br/><em>GAGNER.</em></>}</h1>
        <p>{countdown !== null ? 'Restez prêt. La course commence bientôt.' : 'Dans le cockpit. Sur la piste. À vous d’écrire la suite.'}</p>
        <button className="f1-start-button" onClick={startRace} disabled={countdown !== null}><Play fill="currentColor"/><span>{countdown !== null ? `DÉPART DANS ${countdown}` : snapshot.speed > 0 ? 'REPRENDRE LA COURSE' : 'PRENDRE LE DÉPART'}</span><kbd>P</kbd></button>
        <div className="f1-start-hint"><span>↑</span> ACCÉLÉRER <i/> <span>← →</span> PILOTER</div>
      </div>}
      {snapshot.finished && <div className="f1-overlay-card f1-finish-card">
        <div className="f1-start-kicker"><Flag/> {snapshot.session === 'race' ? 'DRAPEAU À DAMIER' : 'SESSION TERMINÉE'} · {activeTrack.name}</div>
        <h1>{snapshot.session === 'race' ? snapshot.position === 1 ? <>COURSE<br/><em>GAGNÉE.</em></> : <>P{snapshot.position}<br/><em>À L’ARRIVÉE.</em></> : <>{sessionNames[snapshot.session]}<br/><em>TERMINÉES.</em></>}</h1>
        <p>{snapshot.session === 'race' ? snapshot.position === 1 ? 'Un week-end parfait. Le trophée est à vous.' : 'Une belle bataille. À vous la revanche.' : `P${snapshot.position} · ${snapshot.bestLapTime !== null ? `meilleur chrono ${formatLapTime(snapshot.bestLapTime)}` : 'session bouclée'}. La prochaine étape vous attend.`}</p>
        <div className="f1-result-grid" aria-label="Résultats de la session"><div><small>TEMPS TOTAL</small><strong>{formatLapTime(snapshot.raceTime)}</strong></div><div><small>MEILLEUR TOUR</small><strong>{formatLapTime(snapshot.bestLapTime)}</strong></div><div><small>DERNIER TOUR</small><strong>{formatLapTime(snapshot.lastLapTime)}</strong></div></div>
        {snapshot.session === 'race' ? <button className="f1-start-button" onClick={restartWeekend}><RotateCcw/><span>REJOUER LE WEEK-END</span></button> : <button className="f1-start-button" onClick={advanceWeekend}><Play fill="currentColor"/><span>{snapshot.session === 'practice' ? 'PASSER AUX QUALIFICATIONS' : 'LANCER LE GRAND PRIX'}</span></button>}
      </div>}
    </section>

    <aside className="f1-radio" aria-live="polite"><span className="f1-radio-icon"><Radio/></span><div className="f1-radio-message"><small>RADIO · INGÉNIEUR DE COURSE</small><p>{radioMessage}</p></div></aside>

    <div className="f1-camera-zoom" aria-label="Réglage du zoom optique"><span>CAMÉRA</span><button onClick={() => setCameraZoom((value) => Math.max(0.75, Number((value - 0.1).toFixed(2))))} disabled={cameraZoom <= 0.75} aria-label="Dézoomer" title="Dézoomer"><ZoomOut/></button><input type="range" min="0.75" max="2" step="0.05" value={cameraZoom} onChange={(event) => setCameraZoom(Number(event.target.value))} aria-label="Zoom optique de 0,75 à 2 fois" aria-valuetext={`${cameraZoom.toFixed(2)}×`}/><output aria-live="polite">{cameraZoom.toFixed(1)}×</output><button onClick={() => setCameraZoom((value) => Math.min(2, Number((value + 0.1).toFixed(2))))} disabled={cameraZoom >= 2} aria-label="Zoomer" title="Zoomer"><ZoomIn/></button></div>

    <footer className="f1-bottom-bar">
      <div className="f1-tire-info"><span className={`f1-tire-compound is-${snapshot.tire.toLowerCase()}`}>{snapshot.tire === 'SOFT' ? 'S' : snapshot.tire === 'MEDIUM' ? 'M' : 'H'}</span><div><small>PNEUS · {snapshot.tire} ({snapshot.tyreLife}%)</small><b>USURE {snapshot.tireAge} {snapshot.tireAge > 1 ? 'TOURS' : 'TOUR'}</b><div className="f1-tyre-life"><i className={`is-${snapshot.tire.toLowerCase()}`} style={{ width: `${snapshot.tyreLife}%` }}/></div></div></div>
      <div className="f1-boost-info"><div className="f1-boost-caption"><span><Zap/> DÉPASSEMENT</span><b>{snapshot.boost}%</b></div><div className="f1-boost-track"><i style={{ width: `${snapshot.boost}%` }}/></div></div>
      <div className="f1-bottom-actions">
        <button className={`f1-icon-action f1-flag-action ${snapshot.status === 'safety-car' ? 'is-sc-active' : ''}`} onClick={() => toggleStatus('safety-car')} aria-label={snapshot.status === 'safety-car' ? 'Reprendre sous drapeau vert' : 'Déployer la voiture de sécurité'} title="Safety car"><ShieldAlert/></button>
        <button className={`f1-icon-action f1-flag-action ${snapshot.status === 'virtual-safety-car' ? 'is-vsc-active' : ''}`} onClick={() => toggleStatus('virtual-safety-car')} aria-label={snapshot.status === 'virtual-safety-car' ? 'Désactiver le VSC' : 'Activer le VSC'} title="Virtual safety car"><Radio/></button>
        <button className={`f1-pit-action ${snapshot.pitAvailable && snapshot.pitPhase === null ? 'is-ready' : ''}`} onClick={pitStop} disabled={!snapshot.pitAvailable}><Wrench/><span>{snapshot.pitPhase === 'entry' ? `ENTRÉE · ${snapshot.pitTimer.toFixed(1)} s` : snapshot.pitPhase === 'service' ? `CHANGEMENT · ${snapshot.pitTimer.toFixed(1)} s` : snapshot.pitPhase === 'exit' ? `SORTIE · ${snapshot.pitTimer.toFixed(1)} s` : snapshot.pitAvailable ? 'BOX · PIT STOP' : 'PIT · HORS LIGNE'}</span></button>
        {snapshot.running && <button className="f1-icon-action" onClick={pauseRace} aria-label="Mettre en pause"><Pause/></button>}
        <button className="f1-icon-action" onClick={resetRace} aria-label="Recommencer la course"><RotateCcw/></button>
      </div>
    </footer>

    <div className="f1-desktop-controls" aria-label="Commandes clavier"><span><kbd>W</kbd> ACCÉLÉRER</span><span><kbd>A</kbd><kbd>D</kbd> PILOTER</span><span><kbd>S</kbd> FREINER</span><span><kbd>ESPACE</kbd> BOOST</span><span><kbd>P</kbd> PAUSE</span><span><kbd>G</kbd> PATRONS GoF</span></div>

    <div className="f1-touch-controls">
      <div className="f1-steering-pad"><button aria-label="Tourner à gauche" className={touchPressed === 'left' ? 'is-pressed' : ''} onPointerDown={(event) => captureControlPointer(event, 'left')} onPointerUp={() => pressControl('left', false)} onPointerCancel={() => pressControl('left', false)}><ArrowLeft/></button><button aria-label="Tourner à droite" className={touchPressed === 'right' ? 'is-pressed' : ''} onPointerDown={(event) => captureControlPointer(event, 'right')} onPointerUp={() => pressControl('right', false)} onPointerCancel={() => pressControl('right', false)}><ArrowRight/></button></div>
      <div className="f1-pedal-pad"><button className="f1-brake-pad" aria-label="Freiner" onPointerDown={(event) => captureControlPointer(event, 'brake')} onPointerUp={() => pressControl('brake', false)} onPointerCancel={() => pressControl('brake', false)}><ArrowDown/><span>FREIN</span></button><button className="f1-accelerate-pad" aria-label="Accélérer" onPointerDown={(event) => captureControlPointer(event, 'accelerate')} onPointerUp={() => pressControl('accelerate', false)} onPointerCancel={() => pressControl('accelerate', false)}><ArrowUp/><span>GAZ</span></button><button className="f1-boost-pad" aria-label="Activer le boost" onPointerDown={(event) => captureControlPointer(event, 'boost')} onPointerUp={() => pressControl('boost', false)} onPointerCancel={() => pressControl('boost', false)}><Zap/></button></div>
    </div>

    <div className="f1-corner-mark" aria-hidden="true"><span>P{String(snapshot.position).padStart(2, '0')}</span> / 22</div>

    {showInspector && (
      <DesignPatternsInspector
        patterns={snapshot.patterns}
        simulation={simulation}
        onClose={() => setShowInspector(false)}
      />
    )}
  </main>
}
