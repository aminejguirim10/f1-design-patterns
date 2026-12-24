import {
  CarComponent,
  BaseRaceCar,
  DRSDecorator,
  FreshTyresDecorator,
  EngineBoostDecorator,
  AeroDamageDecorator,
  Driver,
  ChampionshipDriverCreator,
  GRID,
  PitStopCommand,
  ChangeFlagCommand,
  RaceCommandInvoker,
  RaceEventBus,
  RaceStatus,
  Tyre,
  raceDirector,
  PaddockChampionshipComposite,
  TeamGarageComposite,
  buildChampionshipPaddock,
  getTeamPackageFactory,
  TeamPackageFactory,
  StrategyContext,
  AttackStrategy,
  BalancedStrategy,
  TyreSavingStrategy,
  TelemetryCacheProxy,
  TelemetryData,
} from '@/lib/race/patterns'

import { CornerApex, TrackId, computeGearAndRpm, getTrack, isInDrsZone } from '@/lib/race/track'

export type DrivingInput = { accelerate: boolean; brake: boolean; left: boolean; right: boolean; boost: boolean }
export type RaceSession = 'practice' | 'qualifying' | 'race'
export type PaceMode = 'attack' | 'balanced' | 'conserve'
export type SimCar = {
  id: string
  name: string
  number: number
  color: string
  team: string
  pace: number
  progress: number
  lane: number
  lateralVelocity: number
  steeringAngle: number
  passingCarId?: string
  passingLane?: number
  speed: number
  isPlayer: boolean
  retired?: boolean
  pitTimer?: number
}

export type PatternDiagnostics = {
  state: {
    name: string
    status: RaceStatus
    flagColor: string
    maxSpeed: number
    drsAllowed: boolean
    overtakingAllowed: boolean
  }
  decorator: {
    stack: string[]
    description: string
    paceBonus: number
    gripMultiplier: number
    topSpeedBonus: number
  }
  composite: {
    garageName: string
    garagePace: number
    paddockPace: number
    teamPoints: number
  }
  abstractFactory: {
    teamName: string
    engineSupplier: string
    horsepower: number
    soundProfile: string
    aeroDownforce: string
    strategyPlan: string
  }
  strategy: {
    name: string
    description: string
    paceMultiplier: number
    wearRate: number
  }
  proxy: {
    telemetry: TelemetryData
    hits: number
    misses: number
  }
  command: {
    historyCount: number
    lastCommand: string | null
  }
}

export type RaceSnapshot = {
  cars: SimCar[]
  speed: number
  lap: number
  totalLaps: number
  session: RaceSession
  trackId: TrackId
  position: number
  overtakes: number
  playerGap: string
  retiredCount: number
  pitAvailable: boolean
  pitPhase: 'entry' | 'service' | 'exit' | null
  boost: number
  running: boolean
  finished: boolean
  status: RaceStatus
  tire: Tyre
  tireAge: number
  tyreLife: number
  pitTimer: number
  aeroDamageRemaining: number
  inDrsZone: boolean
  drsActive: boolean
  inSlipstream: boolean
  isBraking: boolean
  gear: number
  rpm: number
  engine: string
  garage: string
  pace: string
  paceMode: PaceMode
  raceDistance: number
  raceTime: number
  currentLapTime: number
  lastLapTime: number | null
  bestLapTime: number | null
  patterns: PatternDiagnostics
}

const cornerApexes = [
  { progress: 0.075, speedRatio: 0.62 },
  { progress: 0.19, speedRatio: 0.85 },
  { progress: 0.31, speedRatio: 0.85 },
  { progress: 0.43, speedRatio: 0.69 },
  { progress: 0.56, speedRatio: 0.62 },
  { progress: 0.68, speedRatio: 0.9 },
  { progress: 0.82, speedRatio: 0.9 },
  { progress: 0.94, speedRatio: 0.69 },
]
const TRACK_LENGTH_METERS = 700
// Scales how fast cars travel along the visual spline so laps and overtakes
// stay readable to the eye while keeping the F1 speedometer and collision boxes realistic.
const VISUAL_SPEED_SCALE = 0.62
const LANE_METERS = 3.15
const CAR_LENGTH_METERS = 5.5
const CAR_WIDTH_METERS = 1.9
const CAR_LEN = CAR_LENGTH_METERS / TRACK_LENGTH_METERS
const CAR_WID = CAR_WIDTH_METERS / LANE_METERS
const GRID_FRONT_PROGRESS = 0.07
const GRID_SLOT_SPACING = 4 / TRACK_LENGTH_METERS
const GRID_LANE_OFFSET = 0.34

function signedLapGap(fromProgress: number, toProgress: number) {
  const gap = toProgress - fromProgress
  return gap - Math.round(gap)
}

function clampLane(lane: number) {
  return Math.max(-0.68, Math.min(0.68, lane))
}
function cornerSpeedLimit(progress: number, maxSpeed: number, corners: CornerApex[]) {
  const lapPosition = ((progress % 1) + 1) % 1
  const brakingDeceleration = 26
  let safeSpeed = maxSpeed

  for (const apex of corners) {
    let distanceToApex = apex.progress - lapPosition
    if (distanceToApex <= 0) distanceToApex += 1
    const distanceMeters = distanceToApex * TRACK_LENGTH_METERS
    const apexSpeedMs = (maxSpeed * apex.speedRatio) / 3.6
    const safeSpeedMs = Math.sqrt(apexSpeedMs ** 2 + 2 * brakingDeceleration * distanceMeters)
    safeSpeed = Math.min(safeSpeed, safeSpeedMs * 3.6)
  }

  return safeSpeed
}

