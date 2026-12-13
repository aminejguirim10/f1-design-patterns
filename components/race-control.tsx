'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { Activity, ArrowDown, ArrowUp, Flag, Gauge, Headphones, Pause, Play, Radio, RotateCcw, Settings2, ShieldAlert, Volume2, VolumeX, Wrench } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { GrandPrixDriverFactory, GrandPrixTeamFactory, PitStopCommand, RaceCar, DRSDecorator, FreshTyresDecorator, RaceCommandInvoker, RaceEvent, RaceEventBus, RaceObserver, RaceStatus, TeamGarage, Tyre, raceDirector } from '@/lib/race/patterns'

const statusNames: Record<RaceStatus, string> = { green: 'DRAPEAU VERT', 'safety-car': 'SAFETY CAR', 'virtual-safety-car': 'VIRTUAL SAFETY CAR', 'red-flag': 'DRAPEAU ROUGE', finished: 'COURSE TERMINÉE' }
const tireColors: Record<Tyre, string> = { SOFT: 'text-red-400 border-red-400/30 bg-red-400/10', MEDIUM: 'text-yellow-300 border-yellow-300/30 bg-yellow-300/10', HARD: 'text-slate-300 border-slate-300/30 bg-slate-300/10' }
const tireNext: Record<Tyre, Tyre> = { SOFT: 'MEDIUM', MEDIUM: 'HARD', HARD: 'SOFT' }

class EngineAudio {
  private static instance: EngineAudio
  private context: AudioContext | null = null
  private oscillator: OscillatorNode | null = null
  private gain: GainNode | null = null
  private constructor() {}
  static getInstance() { return (this.instance ??= new EngineAudio()) }
  async toggle(enabled: boolean) {
    if (enabled) {
      this.context ??= new AudioContext()
      await this.context.resume()
      if (!this.oscillator) {
        const osc = this.context.createOscillator(); const sub = this.context.createOscillator(); const gain = this.context.createGain(); const filter = this.context.createBiquadFilter()
        osc.type = 'sawtooth'; sub.type = 'square'; osc.frequency.value = 92; sub.frequency.value = 46; filter.type = 'lowpass'; filter.frequency.value = 560; gain.gain.value = 0.035
        osc.connect(filter); sub.connect(filter); filter.connect(gain); gain.connect(this.context.destination); osc.start(); sub.start(); this.oscillator = osc; this.gain = gain
      }
      this.gain?.gain.setTargetAtTime(0.035, this.context.currentTime, 0.12)
    } else if (this.context && this.gain) this.gain.gain.setTargetAtTime(0, this.context.currentTime, 0.08)
  }
  rev() { if (!this.context || !this.oscillator || !this.gain) return; const now = this.context.currentTime; this.oscillator.frequency.cancelScheduledValues(now); this.oscillator.frequency.setValueAtTime(92, now); this.oscillator.frequency.linearRampToValueAtTime(340, now + 0.42); this.oscillator.frequency.exponentialRampToValueAtTime(115, now + 1.1); this.gain.gain.setTargetAtTime(0.07, now, 0.04); this.gain.gain.setTargetAtTime(0.035, now + 0.6, 0.2) }
  pit() { this.rev() }
}

