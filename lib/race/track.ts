export type TrackPoint = { x: number; z: number }
export type TrackId = 'monaco' | 'abudhabi' | 'losangeles' | 'suzuka'

export type CornerApex = { progress: number; speedRatio: number }
export type DrsZone = { start: number; end: number }

export type TrackTheme = {
  sky: string
  fog: string
  fogNear: number
  fogFar: number
  ground: string
  infield: string
  runoff: string
  asphalt: string
  sunColor: string
  sunIntensity: number
  ambientColor: string
  ambientIntensity: number
  hemiSky: string
  hemiGround: string
  hemiIntensity: number
  fillColor: string
  buildingColors: readonly string[]
  treeColors: readonly string[]
  flagAccent: string
}

export type TrackDefinition = {
  id: TrackId
  name: string
  shortName: string
  country: string
  tagline: string
  lengthLabel: string
  route: TrackPoint[]
  drsZones: DrsZone[]
  corners: CornerApex[]
  theme: TrackTheme
}

export const TRACKS: Record<TrackId, TrackDefinition> = {
  monaco: {
    id: 'monaco',
    name: 'MONACO GP',
    shortName: 'MONACO',
    country: 'MONACO',
    tagline: 'Circuit urbain côtier',
    lengthLabel: '3.337 KM',
    route: [
      { x: 70, z: -78 }, { x: 112, z: -76 }, { x: 132, z: -64 }, { x: 138, z: -42 },
      { x: 140, z: -18 }, { x: 132, z: 8 }, { x: 124, z: 32 }, { x: 108, z: 52 },
      { x: 82, z: 64 }, { x: 56, z: 68 }, { x: 32, z: 58 }, { x: 12, z: 42 },
      { x: -8, z: 34 }, { x: -30, z: 38 }, { x: -48, z: 48 }, { x: -72, z: 42 },
      { x: -96, z: 28 }, { x: -112, z: 8 }, { x: -128, z: -12 }, { x: -128, z: -36 },
      { x: -116, z: -58 }, { x: -96, z: -70 }, { x: -74, z: -62 }, { x: -56, z: -48 },
      { x: -38, z: -58 }, { x: -20, z: -68 }, { x: 4, z: -78 }, { x: 28, z: -82 },
      { x: 52, z: -82 },
    ],
    drsZones: [
      { start: 0.2, end: 0.27 },
      { start: 0.69, end: 0.78 },
    ],
    corners: [
      { progress: 0.075, speedRatio: 0.62 },
      { progress: 0.19, speedRatio: 0.85 },
      { progress: 0.31, speedRatio: 0.85 },
      { progress: 0.43, speedRatio: 0.69 },
      { progress: 0.56, speedRatio: 0.62 },
      { progress: 0.68, speedRatio: 0.9 },
      { progress: 0.82, speedRatio: 0.9 },
      { progress: 0.94, speedRatio: 0.69 },
    ],
    theme: {
      sky: '#4a7295',
      fog: '#5d8dab',
      fogNear: 160,
      fogFar: 400,
      ground: '#5a6e54',
      infield: '#4e6447',
      runoff: '#8a9178',
      asphalt: '#2e3337',
      sunColor: '#ffe8b0',
      sunIntensity: 4.5,
      ambientColor: '#f0d898',
      ambientIntensity: 0.55,
      hemiSky: '#c8ddf5',
      hemiGround: '#5a6b3a',
      hemiIntensity: 1.4,
      fillColor: '#a0c8e8',
      buildingColors: ['#b8b2a8', '#cfc6b4', '#a0acae', '#c9c4b8', '#8fa5a9', '#d4c9b4', '#aab0a0'],
      treeColors: ['#315a3d', '#456d43', '#58774b'],
      flagAccent: '#e10600',
    },
  },

  abudhabi: {
    id: 'abudhabi',
    name: 'ABU DHABI GP',
    shortName: 'ABU DHABI',
    country: 'ÉMIRATS ARABES UNIS',
    tagline: 'Crépuscule à Yas Marina',
    lengthLabel: '5.281 KM',
    route: [
      { x: 0, z: -86 }, { x: 48, z: -86 }, { x: 96, z: -86 }, { x: 132, z: -74 },
      { x: 142, z: -48 }, { x: 130, z: -22 }, { x: 108, z: -12 }, { x: 118, z: 12 },
      { x: 138, z: 34 }, { x: 134, z: 62 }, { x: 104, z: 76 }, { x: 56, z: 76 },
      { x: 8, z: 76 }, { x: -42, z: 76 }, { x: -86, z: 68 }, { x: -122, z: 48 },
      { x: -136, z: 18 }, { x: -124, z: -10 }, { x: -96, z: -18 }, { x: -78, z: -38 },
      { x: -96, z: -64 }, { x: -74, z: -84 }, { x: -38, z: -86 },
    ],
    drsZones: [
      { start: 0.42, end: 0.56 },
      { start: 0.86, end: 0.96 },
    ],
    corners: [
      { progress: 0.14, speedRatio: 0.66 },
      { progress: 0.28, speedRatio: 0.6 },
      { progress: 0.39, speedRatio: 0.72 },
      { progress: 0.59, speedRatio: 0.58 },
      { progress: 0.71, speedRatio: 0.78 },
      { progress: 0.83, speedRatio: 0.68 },
    ],
    theme: {
      sky: '#2b2244',
      fog: '#51375b',
      fogNear: 150,
      fogFar: 380,
      ground: '#b3956e',
      infield: '#9c805a',
      runoff: '#2d6c87',
      asphalt: '#24272d',
      sunColor: '#ffad66',
      sunIntensity: 3.4,
      ambientColor: '#9b7fa6',
      ambientIntensity: 0.72,
      hemiSky: '#7c5c94',
      hemiGround: '#8a6f4c',
      hemiIntensity: 1.25,
      fillColor: '#66a3d2',
      buildingColors: ['#d7d4de', '#b8c3d1', '#95a5bd', '#c9b7a3', '#8c9cb0', '#e3d5c5'],
      treeColors: ['#4a6b48', '#5c7849', '#6c7c48'],
      flagAccent: '#00a3e0',
    },
  },

  losangeles: {
    id: 'losangeles',
    name: 'LOS ANGELES GP',
    shortName: 'LOS ANGELES',
    country: 'ÉTATS-UNIS',
    tagline: 'Boulevard rapide du Pacifique',
    lengthLabel: '4.612 KM',
    route: [
      { x: -12, z: -84 }, { x: 40, z: -84 }, { x: 92, z: -82 }, { x: 130, z: -64 },
      { x: 144, z: -32 }, { x: 142, z: 12 }, { x: 128, z: 48 }, { x: 94, z: 72 },
      { x: 48, z: 78 }, { x: 4, z: 62 }, { x: -24, z: 38 }, { x: -58, z: 46 },
      { x: -94, z: 64 }, { x: -128, z: 50 }, { x: -140, z: 18 }, { x: -136, z: -22 },
      { x: -116, z: -56 }, { x: -84, z: -76 }, { x: -48, z: -84 },
    ],
    drsZones: [
      { start: 0.04, end: 0.17 },
      { start: 0.66, end: 0.78 },
    ],
    corners: [
      { progress: 0.21, speedRatio: 0.78 },
      { progress: 0.34, speedRatio: 0.84 },
      { progress: 0.48, speedRatio: 0.64 },
      { progress: 0.62, speedRatio: 0.7 },
      { progress: 0.81, speedRatio: 0.82 },
      { progress: 0.92, speedRatio: 0.88 },
    ],
    theme: {
      sky: '#3c5d82',
      fog: '#9a7e7b',
      fogNear: 155,
      fogFar: 390,
      ground: '#7e765c',
      infield: '#6c7a52',
      runoff: '#c7b89c',
      asphalt: '#2c3035',
      sunColor: '#ffc884',
      sunIntensity: 4.8,
      ambientColor: '#f5c799',
      ambientIntensity: 0.62,
      hemiSky: '#a8c8e8',
      hemiGround: '#8a6f4c',
      hemiIntensity: 1.45,
      fillColor: '#f29e74',
      buildingColors: ['#e0d4c3', '#c8d0d6', '#e6b89c', '#b7c4cc', '#d4c8be', '#d9d2c5'],
      treeColors: ['#3f6a45', '#527848', '#487050'],
      flagAccent: '#ff5e3a',
    },
  },

  suzuka: {
    id: 'suzuka',
    name: 'SUZUKA GP',
    shortName: 'SUZUKA',
    country: 'JAPON',
    tagline: 'Enchaînement technique en S',
    lengthLabel: '5.807 KM',
    route: [
      { x: -16, z: -80 }, { x: 34, z: -80 }, { x: 82, z: -78 }, { x: 118, z: -60 },
      { x: 136, z: -32 }, { x: 120, z: -8 }, { x: 90, z: -14 }, { x: 74, z: 12 },
      { x: 102, z: 34 }, { x: 126, z: 54 }, { x: 104, z: 78 }, { x: 64, z: 72 },
      { x: 30, z: 50 }, { x: -4, z: 58 }, { x: -34, z: 74 }, { x: -74, z: 70 },
      { x: -112, z: 54 }, { x: -136, z: 24 }, { x: -138, z: -16 }, { x: -120, z: -50 },
      { x: -92, z: -66 }, { x: -58, z: -78 },
    ],
    drsZones: [
      { start: 0.02, end: 0.14 },
      { start: 0.72, end: 0.84 },
    ],
    corners: [
      { progress: 0.18, speedRatio: 0.72 },
      { progress: 0.28, speedRatio: 0.62 },
      { progress: 0.36, speedRatio: 0.68 },
      { progress: 0.48, speedRatio: 0.6 },
      { progress: 0.62, speedRatio: 0.7 },
      { progress: 0.88, speedRatio: 0.82 },
    ],
    theme: {
      sky: '#5482ab',
      fog: '#7fa4c2',
      fogNear: 170,
      fogFar: 420,
      ground: '#4a6b48',
      infield: '#3e5e3d',
      runoff: '#949b94',
      asphalt: '#2a2e33',
      sunColor: '#fff2d6',
      sunIntensity: 4.3,
      ambientColor: '#d9e8f5',
      ambientIntensity: 0.6,
      hemiSky: '#c6dff7',
      hemiGround: '#435e3e',
      hemiIntensity: 1.45,
      fillColor: '#a8cbe8',
      buildingColors: ['#d6d9dc', '#bec4c9', '#a8b0b8', '#cfd1d4', '#b8bdc2', '#e0dcdc'],
      treeColors: ['#294e32', '#37613a', '#487347'],
      flagAccent: '#dc2626',
    },
  },
}