/**
 * Moteur de simulation F1 - Implémente le patron SINGLETON
 * Coordonne activement tous les autres patrons GoF.
 */
export class RaceSimulation {
  private static instance: RaceSimulation

  // 1. Factory Method : instanciation des pilotes
  private driverCreator = new ChampionshipDriverCreator()
  private cars: SimCar[] = []

  // 2. Abstract Factory : création de la famille mécanique (Moteur, Aéro, Stratégie)
  private teamFactory: TeamPackageFactory = getTeamPackageFactory('McLaren')
  private cachedEngine = this.teamFactory.createEngine()
  private cachedAero = this.teamFactory.createAero()
  private cachedStrategy = this.teamFactory.createStrategy()

  private updateFactoryProducts() {
    this.cachedEngine = this.teamFactory.createEngine()
    this.cachedAero = this.teamFactory.createAero()
    this.cachedStrategy = this.teamFactory.createStrategy()
  }

  // 3. Composite : hiérarchie Paddock -> Écurie -> Pilotes
  private paddock: PaddockChampionshipComposite = buildChampionshipPaddock()
  private teamGarage: TeamGarageComposite = new TeamGarageComposite('McLaren F1 Team', '#ff8700')

  // 4. Command : historique des ordres de stands et drapeaux
  private readonly commands = new RaceCommandInvoker()

  // 5. Strategy : contexte de stratégie de rythme et dégradation
  private strategyContext = new StrategyContext(new BalancedStrategy())
  private paceMode: PaceMode = 'balanced'

  // 6. Décorateur dynamique pour la monoplace du joueur
  private playerCarComponent: CarComponent = new BaseRaceCar(95, 'McLaren')
  private freshTyresCooldown = 0
  private damageCooldown = 0

  // 7. Proxy : service de télémétrie virtuel avec mise en cache
  private telemetryProxy = TelemetryCacheProxy.getInstance()

  // État de course
  private speed = 0
  private lap = 1
  private distance = 0
  private raceTime = 0
  private currentLapTime = 0
  private lastLapTime: number | null = null
  private bestLapTime: number | null = null
  private boost = 100
  private running = false
  private finished = false
  private tire: Tyre = 'SOFT'
  private selectedStartingTire: Tyre = 'SOFT'
  private tireAge = 0
  private inDrsZone = false
  private drsActive = false
  private inSlipstream = false
  private isBraking = false
  private pitTimer = 0
  private pitPhase: 'entry' | 'service' | 'exit' | null = null
  private nextPitTire: Tyre = 'MEDIUM'
  private safetyCarTimer = 0
  private crashCooldown = 18
  private readonly collisionCooldowns = new Map<string, number>()
  private totalLaps = 1
  private raceLaps = 3
  private selectedDriverId = '1'
  private selectedTrackId: TrackId = 'monaco'
  private session: RaceSession = 'practice'
  private qualifyingGridOrder: string[] | null = null
  private overtakes = 0
  private lastPlayerPosition = 22

  private constructor() {
    this.reset()
  }

  public static getInstance(): RaceSimulation {
    return (this.instance ??= new RaceSimulation())
  }

  public start() {
    if (!this.finished) this.running = true
  }

  public pause() {
    this.running = false
  }

  public setSession(session: RaceSession) {
    if (this.running || this.finished || this.raceTime > 0) return false
    if (session === 'practice' || session === 'qualifying') this.qualifyingGridOrder = null
    this.session = session
    this.totalLaps = session === 'race' ? this.raceLaps : 1
    this.reset()
    return true
  }

  public setRaceLaps(laps: number) {
    if (this.running || this.finished || this.raceTime > 0 || ![3, 5, 10, 20].includes(laps)) return false
    this.raceLaps = laps
    if (this.session === 'race') {
      this.totalLaps = laps
      this.reset()
    }
    return true
  }

  public advanceWeekend() {
    if (!this.finished) return false
    const nextSession: RaceSession | null =
      this.session === 'practice' ? 'qualifying' : this.session === 'qualifying' ? 'race' : null
    if (!nextSession) return false
    if (this.session === 'qualifying') {
      this.qualifyingGridOrder ??= this.getClassificationOrder()
    }
    this.session = nextSession
    this.totalLaps = nextSession === 'race' ? this.raceLaps : 1
    this.reset()
    return true
  }

  public restartWeekend() {
    this.qualifyingGridOrder = null
    this.session = 'practice'
    this.totalLaps = 1
    this.reset()
  }

  public setPlayerDriver(driverId: string) {
    if (this.running || this.finished || this.raceTime > 0 || !GRID.some((driver) => driver.id === driverId)) return false
    this.selectedDriverId = driverId
    const found = GRID.find((d) => d.id === driverId)
    if (found) {
      // Met à jour l'Abstract Factory selon l'écurie du pilote choisi
      this.teamFactory = getTeamPackageFactory(found.team)
      this.updateFactoryProducts()
      this.teamGarage = new TeamGarageComposite(found.team, found.color)
    }
    this.reset()
    return true
  }

  public setStartingTire(tire: Tyre) {
    if (this.running || this.finished || this.raceTime > 0) return false
    this.selectedStartingTire = tire
    this.tire = tire
    this.tireAge = 0
    return true
  }

  public setTrack(trackId: TrackId) {
    if (this.running || this.finished || this.raceTime > 0) return false
    this.selectedTrackId = trackId
    this.reset()
    return true
  }

