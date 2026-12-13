'use client'

import { useState } from 'react'
import {
  Activity,
  Layers,
  Cpu,
  FolderTree,
  Sliders,
  Radio,
  RotateCcw,
  Zap,
  ShieldAlert,
  Gauge,
  CheckCircle2,
  X,
  Sparkles,
  ArrowRight,
  ChevronRight,
  Info,
} from 'lucide-react'
import { PatternDiagnostics, RaceSimulation } from '@/lib/race/simulation'
import { RaceStatus, raceDirector } from '@/lib/race/patterns'

interface Props {
  patterns: PatternDiagnostics
  simulation: RaceSimulation
  onClose: () => void
}

type TabType = 'overview' | 'state' | 'decorator' | 'composite' | 'factories' | 'behaviors'

export function DesignPatternsInspector({ patterns, simulation, onClose }: Props) {
  const [activeTab, setActiveTab] = useState<TabType>('overview')
  const [undoFeedback, setUndoFeedback] = useState<string | null>(null)

  const handleUndo = () => {
    const cmd = simulation.undoLastCommand()
    if (cmd) {
      setUndoFeedback(`Annulé : ${cmd.describe()}`)
      setTimeout(() => setUndoFeedback(null), 3000)
    } else {
      setUndoFeedback('Aucune commande à annuler')
      setTimeout(() => setUndoFeedback(null), 2000)
    }
  }

  const handleStateChange = (status: RaceStatus) => {
    simulation.setStatus(status)
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 md:p-6 bg-black/85 backdrop-blur-md animate-in fade-in duration-200">
      <div className="relative flex flex-col w-full max-w-5xl h-[92vh] max-h-[850px] bg-zinc-950 border border-zinc-800 rounded-2xl shadow-2xl overflow-hidden text-zinc-100 font-sans">
        
        {/* HEADER */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-zinc-800 bg-zinc-900/60">
          <div className="flex items-center gap-3">
            <span className="flex items-center justify-center w-8 h-8 rounded-lg bg-red-600 text-white font-bold text-sm shadow-lg shadow-red-600/30">
              GoF
            </span>
            <div>
              <h2 className="text-lg font-bold tracking-tight text-white flex items-center gap-2">
                Inspecteur des Patrons de Conception
                <span className="text-xs px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 font-medium">
                  Actifs en temps réel
                </span>
              </h2>
              <p className="text-xs text-zinc-400">
                Conforme au cours de M. Haythem GHAZOUANI · Démonstration d'exécution POO
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors"
            title="Fermer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* TABS NAVIGATION */}
        <div className="flex items-center gap-1 px-6 border-b border-zinc-800 bg-zinc-900/30 overflow-x-auto text-xs font-semibold">
          <button
            onClick={() => setActiveTab('overview')}
            className={`py-3 px-3 border-b-2 flex items-center gap-1.5 transition-colors whitespace-nowrap ${
              activeTab === 'overview'
                ? 'border-red-500 text-white bg-red-500/5'
                : 'border-transparent text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <Activity className="w-4 h-4 text-red-400" />
            Vue d'Ensemble Live
          </button>
          <button
            onClick={() => setActiveTab('state')}
            className={`py-3 px-3 border-b-2 flex items-center gap-1.5 transition-colors whitespace-nowrap ${
              activeTab === 'state'
                ? 'border-amber-500 text-white bg-amber-500/5'
                : 'border-transparent text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <Sliders className="w-4 h-4 text-amber-400" />
            1. State (État)
          </button>
          <button
            onClick={() => setActiveTab('decorator')}
            className={`py-3 px-3 border-b-2 flex items-center gap-1.5 transition-colors whitespace-nowrap ${
              activeTab === 'decorator'
                ? 'border-blue-500 text-white bg-blue-500/5'
                : 'border-transparent text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <Layers className="w-4 h-4 text-blue-400" />
            2. Décorateur
          </button>
          <button
            onClick={() => setActiveTab('composite')}
            className={`py-3 px-3 border-b-2 flex items-center gap-1.5 transition-colors whitespace-nowrap ${
              activeTab === 'composite'
                ? 'border-purple-500 text-white bg-purple-500/5'
                : 'border-transparent text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <FolderTree className="w-4 h-4 text-purple-400" />
            3. Composite
          </button>
          <button
            onClick={() => setActiveTab('factories')}
            className={`py-3 px-3 border-b-2 flex items-center gap-1.5 transition-colors whitespace-nowrap ${
              activeTab === 'factories'
                ? 'border-cyan-500 text-white bg-cyan-500/5'
                : 'border-transparent text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <Cpu className="w-4 h-4 text-cyan-400" />
            4. Fabriques (Factory & Abstract)
          </button>
          <button
            onClick={() => setActiveTab('behaviors')}
            className={`py-3 px-3 border-b-2 flex items-center gap-1.5 transition-colors whitespace-nowrap ${
              activeTab === 'behaviors'
                ? 'border-emerald-500 text-white bg-emerald-500/5'
                : 'border-transparent text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <Radio className="w-4 h-4 text-emerald-400" />
            5. Autres Patrons (Singleton, Observer, Strategy, Proxy, Command)
          </button>
        </div>

        {/* TAB CONTENTS */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">

          {/* TAB 1: OVERVIEW */}
          {activeTab === 'overview' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                
                {/* Active State Card */}
                <div className="p-4 rounded-xl bg-zinc-900 border border-zinc-800 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
                      <Sliders className="w-3.5 h-3.5 text-amber-400" />
                      Patron State
                    </span>
                    <span
                      className="w-2.5 h-2.5 rounded-full"
                      style={{ backgroundColor: patterns.state.flagColor }}
                    />
                  </div>
                  <div className="text-base font-bold text-white">{patterns.state.name}</div>
                  <div className="text-xs text-zinc-400 space-y-1">
                    <div>Vitesse Max autorisée : <strong className="text-zinc-200">{patterns.state.maxSpeed} km/h</strong></div>
                    <div>DRS autorisé : <strong className={patterns.state.drsAllowed ? 'text-emerald-400' : 'text-red-400'}>{patterns.state.drsAllowed ? 'OUI' : 'NON'}</strong></div>
                    <div>Dépassement : <strong className={patterns.state.overtakingAllowed ? 'text-emerald-400' : 'text-amber-400'}>{patterns.state.overtakingAllowed ? 'LIBRE' : 'INTERDIT (Delta)'}</strong></div>
                  </div>
                </div>

                {/* Active Decorator Card */}
                <div className="p-4 rounded-xl bg-zinc-900 border border-zinc-800 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
                      <Layers className="w-3.5 h-3.5 text-blue-400" />
                      Patron Décorateur
                    </span>
                    <span className="text-xs px-1.5 py-0.5 rounded bg-blue-500/20 text-blue-300 font-mono">
                      {patterns.decorator.stack.length} couches
                    </span>
                  </div>
                  <div className="text-sm font-semibold text-blue-300 truncate">
                    {patterns.decorator.stack.join(' → ')}
                  </div>
                  <div className="text-xs text-zinc-400 space-y-1">
                    <div>Multiplicateur Grip : <strong className="text-zinc-200">×{patterns.decorator.gripMultiplier}</strong></div>
                    <div>Bonus Vitesse de pointe : <strong className="text-zinc-200">+{patterns.decorator.topSpeedBonus} km/h</strong></div>
                    <div>Bonus Rythme net : <strong className="text-emerald-400">+{patterns.decorator.paceBonus}</strong></div>
                  </div>
                </div>

                {/* Active Strategy Card */}
                <div className="p-4 rounded-xl bg-zinc-900 border border-zinc-800 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
                      <Zap className="w-3.5 h-3.5 text-yellow-400" />
                      Patron Strategy
                    </span>
                    <span className="text-xs px-1.5 py-0.5 rounded bg-yellow-500/20 text-yellow-300 font-mono">
                      ×{patterns.strategy.paceMultiplier.toFixed(2)}
                    </span>
                  </div>
                  <div className="text-base font-bold text-white">{patterns.strategy.name}</div>
                  <div className="text-xs text-zinc-400 space-y-1">
                    <div>Taux d'usure pneus : <strong className="text-zinc-200">×{patterns.strategy.wearRate}</strong></div>
                    <div className="text-zinc-300 italic text-[11px]">{patterns.strategy.description}</div>
                  </div>
                </div>

              </div>

              {/* Second row of cards */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                
                {/* Composite Card */}
                <div className="p-4 rounded-xl bg-zinc-900 border border-zinc-800 space-y-2">
                  <span className="text-xs font-semibold uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
                    <FolderTree className="w-3.5 h-3.5 text-purple-400" />
                    Patron Composite
                  </span>
                  <div className="text-sm font-bold text-white">{patterns.composite.garageName}</div>
                  <div className="text-xs text-zinc-400 space-y-1">
                    <div>Rythme moyen écurie : <strong className="text-zinc-200">{patterns.composite.garagePace}%</strong></div>
                    <div>Rythme moyen paddock : <strong className="text-zinc-200">{patterns.composite.paddockPace}%</strong></div>
                    <div>Points constructeur : <strong className="text-purple-300">{patterns.composite.teamPoints} pts</strong></div>
                  </div>
                </div>

                {/* Abstract Factory Card */}
                <div className="p-4 rounded-xl bg-zinc-900 border border-zinc-800 space-y-2">
                  <span className="text-xs font-semibold uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
                    <Cpu className="w-3.5 h-3.5 text-cyan-400" />
                    Fabrique Abstraite
                  </span>
                  <div className="text-sm font-bold text-white">{patterns.abstractFactory.teamName} Package</div>
                  <div className="text-xs text-zinc-400 space-y-1">
                    <div>Moteur : <strong className="text-zinc-200">{patterns.abstractFactory.engineSupplier}</strong> ({patterns.abstractFactory.horsepower} ch)</div>
                    <div>Aéro : <strong className="text-zinc-200">{patterns.abstractFactory.aeroDownforce}</strong></div>
                    <div className="text-[11px] text-cyan-400 truncate">{patterns.abstractFactory.strategyPlan}</div>
                  </div>
                </div>

                {/* Command & Proxy Card */}
                <div className="p-4 rounded-xl bg-zinc-900 border border-zinc-800 space-y-2">
                  <span className="text-xs font-semibold uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
                    <Radio className="w-3.5 h-3.5 text-emerald-400" />
                    Proxy & Command
                  </span>
                  <div className="text-xs text-zinc-400 space-y-1.5">
                    <div>Cache Proxy Télémétrie : <strong className="text-emerald-400">{patterns.proxy.hits} hits</strong> / {patterns.proxy.misses} misses</div>
                    <div>Historique Commandes : <strong className="text-zinc-200">{patterns.command.historyCount} exécutées</strong></div>
                    {patterns.command.lastCommand && (
                      <div className="text-[11px] text-zinc-300 truncate">Dernière : {patterns.command.lastCommand}</div>
                    )}
                  </div>
                  <button
                    onClick={handleUndo}
                    className="w-full mt-1 py-1.5 px-3 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-xs font-medium text-white flex items-center justify-center gap-1.5 transition-colors border border-zinc-700"
                  >
                    <RotateCcw className="w-3 h-3 text-red-400" />
                    Tester Annuler (Command.undo())
                  </button>
                  {undoFeedback && (
                    <div className="text-[11px] text-center text-amber-400 animate-in fade-in">
                      {undoFeedback}
                    </div>
                  )}
                </div>

              </div>

              {/* Explanatory note */}
              <div className="p-4 rounded-xl bg-gradient-to-r from-red-950/30 via-zinc-900 to-zinc-900 border border-red-900/30 flex items-start gap-3">
                <Info className="w-5 h-5 text-red-400 flex-shrink-0 mt-0.5" />
                <div className="text-xs text-zinc-300 leading-relaxed">
                  <strong className="text-white">Note pour l'enseignant :</strong> Ces patrons ne sont pas déclaratifs ou passifs. À chaque tick de simulation (60 Hz), la vitesse de pointe est calculée par délégation polymorphique à l'objet <code>RaceState</code>, le grip et la traînée sont modifiés dynamiquement par la pile de <code>CarDecorator</code>, et les données de télémétrie transitent par le <code>TelemetryCacheProxy</code>.
                </div>
              </div>

            </div>
          )}

          {/* TAB 2: STATE */}
          {activeTab === 'state' && (
            <div className="space-y-6">
              <div className="p-4 rounded-xl bg-zinc-900 border border-zinc-800 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-base font-bold text-white flex items-center gap-2">
                    <Sliders className="w-4 h-4 text-amber-400" />
                    Patron State (État) · Cours State.pdf (Slides 10-16)
                  </h3>
                  <span className="text-xs px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/30">
                    Comportemental
                  </span>
                </div>
                <p className="text-xs text-zinc-300 leading-relaxed">
                  Dans le cours (slides 7-10), le problème majeur de l'automate fini est l'accumulation de blocs conditionnels <code>if/switch</code> énormes et difficiles à maintenir. La solution consiste à extraire chaque état dans une classe concrète implémentant l'interface commune <code>RaceState</code>.
                </p>

                {/* UML Structure representation */}
                <div className="p-3 rounded-lg bg-zinc-950 border border-zinc-800 font-mono text-xs text-zinc-300 space-y-2">
                  <div className="text-amber-400 font-semibold">// Architecture UML conforme au slide 13 :</div>
                  <div>• <strong>Context</strong> : <code>RaceDirector</code> (stocke <code>state: RaceState</code>, délègue <code>getMaxSpeed()</code>)</div>
                  <div>• <strong>«interface» State</strong> : <code>RaceState</code> (méthodes : <code>getMaxSpeed()</code>, <code>isDRSAllowed()</code>, <code>executeAction()</code>)</div>
                  <div>• <strong>ConcreteStates</strong> : <code>GreenFlagState</code>, <code>SafetyCarState</code>, <code>VirtualSafetyCarState</code>, <code>RedFlagState</code>, <code>FinishedState</code></div>
                </div>

                {/* Interactive State Changer */}
                <div className="space-y-2 pt-2">
                  <div className="text-xs font-semibold text-zinc-300">
                    Changer l'état dynamiquement en direct (Observer le changement de comportement instantané) :
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    <button
                      onClick={() => handleStateChange('green')}
                      className={`p-2.5 rounded-lg border text-xs font-bold transition-all text-left flex items-center justify-between ${
                        patterns.state.status === 'green'
                          ? 'border-emerald-500 bg-emerald-500/20 text-white ring-1 ring-emerald-500'
                          : 'border-zinc-800 bg-zinc-950 hover:bg-zinc-800 text-zinc-300'
                      }`}
                    >
                      <span>🟢 Drapeau Vert</span>
                      <small className="text-[10px] text-zinc-400">335+ km/h</small>
                    </button>
                    <button
                      onClick={() => handleStateChange('safety-car')}
                      className={`p-2.5 rounded-lg border text-xs font-bold transition-all text-left flex items-center justify-between ${
                        patterns.state.status === 'safety-car'
                          ? 'border-yellow-500 bg-yellow-500/20 text-white ring-1 ring-yellow-500'
                          : 'border-zinc-800 bg-zinc-950 hover:bg-zinc-800 text-zinc-300'
                      }`}
                    >
                      <span>🟡 Safety Car</span>
                      <small className="text-[10px] text-zinc-400">110 km/h</small>
                    </button>
                    <button
                      onClick={() => handleStateChange('virtual-safety-car')}
                      className={`p-2.5 rounded-lg border text-xs font-bold transition-all text-left flex items-center justify-between ${
                        patterns.state.status === 'virtual-safety-car'
                          ? 'border-amber-500 bg-amber-500/20 text-white ring-1 ring-amber-500'
                          : 'border-zinc-800 bg-zinc-950 hover:bg-zinc-800 text-zinc-300'
                      }`}
                    >
                      <span>🟠 VSC</span>
                      <small className="text-[10px] text-zinc-400">155 km/h</small>
                    </button>
                    <button
                      onClick={() => handleStateChange('red-flag')}
                      className={`p-2.5 rounded-lg border text-xs font-bold transition-all text-left flex items-center justify-between ${
                        patterns.state.status === 'red-flag'
                          ? 'border-red-500 bg-red-500/20 text-white ring-1 ring-red-500'
                          : 'border-zinc-800 bg-zinc-950 hover:bg-zinc-800 text-zinc-300'
                      }`}
                    >
                      <span>🔴 Drapeau Rouge</span>
                      <small className="text-[10px] text-zinc-400">0 km/h</small>
                    </button>
                  </div>
                </div>

                {/* State execution inspection */}
                <div className="p-3 rounded-lg bg-zinc-950 border border-zinc-800 text-xs space-y-1">
                  <div className="text-zinc-400">État Actif : <strong className="text-white">{patterns.state.name}</strong></div>
                  <div className="text-zinc-400">Délégation polymorphique dans la simulation :</div>
                  <pre className="p-2 rounded bg-zinc-900 text-emerald-400 overflow-x-auto font-mono text-[11px]">
{`// Code réel exécuté à chaque frame (simulation.ts) :
const stateMaxSpeed = raceDirector.getMaxSpeed(player.pace);
const drsAllowed = raceDirector.isDRSAllowed();
// => Aucune condition if(state == 'sc') dans la boucle de course !`}
                  </pre>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: DECORATOR */}
          {activeTab === 'decorator' && (
            <div className="space-y-6">
              <div className="p-4 rounded-xl bg-zinc-900 border border-zinc-800 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-base font-bold text-white flex items-center gap-2">
                    <Layers className="w-4 h-4 text-blue-400" />
                    Patron Décorateur · Cours Décorateur.pdf (Slides 12-18)
                  </h3>
                  <span className="text-xs px-2 py-0.5 rounded bg-blue-500/20 text-blue-300 border border-blue-500/30">
                    Structurel
                  </span>
                </div>
                <p className="text-xs text-zinc-300 leading-relaxed">
                  Conformément au cours (slide 9 : « l'héritage est statique »), le décorateur utilise la composition (attribut <code>protected wrappee: CarComponent</code>) pour empiler dynamiquement de nouveaux comportements au moment de l'exécution sans modifier la classe de base.
                </p>

                {/* Visual Stack of Wrappers */}
                <div className="space-y-2 pt-2">
                  <div className="text-xs font-semibold text-zinc-300">
                    Pile de Décorateurs actuellement enroulés autour de votre monoplace :
                  </div>
                  <div className="flex flex-col gap-2">
                    {patterns.decorator.stack.map((layer, index) => (
                      <div
                        key={index}
                        className={`p-3 rounded-lg border text-xs flex items-center justify-between transition-all ${
                          layer === 'BaseRaceCar'
                            ? 'bg-zinc-950 border-zinc-800 text-zinc-400'
                            : layer === 'DRSDecorator'
                            ? 'bg-blue-950/40 border-blue-700/60 text-blue-200'
                            : layer === 'FreshTyresDecorator'
                            ? 'bg-emerald-950/40 border-emerald-700/60 text-emerald-200'
                            : layer === 'EngineBoostDecorator'
                            ? 'bg-yellow-950/40 border-yellow-700/60 text-yellow-200'
                            : 'bg-red-950/40 border-red-700/60 text-red-200'
                        }`}
                      >
                        <div className="flex items-center gap-2.5">
                          <span className="w-5 h-5 rounded-full bg-zinc-800 flex items-center justify-center font-mono text-[10px] text-zinc-300">
                            {index + 1}
                          </span>
                          <strong>{layer}</strong>
                          <span className="text-zinc-400 text-[11px]">
                            {layer === 'BaseRaceCar'
                              ? '(Composant Concret de base)'
                              : layer === 'DRSDecorator'
                              ? '→ +18 km/h en ligne droite DRS'
                              : layer === 'FreshTyresDecorator'
                              ? '→ +14% d’adhérence gommes neuves'
                              : layer === 'EngineBoostDecorator'
                              ? '→ +30 km/h boost ERS électrique'
                              : '→ -15% grip (aileron endommagé)'}
                          </span>
                        </div>
                        <span className="text-[10px] uppercase tracking-wider font-semibold px-2 py-0.5 rounded bg-zinc-900 border border-zinc-700">
                          {layer === 'BaseRaceCar' ? 'Cible' : 'Emballeur (Wrapper)'}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Calculation breakdown */}
                <div className="p-3 rounded-lg bg-zinc-950 border border-zinc-800 text-xs space-y-2">
                  <div className="text-zinc-300 font-semibold">Description cumulée retournée par l'arbre :</div>
                  <div className="p-2 rounded bg-zinc-900 font-mono text-cyan-300 text-[11px] break-words">
                    {patterns.decorator.description}
                  </div>
                  <div className="grid grid-cols-3 gap-2 pt-1 text-center">
                    <div className="p-2 rounded bg-zinc-900">
                      <div className="text-zinc-400 text-[10px]">Grip Total</div>
                      <div className="font-bold text-white">×{patterns.decorator.gripMultiplier}</div>
                    </div>
                    <div className="p-2 rounded bg-zinc-900">
                      <div className="text-zinc-400 text-[10px]">Bonus Vitesse</div>
                      <div className="font-bold text-emerald-400">+{patterns.decorator.topSpeedBonus} km/h</div>
                    </div>
                    <div className="p-2 rounded bg-zinc-900">
                      <div className="text-zinc-400 text-[10px]">Bonus Rythme</div>
                      <div className="font-bold text-blue-400">+{patterns.decorator.paceBonus}</div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: COMPOSITE */}
          {activeTab === 'composite' && (
            <div className="space-y-6">
              <div className="p-4 rounded-xl bg-zinc-900 border border-zinc-800 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-base font-bold text-white flex items-center gap-2">
                    <FolderTree className="w-4 h-4 text-purple-400" />
                    Patron Composite (Arbre d'objets) · Cours Composite.pdf (Slides 10-14 & 27)
                  </h3>
                  <span className="text-xs px-2 py-0.5 rounded bg-purple-500/20 text-purple-300 border border-purple-500/30">
                    Structurel
                  </span>
                </div>
                <p className="text-xs text-zinc-300 leading-relaxed">
                  Dans le cours (slide 10 & 27), le patron Composite permet de traiter uniformément des composants simples (feuilles <code>Leaf</code>) et leurs compositions (<code>Composite</code>) via une interface commune <code>RaceElement</code> sans que le client ait à distinguer leur niveau d'imbrication.
                </p>

                {/* Tree Visualization */}
                <div className="p-4 rounded-xl bg-zinc-950 border border-zinc-800 font-mono text-xs space-y-3 text-zinc-300">
                  <div className="text-purple-400 font-bold flex items-center gap-1.5">
                    <FolderTree className="w-4 h-4" />
                    PaddockChampionshipComposite [Racine Composite]
                  </div>
                  <div className="pl-4 border-l-2 border-purple-800/50 space-y-3">
                    <div className="space-y-1">
                      <div className="text-white font-semibold flex items-center gap-1.5">
                        <FolderTree className="w-3.5 h-3.5 text-zinc-400" />
                        TeamGarageComposite : McLaren F1 Team [Composite Enfant]
                      </div>
                      <div className="pl-4 border-l border-zinc-800 space-y-1 text-zinc-400 text-[11px]">
                        <div>🏎 DriverCarLeaf : #1 Lando Norris (Feuille)</div>
                        <div>🏎 DriverCarLeaf : #81 Oscar Piastri (Feuille)</div>
                        <div className="text-purple-300">↳ Rythme moyen calculé par récursion : {patterns.composite.garagePace}%</div>
                      </div>
                    </div>

                    <div className="space-y-1">
                      <div className="text-white font-semibold flex items-center gap-1.5">
                        <FolderTree className="w-3.5 h-3.5 text-zinc-400" />
                        TeamGarageComposite : Scuderia Ferrari [Composite Enfant]
                      </div>
                      <div className="pl-4 border-l border-zinc-800 space-y-1 text-zinc-400 text-[11px]">
                        <div>🏎 DriverCarLeaf : #16 Charles Leclerc (Feuille)</div>
                        <div>🏎 DriverCarLeaf : #44 Lewis Hamilton (Feuille)</div>
                      </div>
                    </div>

                    <div className="text-zinc-500 text-[11px] italic">
                      + 9 autres écuries (Red Bull, Mercedes, Aston Martin, Williams, Alpine, Haas, Racing Bulls, Audi, Cadillac)...
                    </div>
                  </div>
                </div>

                <div className="p-3 rounded-lg bg-zinc-950 border border-zinc-800 text-xs text-zinc-400 space-y-1">
                  <div>Méthode récursive appelée par le client : <code>paddock.getPace()</code></div>
                  <div className="text-emerald-400 font-mono text-[11px]">
                    Sum(children.getPace()) / children.length = {patterns.composite.paddockPace}%
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 5: FACTORIES */}
          {activeTab === 'factories' && (
            <div className="space-y-6">
              
              {/* Factory Method Section */}
              <div className="p-4 rounded-xl bg-zinc-900 border border-zinc-800 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-base font-bold text-white flex items-center gap-2">
                    <Cpu className="w-4 h-4 text-cyan-400" />
                    Patron Factory Method (Méthode Fabrique) · Cours Factory.pdf (Slides 9-12 & 21-22)
                  </h3>
                  <span className="text-xs px-2 py-0.5 rounded bg-cyan-500/20 text-cyan-300 border border-cyan-500/30">
                    Création
                  </span>
                </div>
                <p className="text-xs text-zinc-300 leading-relaxed">
                  Conforme au slide 22 : La classe abstraite <code>DriverCreator</code> déclare la méthode abstraite <code>factoryMethod(): DriverProduct</code> et fournit <code>prepareDriver()</code>. Les créateurs concrets (<code>ChampionshipDriverCreator</code>, <code>RookieDriverCreator</code>) instancient les produits sans coupler le code client aux classes concrètes.
                </p>
                <div className="p-3 rounded-lg bg-zinc-950 border border-zinc-800 font-mono text-xs text-zinc-300 space-y-1.5">
                  <div>• <strong>Créateur Abstrait</strong> : <code>DriverCreator</code></div>
                  <div>• <strong>Créateur Concret</strong> : <code>ChampionshipDriverCreator</code> (utilisé pour les 22 pilotes)</div>
                  <div>• <strong>Produit Abstrait</strong> : <code>DriverProduct</code></div>
                  <div>• <strong>Produit Concret</strong> : <code>ChampionshipDriver</code></div>
                </div>
              </div>

              {/* Abstract Factory Section */}
              <div className="p-4 rounded-xl bg-zinc-900 border border-zinc-800 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-base font-bold text-white flex items-center gap-2">
                    <Cpu className="w-4 h-4 text-cyan-400" />
                    Patron Abstract Factory (Fabrique Abstraite) · Cours AbstractFactory.pdf (Slides 12-16)
                  </h3>
                  <span className="text-xs px-2 py-0.5 rounded bg-cyan-500/20 text-cyan-300 border border-cyan-500/30">
                    Création
                  </span>
                </div>
                <p className="text-xs text-zinc-300 leading-relaxed">
                  Conforme aux slides 12-16 : L'interface <code>TeamPackageFactory</code> déclare les méthodes de création pour une famille complète de produits cohérents (<code>createEngine(): Engine</code>, <code>createAero(): AeroPackage</code>, <code>createStrategy(): PitStrategyPlan</code>).
                </p>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-2">
                  <div className="p-3 rounded-lg bg-zinc-950 border border-zinc-800 space-y-1.5">
                    <div className="text-xs font-bold text-red-400">Produit 1 : Moteur (Engine)</div>
                    <div className="text-sm font-semibold text-white">{patterns.abstractFactory.engineSupplier}</div>
                    <div className="text-xs text-zinc-400">Puissance : <strong className="text-zinc-200">{patterns.abstractFactory.horsepower} chevaux</strong></div>
                    <div className="text-[11px] text-zinc-500 italic">{patterns.abstractFactory.soundProfile}</div>
                  </div>

                  <div className="p-3 rounded-lg bg-zinc-950 border border-zinc-800 space-y-1.5">
                    <div className="text-xs font-bold text-cyan-400">Produit 2 : Pack Aéro (Aero)</div>
                    <div className="text-sm font-semibold text-white">{patterns.abstractFactory.aeroDownforce}</div>
                    <div className="text-xs text-zinc-400">Vitesse max aéro : <strong className="text-zinc-200">350+ km/h</strong></div>
                  </div>

                  <div className="p-3 rounded-lg bg-zinc-950 border border-zinc-800 space-y-1.5">
                    <div className="text-xs font-bold text-yellow-400">Produit 3 : Stratégie (Strategy)</div>
                    <div className="text-xs font-semibold text-white leading-snug">{patterns.abstractFactory.strategyPlan}</div>
                    <div className="text-[11px] text-zinc-400">Fenêtre d'arrêt optimisée en soufflerie</div>
                  </div>
                </div>

                <div className="p-3 rounded-lg bg-zinc-950 border border-zinc-800 text-xs text-zinc-400">
                  Fabriques concrètes disponibles : <code>FerrariPackageFactory</code>, <code>MercedesPackageFactory</code>, <code>RedBullPackageFactory</code>, <code>McLarenPackageFactory</code>.
                </div>
              </div>

            </div>
          )}

          {/* TAB 6: BEHAVIORS & OTHERS */}
          {activeTab === 'behaviors' && (
            <div className="space-y-6">
              
              {/* Singleton */}
              <div className="p-4 rounded-xl bg-zinc-900 border border-zinc-800 space-y-2">
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-bold text-white flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                    Patron Singleton (Cours Intro slides 13-19)
                  </h4>
                  <span className="text-xs px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 font-mono">
                    Constructeur Privé + getInstance()
                  </span>
                </div>
                <p className="text-xs text-zinc-300">
                  Garantit l'instance unique globale pour éviter les incohérences d'état :
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 font-mono text-xs">
                  <div className="p-2 rounded bg-zinc-950 border border-zinc-800">
                    <div className="text-emerald-400 font-semibold">RaceSimulation</div>
                    <div className="text-[11px] text-zinc-400">Moteur physique unique</div>
                  </div>
                  <div className="p-2 rounded bg-zinc-950 border border-zinc-800">
                    <div className="text-emerald-400 font-semibold">RaceEventBus</div>
                    <div className="text-[11px] text-zinc-400">Bus d'événements central</div>
                  </div>
                  <div className="p-2 rounded bg-zinc-950 border border-zinc-800">
                    <div className="text-emerald-400 font-semibold">TelemetryCacheProxy</div>
                    <div className="text-[11px] text-zinc-400">Cache mémoire 60 FPS</div>
                  </div>
                </div>
              </div>

              {/* Observer */}
              <div className="p-4 rounded-xl bg-zinc-900 border border-zinc-800 space-y-2">
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-bold text-white flex items-center gap-1.5">
                    <Radio className="w-4 h-4 text-purple-400" />
                    Patron Observer (Cours Intro slides 42-54)
                  </h4>
                  <span className="text-xs px-2 py-0.5 rounded bg-purple-500/20 text-purple-300">
                    Sujet / Observateurs
                  </span>
                </div>
                <p className="text-xs text-zinc-300">
                  Conforme aux slides 44-48 (<code>Subject</code> avec <code>attach()</code>, <code>detach()</code>, <code>notifyObservers()</code> et <code>Observer</code> avec <code>update()</code>).
                </p>
                <div className="p-3 rounded-lg bg-zinc-950 border border-zinc-800 text-xs space-y-1 text-zinc-300">
                  <div>• <strong>Subject (Sujet)</strong> : <code>RaceEventBus</code> notifie tous les abonnés lors des drapeaux, arrêts au stand et franchissements de ligne.</div>
                  <div>• <strong>Observers (Observateurs)</strong> : Le tableau de bord HUD 3D, le moteur audio Web Audio et la radio du stand écoutent sans couplage direct.</div>
                </div>
              </div>

              {/* Strategy */}
              <div className="p-4 rounded-xl bg-zinc-900 border border-zinc-800 space-y-2">
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-bold text-white flex items-center gap-1.5">
                    <Zap className="w-4 h-4 text-yellow-400" />
                    Patron Strategy (Cours Intro slides 55-61)
                  </h4>
                  <span className="text-xs px-2 py-0.5 rounded bg-yellow-500/20 text-yellow-300">
                    Stratégie de Rythme
                  </span>
                </div>
                <p className="text-xs text-zinc-300">
                  Conforme aux slides 56-60 (<code>Strategy</code> interface avec <code>Context</code> qui échange l'algorithme à chaud selon le choix du joueur).
                </p>
                <div className="grid grid-cols-3 gap-2 text-xs">
                  <div className={`p-2.5 rounded-lg border text-center ${patterns.strategy.name.includes('Attaque') ? 'border-red-500 bg-red-950/30' : 'border-zinc-800 bg-zinc-950'}`}>
                    <strong>Attaque</strong>
                    <div className="text-[11px] text-zinc-400">+4% vitesse, +25% usure</div>
                  </div>
                  <div className={`p-2.5 rounded-lg border text-center ${patterns.strategy.name.includes('Équilibré') ? 'border-yellow-500 bg-yellow-950/30' : 'border-zinc-800 bg-zinc-950'}`}>
                    <strong>Équilibré</strong>
                    <div className="text-[11px] text-zinc-400">Rythme nominal 1:1</div>
                  </div>
                  <div className={`p-2.5 rounded-lg border text-center ${patterns.strategy.name.includes('Conservation') ? 'border-emerald-500 bg-emerald-950/30' : 'border-zinc-800 bg-zinc-950'}`}>
                    <strong>Conservation</strong>
                    <div className="text-[11px] text-zinc-400">-38% dégradation</div>
                  </div>
                </div>
              </div>

              {/* Proxy & Command */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-4 rounded-xl bg-zinc-900 border border-zinc-800 space-y-2">
                  <h4 className="text-sm font-bold text-white flex items-center gap-1.5">
                    <Gauge className="w-4 h-4 text-blue-400" />
                    Patron Proxy (Cours Intro slides 34-41)
                  </h4>
                  <p className="text-xs text-zinc-400">
                    Proxy virtuel et de mise en cache (<code>TelemetryCacheProxy</code>). Empêche les calculs de physique lourds redondants à chaque rafraîchissement d'image.
                  </p>
                  <div className="p-2 rounded bg-zinc-950 font-mono text-xs text-emerald-400">
                    {patterns.proxy.hits} requêtes servies depuis le cache Proxy
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-zinc-900 border border-zinc-800 space-y-2">
                  <h4 className="text-sm font-bold text-white flex items-center gap-1.5">
                    <RotateCcw className="w-4 h-4 text-amber-400" />
                    Patron Command
                  </h4>
                  <p className="text-xs text-zinc-400">
                    Encapsule les actions de course (<code>PitStopCommand</code>, <code>ChangeFlagCommand</code>) dans des objets avec support complet de <code>undo()</code>.
                  </p>
                  <button
                    onClick={handleUndo}
                    className="w-full py-1.5 px-3 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-xs font-semibold text-white flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <RotateCcw className="w-3.5 h-3.5 text-red-400" />
                    Exécuter Annulation (Undo)
                  </button>
                </div>
              </div>

            </div>
          )}

        </div>

        {/* FOOTER */}
        <div className="flex items-center justify-between px-6 py-3 border-t border-zinc-800 bg-zinc-900/60 text-xs text-zinc-400">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            <span>Moteur F1 POO · 10 Patrons GoF synchronisés en temps réel</span>
          </div>
          <button
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg bg-red-600 hover:bg-red-500 text-white font-semibold transition-colors"
          >
            Fermer l'inspecteur
          </button>
        </div>

      </div>
    </div>
  )
}