export const TRACK_LIST: TrackDefinition[] = [
  TRACKS.monaco,
  TRACKS.abudhabi,
  TRACKS.losangeles,
  TRACKS.suzuka,
]

export function getTrack(id: TrackId): TrackDefinition {
  return TRACKS[id] ?? TRACKS.monaco
}

// Backwards-compatible defaults pointing at Monaco
export const TRACK_ROUTE: TrackPoint[] = TRACKS.monaco.route
export const DRS_ZONES: ReadonlyArray<DrsZone> = TRACKS.monaco.drsZones

export function isInDrsZone(lapPosition: number, trackId: TrackId = 'monaco'): boolean {
  const normalized = ((lapPosition % 1) + 1) % 1
  return getTrack(trackId).drsZones.some((zone) => normalized >= zone.start && normalized <= zone.end)
}

export const GEAR_THRESHOLDS = [0, 72, 118, 162, 204, 244, 282, 316, 355] as const

export function computeGearAndRpm(speed: number): { gear: number; rpm: number } {
  if (speed < 12) {
    return { gear: 0, rpm: Math.min(0.28, 0.12 + speed * 0.01) }
  }
  let gear = 1
  for (let i = 1; i < GEAR_THRESHOLDS.length; i++) {
    if (speed >= GEAR_THRESHOLDS[i - 1]) gear = i
  }
  const low = gear === 1 ? 12 : GEAR_THRESHOLDS[gear - 1]
  const high = GEAR_THRESHOLDS[gear]
  const ratio = Math.max(0, Math.min(1, (speed - low) / (high - low)))
  // Keep RPM in a realistic F1 powerband when upshifting
  const rpm = gear === 1 ? 0.25 + ratio * 0.75 : 0.62 + ratio * 0.38
  return { gear, rpm: Math.min(1, rpm) }
}