  public getTrackId(): TrackId {
    return this.selectedTrackId
  }

  public setPaceMode(mode: PaceMode) {
    this.paceMode = mode
    // Utilisation dynamique du patron STRATEGY
    if (mode === 'attack') this.strategyContext.setStrategy(new AttackStrategy())
    else if (mode === 'conserve') this.strategyContext.setStrategy(new TyreSavingStrategy())
    else this.strategyContext.setStrategy(new BalancedStrategy())
    return true
  }

  public undoLastCommand() {
    const undone = this.commands.undoLast()
    if (undone) {
      RaceEventBus.getInstance().publish({
        type: 'race:command',
        message: `Action annulée (Undo) : ${undone.describe()}`,
      })
    }
    return undone
  }

  public reset() {
    const qualifyingRanks = this.session === 'race' && this.qualifyingGridOrder
      ? new Map(this.qualifyingGridOrder.map((driverId, rank) => [driverId, rank]))
      : null
    const startingGrid = [...GRID].sort((a, b) => {
      const aRank = qualifyingRanks?.get(a.id)
      const bRank = qualifyingRanks?.get(b.id)
      if (aRank !== undefined && bRank !== undefined) return aRank - bRank
      if (aRank !== undefined) return -1
      if (bRank !== undefined) return 1
      return b.pace - a.pace || a.number - b.number
    })
    this.cars = startingGrid.map((driver, index) => {
      const isPlayer = driver.id === this.selectedDriverId
      return {
        id: driver.id,
        name: driver.name,
        number: driver.number,
        team: driver.team,
        color: driver.color,
        pace: driver.pace,
        progress: GRID_FRONT_PROGRESS - index * GRID_SLOT_SPACING,
        lane: index % 2 === 0 ? -GRID_LANE_OFFSET : GRID_LANE_OFFSET,
        lateralVelocity: 0,
        steeringAngle: 0,
        speed: 0,
        isPlayer,
      }
    })

    const playerCar = this.cars.find((c) => c.isPlayer)!
    this.teamFactory = getTeamPackageFactory(playerCar.team)
    this.updateFactoryProducts()

    // Initialisation Décorateur (monoplace de base + pneus neufs)
    this.playerCarComponent = new FreshTyresDecorator(new BaseRaceCar(playerCar.pace, playerCar.team))
    this.freshTyresCooldown = 45 // Pneus neufs actifs 45 secondes

    this.speed = 0
    this.lap = 1
    this.distance = 0
    this.raceTime = 0
    this.currentLapTime = 0
    this.lastLapTime = null
    this.bestLapTime = null
    this.boost = 100
    this.running = false
    this.finished = false
    this.tire = this.selectedStartingTire
    this.tireAge = 0
    this.inDrsZone = false
    this.drsActive = false
    this.inSlipstream = false
    this.isBraking = false
    this.pitTimer = 0
    this.pitPhase = null
    this.safetyCarTimer = 0
    this.crashCooldown = 18
    this.overtakes = 0
    this.lastPlayerPosition = this.cars.findIndex((car) => car.isPlayer) + 1
    this.damageCooldown = 0
    this.collisionCooldowns.clear()

    // Patron State : réinitialisation en drapeau vert
    raceDirector.transition('green')

    const sessionName =
      this.session === 'practice' ? 'Essais libres' : this.session === 'qualifying' ? 'Qualifications' : 'Grand Prix'
    RaceEventBus.getInstance().publish({
      type: 'race:command',
      message: `${sessionName} · ${this.totalLaps} ${this.totalLaps > 1 ? 'tours' : 'tour'} pour signer votre meilleur chrono.`,
    })
  }

  public setStatus(status: RaceStatus) {
    // Patron Command : encapsulate state change
    const cmd = new ChangeFlagCommand(status)
    this.commands.run(cmd)

    if (status === 'safety-car' || status === 'virtual-safety-car' || status === 'green') {
      this.safetyCarTimer = 0
    }
  }

  public pitStop() {
    const player = this.cars.find((car) => car.isPlayer)!
    const lapPosition = ((player.progress % 1) + 1) % 1
    const pitApproach = lapPosition > 0.94 || lapPosition < 0.06
    if (
      !this.running ||
      this.pitTimer > 0 ||
      !pitApproach ||
      raceDirector.status === 'red-flag' ||
      raceDirector.status === 'finished'
    ) {
      return false
    }

    const next: Tyre = this.tire === 'SOFT' ? 'MEDIUM' : this.tire === 'MEDIUM' ? 'HARD' : 'SOFT'
    const driver: Driver = {
      id: player.id,
      name: player.name,
      number: player.number,
      team: player.team,
      color: player.color,
      position: 1,
      gap: 'LEADER',
      tire: this.tire,
      tireAge: this.tireAge,
      laps: this.lap,
      pace: player.pace,
      pitting: false,
    }

    // Patron Command : exécution de l'ordre d'arrêt aux stands
    const command = new PitStopCommand(driver, next, (message) =>
      RaceEventBus.getInstance().publish({ type: 'race:command', message })
    )
    this.commands.run(command)

    this.pitTimer = 7.2
    this.pitPhase = 'entry'
    this.nextPitTire = next
    return true
  }

  public getCars(): readonly SimCar[] {
    return this.cars
  }

  public getPlayerCar(): SimCar | undefined {
    return this.cars.find((car) => car.isPlayer)
  }

  public getSpeed(): number {
    return this.speed
  }

  public isRunning(): boolean {
    return this.running
  }