export function RaceControl() {
  const [drivers, setDrivers] = useState(() => new GrandPrixDriverFactory().create())
  const [status, setStatus] = useState<RaceStatus>('green')
  const [running, setRunning] = useState(false)
  const [lap, setLap] = useState(18)
  const [sound, setSound] = useState(false)
  const [selectedId, setSelectedId] = useState('1')
  const [event, setEvent] = useState('Tour 18 · La stratégie est ouverte. Les ingénieurs surveillent les pneus.')
  const [tab, setTab] = useState<'standings' | 'patterns'>('standings')
  const commandInvoker = useRef(new RaceCommandInvoker())
  const observer = useRef(new RaceObserver())
  const audio = useMemo(() => EngineAudio.getInstance(), [])
  const sorted = [...drivers].sort((a, b) => a.position - b.position)
  const selected = drivers.find((driver) => driver.id === selectedId) ?? drivers[0]
  const garage = useMemo(() => { const group = new TeamGarage(); const car = new RaceCar(91); group.add(new DRSDecorator(car)); group.add(new FreshTyresDecorator(new RaceCar(88))); return group }, [])
  const factory = useMemo(() => new GrandPrixTeamFactory(), [])

  useEffect(() => {
    observer.current.observe((message: RaceEvent) => {
      if (message.status) setStatus(message.status)
      if (message.message) setEvent(message.message)
    })
    return () => observer.current.disconnect()
  }, [])
  useEffect(() => {
    if (!running || status === 'finished') return
    const timer = window.setInterval(() => {
      setLap((current) => {
        if (current >= 57) { setRunning(false); raceDirector.transition('finished'); setEvent('Drapeau à damier · la course est terminée.'); return 57 }
        return current + 1
      })
      setDrivers((current) => current.map((driver) => ({ ...driver, laps: Math.min(57, driver.laps + 1), tireAge: driver.pitting ? 0 : driver.tireAge + 1, pitting: false })).sort((a, b) => (a.position + (Math.random() - 0.48) * (status === 'green' ? 0.65 : 0.12)) - (b.position + (Math.random() - 0.48) * (status === 'green' ? 0.65 : 0.12))).map((driver, index) => ({ ...driver, position: index + 1, gap: index ? `+${(index * (0.31 + Math.random() * 0.12)).toFixed(3)}s` : 'LEADER' })))
      RaceEventBus.getInstance().publish({ type: 'race:tick' })
    }, status === 'green' ? 3200 : 4800)
    return () => window.clearInterval(timer)
  }, [running, status])

  const pitStop = () => {
    if (!selected) return
    commandInvoker.current.run(new PitStopCommand(selected, tireNext[selected.tire], setEvent))
    audio.pit(); setDrivers([...drivers]); setEvent(`${selected.name} · arrêt aux stands en cours — ${tireNext[selected.tire].toLowerCase()} neufs`)
  }
  const toggleSound = async () => { const next = !sound; setSound(next); await audio.toggle(next); if (next) audio.rev() }
  const toggleRaceState = (next: RaceStatus) => { raceDirector.transition(next); setEvent(next === 'green' ? 'Piste dégagée · drapeau vert.' : next === 'safety-car' ? 'Safety car déployée · les pilotes regroupent le peloton.' : next === 'virtual-safety-car' ? 'VSC activée · delta minimum obligatoire.' : 'Drapeau rouge · course neutralisée.') }
  const reset = () => { setRunning(false); setLap(18); setStatus('green'); setDrivers(new GrandPrixDriverFactory().create()); setEvent('Nouveau départ · stratégie prête.') }

  return <main className="race-shell min-h-screen text-white">
    <header className="topbar"><a className="brand" href="#race" aria-label="Apex GP accueil"><span className="brand-mark">A</span><span>APEX<span className="brand-muted"> / GP</span></span></a><div className="top-center"><span className="live-dot"/>SAISON 2025 <span className="top-divider">/</span> GRAND PRIX DE MONACO</div><div className="top-actions"><span className="session-chip"><span className="live-dot"/>LIVE SIM</span><button className="icon-button" onClick={toggleSound} aria-label={sound ? 'Couper le son du moteur' : 'Activer le son du moteur'} title={sound ? 'Couper le son' : 'Activer le son'}>{sound ? <Volume2/> : <VolumeX/>}</button></div></header>
    <section className="race-banner" id="race"><div className="banner-content"><div className="eyebrow"><span>ROUND 08</span><span className="eyebrow-slash">/</span><span>MONTE-CARLO · 78 TOURS</span></div><h1>GRAND PRIX <span>DE MONACO</span></h1><p>Course en direct <span className="banner-dot">·</span> Circuit de Monte-Carlo <span className="banner-dot">·</span> 3,337 km</p></div><div className="banner-right"><div className="weather"><span className="weather-icon">☀</span><div><strong>24°</strong><small>SEC · 0% pluie</small></div></div><div className="race-number">08<span>/24</span></div></div><div className="banner-stripe"/></section>
    <section className="control-strip"><div className="race-state"><span className={`flag-indicator ${status !== 'green' ? 'caution' : ''}`}/><div><small>ÉTAT DE COURSE</small><strong>{statusNames[status]}</strong></div></div><div className="lap-counter"><small>TOUR</small><strong>{String(lap).padStart(2, '0')}<span> / 57</span></strong><div className="lap-track"><i style={{ width: `${(lap / 57) * 100}%` }}/></div></div><div className="control-actions"><Button className="start-button" onClick={() => { setRunning(!running); if (sound && !running) audio.rev() }}><span data-icon="inline-start">{running ? <Pause/> : <Play/>}</span>{running ? 'PAUSE' : status === 'finished' ? 'TERMINÉ' : 'REPRENDRE'}</Button><Button variant="outline" className="race-button" onClick={() => toggleRaceState(status === 'safety-car' ? 'green' : 'safety-car')}><ShieldAlert/> SAFETY CAR</Button><Button variant="outline" className="race-button vsc" onClick={() => toggleRaceState(status === 'virtual-safety-car' ? 'green' : 'virtual-safety-car')}><Radio/> VSC</Button><Button variant="outline" className="race-button reset" onClick={reset} aria-label="Réinitialiser la course"><RotateCcw/></Button></div></section>
    <div className="dashboard-grid"><section className="timing-panel"><div className="panel-heading"><div><span className="section-kicker">CHRONOMÉTRAGE OFFICIEL</span><h2>Classement <span>course</span></h2></div><span className="live-badge"><i/>LIVE TIMING</span></div><div className="timing-columns"><span>POS</span><span>PILOTE / ÉCURIE</span><span>PNEU</span><span>ÉCART</span><span>TOUR</span></div><div className="driver-list">{sorted.map((driver) => <button className={`driver-row ${selectedId === driver.id ? 'selected' : ''}`} key={driver.id} onClick={() => setSelectedId(driver.id)} aria-label={`Sélectionner ${driver.name}, position ${driver.position}`}><span className="position"><b>{String(driver.position).padStart(2, '0')}</b>{driver.position === 1 ? <span className="position-caret">—</span> : driver.position < 4 ? <ArrowUp className="position-up"/> : null}</span><span className="driver-identity"><i className="team-bar" style={{ backgroundColor: driver.color }}/><span className="driver-number">{String(driver.number).padStart(2, '0')}</span><span className="driver-text"><strong>{driver.name}</strong><small>{driver.team}</small></span>{driver.pitting && <span className="pit-tag">PIT</span>}</span><span className={`tyre ${tireColors[driver.tire]}`}><i/>{driver.tire[0]}</span><span className="gap-time">{driver.gap}</span><span className="lap-value">{String(driver.laps).padStart(2, '0')}</span></button>)}</div><div className="timing-footer"><span><i className="green-dot"/> Données de course simulées en direct</span><span>22 PILOTES</span></div></section>
    <aside className="strategy-column"><section className="driver-card"><div className="card-top"><div><span className="section-kicker">PILOTE SÉLECTIONNÉ</span><h2>{selected.name}</h2><p>{selected.team} <span>·</span> #{selected.number}</p></div><div className="driver-badge" style={{ color: selected.color, borderColor: `${selected.color}55` }}>{String(selected.number).padStart(2, '0')}</div></div><div className="driver-stats"><div><small>POSITION</small><strong>P{String(selected.position).padStart(2, '0')}</strong></div><div><small>PNEU ACTUEL</small><strong><i className={`mini-tyre ${selected.tire.toLowerCase()}`}/>{selected.tire}</strong></div><div><small>ÂGE PNEU</small><strong>{selected.tireAge}<em> tours</em></strong></div></div><div className="strategy-note"><span className="note-icon"><Activity/></span><div><small>RECOMMANDATION INGÉNIEUR</small><strong>{selected.tireAge > 20 ? 'Fenêtre d’arrêt ouverte' : 'Rythme stable · surveiller l’usure'}</strong></div></div><Button className="pit-button" onClick={pitStop}><Wrench/> PLANIFIER UN PIT STOP <ArrowUp className="pit-arrow"/></Button><div className="pit-caption">Arrêt estimé : 2,4 s <span>·</span> prochain train : {tireNext[selected.tire].toLowerCase()}</div></section>
    <section className="radio-card"><div className="radio-title"><span className="radio-wave"><Radio/></span><div><span className="section-kicker">RADIO COURSE</span><h3>Mur des stands</h3></div><span className="radio-live">ON AIR</span></div><div className="radio-message"><span className="radio-time">{status === 'green' ? 'INGÉNIEUR · 14:32' : 'DIRECTION DE COURSE · 14:32'}</span><p>« {event} »</p></div></section>
    <section className="sound-card"><div className="sound-icon"><Headphones/></div><div className="sound-copy"><strong>Ambiance moteur</strong><small>{sound ? 'V6 hybride actif · casque conseillé' : 'Son désactivé · cliquez pour écouter'}</small></div><button className={`sound-toggle ${sound ? 'enabled' : ''}`} onClick={toggleSound} aria-pressed={sound} aria-label={sound ? 'Désactiver le son' : 'Activer le son'}>{sound ? <Volume2/> : <VolumeX/>}</button></section>
    <section className="patterns-panel"><div className="patterns-head"><div><span className="section-kicker">ARCHITECTURE LOGICIELLE</span><h3>Design patterns</h3></div><Settings2/></div><div className="pattern-tabs"><button className={tab === 'standings' ? 'active' : ''} onClick={() => setTab('standings')}>EN COURSE</button><button className={tab === 'patterns' ? 'active' : ''} onClick={() => setTab('patterns')}>CATALOGUE POO <span>9</span></button></div>{tab === 'patterns' ? <div className="pattern-list"><Pattern name="Singleton" group="Création" detail="RaceEventBus · instance unique"/><Pattern name="Factory Method" group="Création" detail="GrandPrixDriverFactory · grille"/><Pattern name="Abstract Factory" group="Création" detail="GrandPrixTeamFactory · voiture + stratégie"/><Pattern name="Command" group="Comportement" detail="PitStopCommand · exécuter / annuler"/><Pattern name="Observer" group="Comportement" detail="RaceObserver · événements de course"/><Pattern name="State" group="Comportement" detail="GreenFlag / Caution / Finished"/><Pattern name="Decorator" group="Structure" detail="DRS + pneus neufs · bonus de rythme"/><Pattern name="Composite" group="Structure" detail={`TeamGarage · ${garage.describe()}`}/><Pattern name="Strategy" group="Comportement" detail={`Stratégie d’équipe · ${factory.createStrategy()}`}/></div> : <div className="race-insights"><div className="insight-row"><span className="insight-icon"><Gauge/></span><div><strong>{garage.describe()}</strong><small>Composite · rythme moyen {garage.getPace().toFixed(1)}%</small></div><span className="insight-value">+0.30s</span></div><div className="insight-row"><span className="insight-icon"><Flag/></span><div><strong>{factory.createCar().engine}</strong><small>Abstract Factory · {factory.createCar().soundProfile}</small></div></div><div className="insight-row"><span className="insight-icon"><ArrowDown/></span><div><strong>Arrêt au stand</strong><small>Command · chaque action est réversible</small></div></div></div>}</section>
    <div className="academy-note"><span>i</span><p>Une architecture <strong>lisible et modulaire</strong> : les patterns métier vivent dans <code>lib/race/patterns.ts</code>, indépendamment de l’interface.</p></div></aside></div>
    <footer className="page-footer"><span>APEX / GP <span>·</span> SIMULATEUR DE COURSE</span><span>CONÇU POUR L’APPRENTISSAGE DES DESIGN PATTERNS</span></footer>
  </main>
}
function Pattern({ name, group, detail }: { name: string; group: string; detail: string }) { return <div className="pattern-item"><span className="pattern-check">✓</span><div className="pattern-copy"><strong>{name}</strong><small>{detail}</small></div><span className="pattern-group">{group}</span></div> }