  public advance(dt: number, input: DrivingInput): RaceSnapshot {
    if (!this.running || this.finished) return this.snapshot()
    const delta = Math.min(dt, 0.05)
    const player = this.cars.find((car) => car.isPlayer)!
    if (player.retired) {
      player.speed = 0
      this.speed = 0
      return this.snapshot()
    }

    const trafficFrame = this.cars.map((car) => ({
      id: car.id,
      progress: car.progress,
      lane: car.lane,
      speed: car.speed,
      retired: Boolean(car.retired),
    }))

    this.crashCooldown = Math.max(0, this.crashCooldown - delta)
    if (this.freshTyresCooldown > 0) this.freshTyresCooldown = Math.max(0, this.freshTyresCooldown - delta)
    if (this.damageCooldown > 0) this.damageCooldown = Math.max(0, this.damageCooldown - delta)

    if (raceDirector.status === 'safety-car' && this.safetyCarTimer > 0)
      this.safetyCarTimer = Math.max(0, this.safetyCarTimer - delta)
    if (raceDirector.status === 'virtual-safety-car' && this.safetyCarTimer > 0)
      this.safetyCarTimer = Math.max(0, this.safetyCarTimer - delta)

    const completedLapsBefore = Math.floor(this.distance)
    this.raceTime += delta

    // Gestion du Pit Stop
    if (this.pitTimer > 0) {
      const previousPitTimer = this.pitTimer
      this.pitTimer = Math.max(0, this.pitTimer - delta)
      if (previousPitTimer > 4.8 && this.pitTimer <= 4.8) this.pitPhase = 'service'
      if (previousPitTimer > 1.8 && this.pitTimer <= 1.8) this.pitPhase = 'exit'
      if (this.pitTimer === 0) {
        this.tire = this.nextPitTire
        this.tireAge = 0
        this.pitPhase = null
        this.freshTyresCooldown = 45 // Nouveau boost pneu neuf via Décorateur
        this.damageCooldown = 0 // Réparation aileron
        RaceEventBus.getInstance().publish({
          type: 'race:command',
          message: `Stand finalisé · pneus ${this.tire.toLowerCase()} neufs montés. Aileron vérifié.`,
        })
      }
    }

    // ------------------------------------------------------------------------
    // GESTION DU PATRON DÉCORATEUR DYNAMIQUE
    // ------------------------------------------------------------------------
    let decorated: CarComponent = new BaseRaceCar(player.pace, player.team)

    // Décorateur FreshTyres si pneus récents
    if (this.freshTyresCooldown > 0) {
      decorated = new FreshTyresDecorator(decorated)
    }

    // Décorateur DRS si autorisé par l'État de course et zone DRS (ligne droite)
    const activeTrack = getTrack(this.selectedTrackId)
    const lapPosition = ((player.progress % 1) + 1) % 1
    const inDrsZone = isInDrsZone(lapPosition, this.selectedTrackId)
    const drsActive = raceDirector.isDRSAllowed() && inDrsZone
    if (drsActive) {
      decorated = new DRSDecorator(decorated)
    }
    this.inDrsZone = inDrsZone
    this.drsActive = drsActive
    this.isBraking = input.brake && this.speed > 5

    // Décorateur Boost ERS si activation joueur
    if (input.boost && this.boost > 0 && raceDirector.isDRSAllowed()) {
      decorated = new EngineBoostDecorator(decorated)
    }

    // Décorateur Aéro Damage si collision récente
    if (this.damageCooldown > 0) {
      decorated = new AeroDamageDecorator(decorated)
    }

    this.playerCarComponent = decorated

    // ------------------------------------------------------------------------
    // GESTION DU PATRON STATE (ÉTAT)
    // Délégation polymorphique de la vitesse max autorisée
    // ------------------------------------------------------------------------
    const stateMaxSpeed = raceDirector.getMaxSpeed(player.pace)
    const effectiveTopSpeed = stateMaxSpeed + this.playerCarComponent.getTopSpeedBonus()
    const strategyMultiplier = this.strategyContext.calculateMultiplier(this.tireAge)

    // Aspiration / Slipstream pour le joueur (effet réel de trainée F1)
    let inSlipstream = false
    for (const car of this.cars) {
      if (car.isPlayer || car.retired) continue
      let gap = car.progress - player.progress
      gap -= Math.round(gap)
      if (raceDirector.status === 'green' && gap > 0.004 && gap < 0.032 && Math.abs(car.lane - player.lane) < 0.38) {
        inSlipstream = true
        break
      }
    }
    const slipstreamBonus = raceDirector.status === 'green' && inSlipstream ? 22 : 0
    this.inSlipstream = raceDirector.status === 'green' && inSlipstream
    const playerTopSpeed = Math.min(effectiveTopSpeed + slipstreamBonus, stateMaxSpeed + 30)
    const playerCornerSpeed = cornerSpeedLimit(player.progress, playerTopSpeed, activeTrack.corners)

    const target = this.pitTimer > 0 ? 0 : input.brake ? 0 : input.accelerate ? playerCornerSpeed : this.speed
    const acceleration = input.brake ? 135 : this.speed > target ? 105 : input.accelerate ? (52 + (inSlipstream ? 18 : 0)) * strategyMultiplier : 0
    this.speed += Math.sign(target - this.speed) * Math.min(Math.abs(target - this.speed), acceleration * delta)

    if (input.boost && input.accelerate && this.boost > 0 && raceDirector.status === 'green' && this.pitTimer === 0) {
      const boostSpeedLimit = stateMaxSpeed + 30
      this.speed = Math.min(cornerSpeedLimit(player.progress, boostSpeedLimit, activeTrack.corners), this.speed + 38 * delta)
      this.boost = Math.max(0, this.boost - 20 * delta)
    } else {
      this.boost = Math.min(100, this.boost + 6 * delta)
    }
    if (!input.accelerate && !input.brake && this.pitTimer === 0) {
      this.speed = Math.max(0, this.speed - (2 + this.speed * 0.025) * delta)
    }
    player.speed = this.speed

    // Collisions
    for (const [pair, remaining] of this.collisionCooldowns) {
      if (remaining <= delta) this.collisionCooldowns.delete(pair)
      else this.collisionCooldowns.set(pair, remaining - delta)
    }

    const steeringGrip = 1 - Math.min(this.speed / 480, 0.42)
    const compoundGrip = this.tire === 'SOFT' ? 1.0 : this.tire === 'MEDIUM' ? 0.97 : 0.94
    const tyreLifeFactor = 1 - Math.min(0.18, Math.max(0, (100 - this.getTyreLife()) / 100) * 0.18)
    // Multiplicateur combiné : Grip composé * usure * Décorateur de grip
    const totalGrip = compoundGrip * tyreLifeFactor * this.playerCarComponent.getGripMultiplier()
    // Positive lane offsets render to screen-left, so invert input to match the camera view.
    const steeringInput = Number(input.left) - Number(input.right)
    const speedFactor = Math.min(this.speed / 90, 1)
    const targetLateralVelocity = steeringInput * 0.68 * steeringGrip * totalGrip * speedFactor
    const maxSteeringAngle = 0.28 - 0.245 * Math.min(this.speed / 300, 1)
    const targetSteeringAngle = steeringInput * maxSteeringAngle
    player.steeringAngle += (targetSteeringAngle - player.steeringAngle) * (1 - Math.exp(-12 * delta))
    const steeringResponse = steeringInput === 0 ? 3.2 : 4.8
    player.lateralVelocity += (targetLateralVelocity - player.lateralVelocity) * (1 - Math.exp(-steeringResponse * delta))
    player.lane += player.lateralVelocity * delta
    if (player.lane <= -0.7 || player.lane >= 0.7) {
      player.lane = Math.max(-0.7, Math.min(0.7, player.lane))
      if (Math.sign(player.lateralVelocity) === Math.sign(player.lane)) player.lateralVelocity = 0
    }

    const offTrack = Math.abs(player.lane) > 0.62
    const playerRate = (this.speed / 3.6 / TRACK_LENGTH_METERS) * VISUAL_SPEED_SCALE
    player.progress += playerRate * delta
    this.distance += playerRate * delta
    this.currentLapTime += delta

    if (Math.floor(this.distance) > completedLapsBefore) {
      this.lastLapTime = this.currentLapTime
      const isPersonalBest = this.bestLapTime === null || this.currentLapTime < this.bestLapTime
      if (isPersonalBest) this.bestLapTime = this.currentLapTime
      RaceEventBus.getInstance().publish({
        type: 'race:command',
        message: `${isPersonalBest ? 'Nouveau meilleur tour' : 'Tour terminé'} · ${this.currentLapTime.toFixed(3)} s`,
      })
      this.currentLapTime = 0
    }

    // Usure des pneus modulée par le patron STRATEGY
    const wearMultiplier = this.strategyContext.getWearRate()
    this.tireAge += delta * (this.speed > 150 ? 0.5 : 0.16) * wearMultiplier

    // AI traffic decisions use the same frame-start positions, avoiding update-order effects.
    this.cars.forEach((car) => {
      if (car.isPlayer || car.retired) return
      const frameCar = trafficFrame.find((state) => state.id === car.id)!
      const aiTopSpeed = raceDirector.getMaxSpeed(car.pace)
      const passLookAhead = Math.max(30, Math.min(130, frameCar.speed / 3.6 * 1.4))
      const approachWindow = 10 / TRACK_LENGTH_METERS
      let passingLane = car.passingLane ?? null
      let passingTarget = car.passingCarId ? trafficFrame.find((state) => state.id === car.passingCarId) : undefined
      let blockingCar: (typeof trafficFrame)[number] | undefined
      let blockingGapMeters = Number.POSITIVE_INFINITY
      let slipstreamBoost = 0

      if (passingTarget) {
        const targetGap = signedLapGap(frameCar.progress, passingTarget.progress)
        if (targetGap < -(12 / TRACK_LENGTH_METERS)) {
          passingLane = null
          car.passingLane = undefined
          car.passingCarId = undefined
          passingTarget = undefined
        }
      } else {
        car.passingLane = undefined
        car.passingCarId = undefined
      }

      const laneIsClear = (targetLane: number, blockerProgress: number) => {
        const blockerGap = signedLapGap(frameCar.progress, blockerProgress)
        return trafficFrame.every((other) => {
          if (other.id === car.id) return true
          const otherGap = signedLapGap(frameCar.progress, other.progress)
          const nearApproach = Math.abs(otherGap) < approachWindow
          const insidePassingCorridor = otherGap > -approachWindow && otherGap < blockerGap + approachWindow
          return !(
            (nearApproach || insidePassingCorridor) &&
            Math.abs(other.lane - targetLane) < CAR_WID + 0.04
          )
        })
      }

      for (const other of trafficFrame) {
        if (other.id === car.id) continue
        const gap = signedLapGap(frameCar.progress, other.progress)
        if (gap <= 0) continue
        const gapMeters = gap * TRACK_LENGTH_METERS
        const laneGap = Math.abs(other.lane - frameCar.lane)
        if (raceDirector.status === 'green' && gapMeters < 32 && gapMeters > 4 && laneGap < 0.36 && other.speed > 5) {
          slipstreamBoost = 22
        }
        if (gapMeters <= passLookAhead && laneGap < CAR_WID + 0.04 && gapMeters < blockingGapMeters) {
          blockingCar = other
          blockingGapMeters = gapMeters
        }
      }

      if (!passingTarget && blockingCar) {
        const closingSpeed = frameCar.speed - blockingCar.speed
        const isWorthPassing = closingSpeed > 2 || slipstreamBoost > 0 || (blockingCar.speed < 1 && frameCar.speed > 25)
        if (isWorthPassing) {
          const requiredOffset = CAR_WID + 0.14
          const candidates = [
            clampLane(blockingCar.lane - requiredOffset),
            clampLane(blockingCar.lane + requiredOffset),
          ]
          const clearCandidates = candidates
            .filter((targetLane, index) => candidates.indexOf(targetLane) === index)
            .filter((targetLane) => Math.abs(targetLane - blockingCar!.lane) >= CAR_WID + 0.04)
            .filter((targetLane) => laneIsClear(targetLane, blockingCar!.progress))
            .sort((a, b) => Math.abs(a - frameCar.lane) - Math.abs(b - frameCar.lane))
          if (clearCandidates.length > 0) {
            passingLane = clearCandidates[0]
            car.passingLane = passingLane
            car.passingCarId = blockingCar.id
            passingTarget = blockingCar
          }
        }
      }

      let targetLane = passingLane ?? 0
      // Side-by-side defensive respect: gently leave racing room when a car is alongside
      for (const other of trafficFrame) {
        if (other.id === car.id || other.retired) continue
        const sideGap = Math.abs(signedLapGap(frameCar.progress, other.progress))
        const laneDiff = frameCar.lane - other.lane
        if (sideGap < CAR_LEN * 1.25 && Math.abs(laneDiff) < CAR_WID + 0.24) {
          const pushDir = Math.abs(laneDiff) > 0.01 ? Math.sign(laneDiff) : (car.id < other.id ? -1 : 1)
          targetLane = clampLane(other.lane + pushDir * (CAR_WID + 0.24))
          break
        }
      }
      const laneSpeed = Math.max(-0.58, Math.min(0.58, (targetLane - car.lane) * 2.4))
      car.lateralVelocity += (laneSpeed - car.lateralVelocity) * (1 - Math.exp(-3.6 * delta))
      car.steeringAngle = Math.max(-0.22, Math.min(0.22, Math.atan2(car.lateralVelocity * LANE_METERS, Math.max(car.speed / 3.6, 4)) * 1.4))
      car.lane = clampLane(car.lane + car.lateralVelocity * delta)

      const speedLimit = cornerSpeedLimit(car.progress, aiTopSpeed + slipstreamBoost, activeTrack.corners)
      let targetSpeed = speedLimit
      const hasClearedBlocker = blockingCar && Math.abs(frameCar.lane - blockingCar.lane) >= CAR_WID + 0.05
      if (blockingCar && !hasClearedBlocker) {
        const safeDistance = 7
        const availableDistance = Math.max(0, blockingGapMeters - safeDistance)
        const relativeSpeedMs = blockingCar.speed / 3.6 + Math.sqrt(2 * 9 * availableDistance)
        targetSpeed = Math.min(targetSpeed, relativeSpeedMs * 3.6)
      }
      const accelerationRate = targetSpeed >= car.speed ? 46 : 105
      car.speed += Math.sign(targetSpeed - car.speed) * Math.min(Math.abs(targetSpeed - car.speed), accelerationRate * delta)

      car.progress += (car.speed / 3.6 / TRACK_LENGTH_METERS) * VISUAL_SPEED_SCALE * delta
    })

    // ------------------------------------------------------------------------
    // PHYSIQUE DE COLLISION RÉALISTE & ANTI-SUPERPOSITION (NON-PÉNÉTRATION)
    // ------------------------------------------------------------------------
    for (let firstIndex = 0; firstIndex < this.cars.length; firstIndex++) {
      for (let secondIndex = firstIndex + 1; secondIndex < this.cars.length; secondIndex++) {
        const first = this.cars[firstIndex]
        const second = this.cars[secondIndex]
        if (first.retired && second.retired) continue

        const gap = signedLapGap(first.progress, second.progress)
        const absGap = Math.abs(gap)
        const laneDiff = second.lane - first.lane
        const absLaneDiff = Math.abs(laneDiff)

        // Resolve every overlap immediately so cars cannot visually pass through one another.
        if (absGap < CAR_LEN && absLaneDiff < CAR_WID) {
          const dir = absLaneDiff > 0.01 ? Math.sign(laneDiff) : (first.id < second.id ? -1 : 1)
          const lateralOverlap = CAR_WID - absLaneDiff
          const longitudinalOverlap = CAR_LEN - absGap
          const lateralOverlapMeters = lateralOverlap * LANE_METERS
          const longitudinalOverlapMeters = longitudinalOverlap * TRACK_LENGTH_METERS
          const laneCorrection = lateralOverlap + 0.002
          const firstCorrectionShare = first.retired ? 0 : second.retired ? 1 : 0.5
          const secondCorrectionShare = second.retired ? 0 : first.retired ? 1 : 0.5
          const firstLaneAfterCorrection = first.lane - dir * laneCorrection * firstCorrectionShare
          const secondLaneAfterCorrection = second.lane + dir * laneCorrection * secondCorrectionShare
          const canSeparateLaterally =
            (first.retired || Math.abs(firstLaneAfterCorrection) <= 0.7) &&
            (second.retired || Math.abs(secondLaneAfterCorrection) <= 0.7) &&
            (!first.retired || !second.retired)
          const sameLaneContact = absLaneDiff < 0.22
          const separateSideways = !sameLaneContact && lateralOverlapMeters < longitudinalOverlapMeters && canSeparateLaterally

          if (separateSideways) {
            const relLatSpeed = Math.abs(first.lateralVelocity - second.lateralVelocity)
            const bounce = Math.min(0.45, 0.18 + relLatSpeed * 0.42)
            // Realistic tyre/sidepod rubbing drag proportional to overlap & speed
            const scrubFirst = (2.8 + first.speed * 0.022) * (0.4 + lateralOverlap * 2.0) * Math.max(delta * 4.5, 0.12)
            const scrubSecond = (2.8 + second.speed * 0.022) * (0.4 + lateralOverlap * 2.0) * Math.max(delta * 4.5, 0.12)
            if (!first.retired) {
              first.lane = firstLaneAfterCorrection
              first.lateralVelocity = first.lateralVelocity * 0.55 - dir * bounce
              first.speed = Math.max(0, first.speed - scrubFirst)
            }
            if (!second.retired) {
              second.lane = secondLaneAfterCorrection
              second.lateralVelocity = second.lateralVelocity * 0.55 + dir * bounce
              second.speed = Math.max(0, second.speed - scrubSecond)
            }
          } else {
            const firstIsTrailing = gap > 0 || (absGap < 1e-9 && first.speed <= second.speed)
            const trailing = firstIsTrailing ? first : second
            const leading = firstIsTrailing ? second : first
            const separation = longitudinalOverlap + 0.0002
            if (trailing.retired) {
              leading.progress += separation
              if (leading.isPlayer) this.distance += separation
            } else {
              trailing.progress -= separation
              if (trailing.isPlayer) this.distance = Math.max(0, this.distance - separation)
            }

            if (!trailing.retired && !leading.retired) {
              const closingSpeed = trailing.speed - leading.speed
              if (closingSpeed > 0) {
                const transfer = Math.min(closingSpeed * 0.35, 28)
                trailing.speed = Math.max(0, trailing.speed - transfer)
                leading.speed = Math.min(345, leading.speed + transfer * 0.26)
              }
            } else if (!trailing.retired) {
              trailing.speed = Math.max(0, trailing.speed - Math.min(26, trailing.speed * 0.3))
            }
          }

          // Sync player speedometer immediately on any contact (front, rear, or side-by-side)
          if (first.isPlayer) this.speed = first.speed
          if (second.isPlayer) this.speed = second.speed

          // Scale feedback, sparks, audio and damage to the contact type & relative speed.
          const pairKey = first.id < second.id ? `${first.id}:${second.id}` : `${second.id}:${first.id}`
          if (!this.collisionCooldowns.has(pairKey)) {
            this.collisionCooldowns.set(pairKey, separateSideways ? 0.28 : 0.5)
            if (first.isPlayer || second.isPlayer) {
              const rival = first.isPlayer ? second : first
              const speedDelta = Math.abs(first.speed - second.speed)
              const lateralImpact = Math.abs(first.lateralVelocity - second.lateralVelocity)
              const impactForce = Math.min(1, speedDelta / 85 + lateralImpact * 0.18 + lateralOverlap * 0.3)
              const contactType: 'scrape' | 'bump' | 'crash' =
                separateSideways && impactForce < 0.45
                  ? 'scrape'
                  : impactForce > 0.55
                    ? 'crash'
                    : 'bump'
              this.boost = Math.max(0, this.boost - (contactType === 'scrape' ? 1.5 : 3) - impactForce * 6)
              if (impactForce > 0.42) this.damageCooldown = Math.max(this.damageCooldown, 3 + impactForce * 10)

              const contactProgress = first.progress + gap * 0.5
              const contactLane = (first.lane + second.lane) * 0.5

              RaceEventBus.getInstance().publish({
                type: 'race:crash',
                message:
                  contactType === 'scrape'
                    ? `Frottement roue-à-roue avec ${rival.name.split(' ').at(-1)} (#${rival.number})`
                    : `${contactType === 'crash' ? 'Choc' : 'Contact'} avec ${rival.name.split(' ').at(-1)} (#${rival.number}) · intensité ${Math.round(impactForce * 100)} %`,
                intensity: impactForce,
                contactType,
                contactProgress,
                contactLane,
              })
            }
          }
        }
      }
    }

    if (offTrack && this.speed > 80) this.speed = Math.max(80, this.speed - 38 * delta)
    const playerLaps = Math.floor(this.distance)
    if (this.distance >= this.totalLaps) {
      if (this.session === 'qualifying') {
        this.qualifyingGridOrder = this.getClassificationOrder()
      }
      this.finished = true
      this.running = false
      raceDirector.transition('finished')
      RaceEventBus.getInstance().publish({ type: 'race:command', message: 'Drapeau à damier · course terminée !' })
    }
    this.lap = Math.min(playerLaps + 1, this.totalLaps)

    if (Math.floor(player.progress * 4) !== Math.floor((player.progress - playerRate * delta) * 4)) {
      RaceEventBus.getInstance().publish({ type: 'race:tick' })
    }

    return this.snapshot()
  }

  public snapshot(): RaceSnapshot {
    const player = this.cars.find((car) => car.isPlayer)!
    const playerTotal = player.progress
    const position = player.retired
      ? 1 + this.cars.filter((car) => !car.isPlayer && !car.retired).length
      : 1 + this.cars.filter((car) => !car.isPlayer && !car.retired && car.progress > playerTotal).length
    if (position < this.lastPlayerPosition) this.overtakes += this.lastPlayerPosition - position
    this.lastPlayerPosition = position

    const carAhead = [...this.cars]
      .filter((car) => !car.retired && car.progress > player.progress)
      .sort((a, b) => a.progress - b.progress)[0]
    const playerGap = carAhead ? `+${Math.max(0.001, (carAhead.progress - player.progress) * 62).toFixed(3)}` : 'LEADER'
    const retiredCount = this.cars.filter((car) => car.retired).length
    const lapPosition = ((player.progress % 1) + 1) % 1
    const pitAvailable =
      this.running && this.pitTimer === 0 && (lapPosition > 0.94 || lapPosition < 0.06) && raceDirector.status !== 'red-flag'

    // ------------------------------------------------------------------------
    // EXTRACTION DES DIAGNOSTICS EN DIRECT POUR L'INSPECTEUR POO DU PROFESSEUR
    // ------------------------------------------------------------------------
    const telemetry = this.telemetryProxy.getTelemetry(this.speed, player.pace)
    const proxyStats = this.telemetryProxy.getCacheStats()
    const engineProd = this.cachedEngine
    const aeroProd = this.cachedAero
    const stratProd = this.cachedStrategy
    const activeState = raceDirector.getState()
    const cmdHistory = this.commands.getHistory()

    const patternDiagnostics: PatternDiagnostics = {
      state: {
        name: activeState.name,
        status: activeState.status,
        flagColor: activeState.flagColor,
        maxSpeed: activeState.getMaxSpeed(player.pace),
        drsAllowed: activeState.isDRSAllowed(),
        overtakingAllowed: activeState.isOvertakingAllowed(),
      },
      decorator: {
        stack: this.playerCarComponent.getDecoratorNames(),
        description: this.playerCarComponent.getDescription(),
        paceBonus: Number((this.playerCarComponent.getPace() - player.pace).toFixed(2)),
        gripMultiplier: Number(this.playerCarComponent.getGripMultiplier().toFixed(2)),
        topSpeedBonus: this.playerCarComponent.getTopSpeedBonus(),
      },
      composite: {
        garageName: this.teamGarage.getName(),
        garagePace: Number(this.teamGarage.getPace().toFixed(1)),
        paddockPace: Number(this.paddock.getPace().toFixed(1)),
        teamPoints: 25,
      },
      abstractFactory: {
        teamName: player.team,
        engineSupplier: engineProd.getSupplier(),
        horsepower: engineProd.getHorsepower(),
        soundProfile: engineProd.getSoundProfile(),
        aeroDownforce: `${aeroProd.getDownforceLevel()} (${aeroProd.getTopSpeedKmh()} km/h)`,
        strategyPlan: stratProd.getStrategyName(),
      },
      strategy: {
        name: this.strategyContext.getStrategy().name,
        description: this.strategyContext.getStrategy().description,
        paceMultiplier: this.strategyContext.calculateMultiplier(this.tireAge),
        wearRate: this.strategyContext.getWearRate(),
      },
      proxy: {
        telemetry,
        hits: proxyStats.hits,
        misses: proxyStats.misses,
      },
      command: {
        historyCount: cmdHistory.length,
        lastCommand: cmdHistory.length > 0 ? cmdHistory[cmdHistory.length - 1].describe() : null,
      },
    }

    const { gear, rpm } = computeGearAndRpm(this.speed)

    return {
      cars: this.cars.map((car) => ({ ...car })),
      speed: Math.round(this.speed),
      lap: this.lap,
      totalLaps: this.totalLaps,
      session: this.session,
      trackId: this.selectedTrackId,
      position,
      overtakes: this.overtakes,
      playerGap,
      retiredCount,
      pitAvailable,
      pitPhase: this.pitPhase,
      boost: Math.round(this.boost),
      running: this.running,
      finished: this.finished,
      status: raceDirector.status,
      tire: this.tire,
      tireAge: Math.floor(this.tireAge),
      tyreLife: this.getTyreLife(),
      pitTimer: this.pitTimer,
      aeroDamageRemaining: Math.ceil(this.damageCooldown),
      inDrsZone: this.inDrsZone,
      drsActive: this.drsActive,
      inSlipstream: this.inSlipstream,
      isBraking: this.isBraking,
      gear,
      rpm,
      engine: engineProd.getSupplier(),
      garage: this.teamGarage.getName(),
      pace: this.strategyContext.getStrategy().name,
      paceMode: this.paceMode,
      raceDistance: this.distance,
      raceTime: this.raceTime,
      currentLapTime: this.currentLapTime,
      lastLapTime: this.lastLapTime,
      bestLapTime: this.bestLapTime,
      patterns: patternDiagnostics,
    }
  }

  private getTyreLife(): number {
    const maxLife = this.tire === 'SOFT' ? 18 : this.tire === 'MEDIUM' ? 30 : 45
    return Math.round(Math.max(0, Math.min(100, (1 - this.tireAge / maxLife) * 100)))
  }

  private getClassificationOrder() {
    return [...this.cars]
      .sort((a, b) =>
        Number(Boolean(a.retired)) - Number(Boolean(b.retired)) ||
        b.progress - a.progress ||
        b.pace - a.pace ||
        a.number - b.number
      )
      .map((car) => car.id)
  }
}
