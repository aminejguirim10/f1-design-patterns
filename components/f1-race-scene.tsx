'use client'

import { Component, memo, useEffect, useMemo, useRef } from 'react'
import type { ReactNode } from 'react'
import type { MutableRefObject } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { RaceAudio } from '@/lib/race/race-audio'
import { DrivingInput, RaceSimulation, RaceSnapshot, SimCar } from '@/lib/race/simulation'
import { RaceEventBus, RaceStatus } from '@/lib/race/patterns'
import { TrackDefinition, TrackId, getTrack } from '@/lib/race/track'

// ─── Palette de couleurs de la scène ─────────────────────────────────────────
const SKY_TOP = '#1a3a5c'
const SKY_MID = '#4a7fa5'
const SKY_HORIZON = '#e8c87a'
const FOG_COLOR = '#5d8dab'

type RaceSceneProps = {
  simulation: RaceSimulation
  input: MutableRefObject<DrivingInput>
  audio: RaceAudio
  audioEnabled: boolean
  onSnapshot: (snapshot: RaceSnapshot) => void
  cameraZoom: number
  trackId: TrackId
}

type RaceStateRef = {
  current: {
    status: RaceStatus
    tire: 'SOFT' | 'MEDIUM' | 'HARD'
    drsActive: boolean
    isBraking: boolean
    inSlipstream: boolean
    speed: number
  }
}

let activeTrackId: TrackId = 'monaco'
let activeTrack: TrackDefinition = getTrack('monaco')
let trackCurve = new THREE.CatmullRomCurve3(activeTrack.route.map(({ x, z }) => new THREE.Vector3(x, 0, z)), true, 'catmullrom', 0.22)

function setActiveTrack(trackId: TrackId) {
  if (activeTrackId === trackId) return activeTrack
  activeTrackId = trackId
  activeTrack = getTrack(trackId)
  trackCurve = new THREE.CatmullRomCurve3(
    activeTrack.route.map(({ x, z }) => new THREE.Vector3(x, 0, z)),
    true,
    'catmullrom',
    0.22,
  )
  return activeTrack
}
const SIM_TRACK_LENGTH_METERS = 700
const up = new THREE.Vector3(0, 1, 0)

// ─── Particules de vitesse / effet de poussière ───────────────────────────────
function SpeedParticles({ carRef }: { carRef: { current: SimCar } }) {
  const mesh = useRef<THREE.Points>(null)
  const matRef = useRef<THREE.PointsMaterial>(null)
  const positions = useMemo(() => new Float32Array(64 * 3), [])
  const side = useMemo(() => new THREE.Vector3(), [])
  const spreadOffsets = useMemo(() => Float32Array.from({ length: 128 }, () => Math.random() - 0.5), [])
  const geo = useMemo(() => {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    return g
  }, [positions])
  useEffect(() => () => geo.dispose(), [geo])
  useFrame((state) => {
    if (!mesh.current) return
    const car = carRef.current
    const speed = car.speed ?? 0
    if (speed < 55) { mesh.current.visible = false; return }
    mesh.current.visible = true
    const pos = pointAt(car.progress)
    const tan = tangentAt(car.progress)
    side.set(tan.z, 0, -tan.x)
    const t = state.clock.elapsedTime
    const onGrass = Math.abs(car.lane) > 0.56
    for (let i = 0; i < 64; i++) {
      const age = ((t * 22 + i * 1.9) % 64) / 64
      const spread = onGrass ? 2.2 : 1.1
      const laneOffset = car.lane * 3.15
      const ix = i * 3
      positions[ix] = pos.x - tan.x * (1.8 + age * 8.5) + side.x * (laneOffset + spreadOffsets[i * 2] * spread)
      positions[ix + 1] = 0.08 + age * (onGrass ? 0.55 : 0.25)
      positions[ix + 2] = pos.z - tan.z * (1.8 + age * 8.5) + side.z * (laneOffset + spreadOffsets[i * 2 + 1] * spread)
    }
    geo.attributes.position.needsUpdate = true
    if (matRef.current) {
      matRef.current.color.set(onGrass ? '#a69a74' : '#d8dde2')
      matRef.current.opacity = Math.min(onGrass ? 0.55 : 0.28, (speed - 55) / 500)
    }
  })
  return (
    <points ref={mesh} geometry={geo}>
      <pointsMaterial ref={matRef} size={0.55} sizeAttenuation color="#d8dde2" transparent opacity={0.25} depthWrite={false}/>
    </points>
  )
}

// ─── Étincelles de frottement / collision roue-à-roue ─────────────────────────
type SparkParticle = {
  x: number; y: number; z: number
  vx: number; vy: number; vz: number
  life: number
}

function ContactSparks() {
  const maxSparks = 48
  const mesh = useRef<THREE.Points>(null)
  const positions = useMemo(() => new Float32Array(maxSparks * 3), [])
  const sparks = useRef<SparkParticle[]>([])
  const geo = useMemo(() => {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    return g
  }, [positions])

  useEffect(() => {
    const unsubscribe = RaceEventBus.getInstance().subscribe((event) => {
      if (event.type !== 'race:crash' || event.contactProgress === undefined) return
      const pos = pointAt(event.contactProgress)
      const tan = tangentAt(event.contactProgress)
      const lane = event.contactLane ?? 0
      const wx = pos.x + tan.z * lane * 3.15
      const wz = pos.z - tan.x * lane * 3.15
      const count = event.contactType === 'scrape' ? 14 : 24
      for (let i = 0; i < count; i++) {
        if (sparks.current.length >= maxSparks) sparks.current.shift()
        const spread = (Math.random() - 0.5) * 7
        sparks.current.push({
          x: wx + (Math.random() - 0.5) * 0.4,
          y: 0.45 + Math.random() * 0.35,
          z: wz + (Math.random() - 0.5) * 0.4,
          vx: -tan.x * (6 + Math.random() * 10) + tan.z * spread,
          vy: 2.2 + Math.random() * 4.5,
          vz: -tan.z * (6 + Math.random() * 10) - tan.x * spread,
          life: 0.35 + Math.random() * 0.35,
        })
      }
    })
    return () => {
      unsubscribe()
      geo.dispose()
    }
  }, [geo])

  useFrame((_, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05)
    const active = sparks.current
    let write = 0
    for (let i = 0; i < active.length; i++) {
      const s = active[i]
      s.life -= delta
      if (s.life <= 0) continue
      s.x += s.vx * delta
      s.y = Math.max(0.05, s.y + s.vy * delta)
      s.z += s.vz * delta
      s.vy -= 14 * delta
      const ix = write * 3
      positions[ix] = s.x
      positions[ix + 1] = s.y
      positions[ix + 2] = s.z
      active[write] = s
      write++
    }
    active.length = write
    for (let i = write; i < maxSparks; i++) {
      const ix = i * 3
      positions[ix] = 0
      positions[ix + 1] = -50
      positions[ix + 2] = 0
    }
    geo.attributes.position.needsUpdate = true
  })

  return (
    <points ref={mesh} geometry={geo} frustumCulled={false}>
      <pointsMaterial size={0.32} sizeAttenuation color="#ffcf54" transparent opacity={0.95} depthWrite={false}/>
    </points>
  )
}

// ─── Halo de chaleur / lumière moteur ─────────────────────────────────────────
function EngineGlow({ carRef }: { carRef: { current: SimCar } }) {
  const light = useRef<THREE.PointLight>(null)
  const side = useMemo(() => new THREE.Vector3(), [])
  useFrame((state) => {
    if (!light.current) return
    const car = carRef.current
    const pos = pointAt(car.progress)
    const tan = tangentAt(car.progress)
    side.set(tan.z, 0, -tan.x).multiplyScalar(car.lane * 3.15)
    light.current.position.set(pos.x + side.x - tan.x * 2.1, 0.58, pos.z + side.z - tan.z * 2.1)
    const speed = car.speed ?? 0
    const intensity = speed > 10 ? 0.5 + (speed / 340) * 1.4 + Math.sin(state.clock.elapsedTime * 35) * 0.15 : 0.15
    light.current.intensity = intensity
    light.current.color.setStyle('#ff4420')
    light.current.distance = 3 + speed / 100
  })
  return <pointLight ref={light} intensity={0.4} distance={5} decay={2}/>
}

// ─── Effet de chaleur animé sur l'asphalte ────────────────────────────────────
function HeatHaze() {
  const mesh = useRef<THREE.Mesh>(null)
  useFrame((state) => {
    if (!mesh.current) return
    const mat = mesh.current.material as THREE.MeshStandardMaterial
    mat.opacity = 0.04 + Math.abs(Math.sin(state.clock.elapsedTime * 0.4)) * 0.03
  })
  return (
    <mesh rotation-x={-Math.PI / 2} position={[0, 0.025, 0]}>
      <planeGeometry args={[280, 200, 1, 1]}/>
      <meshStandardMaterial color="#b8c4d0" transparent opacity={0.06} depthWrite={false}/>
    </mesh>
  )
}

// ─── Soleil / flare ───────────────────────────────────────────────────────────
function SunFlare() {
  const mesh = useRef<THREE.Mesh>(null)
  useFrame((state) => {
    if (!mesh.current) return
    mesh.current.rotation.z = state.clock.elapsedTime * 0.08
    const scale = 1 + Math.sin(state.clock.elapsedTime * 0.3) * 0.04
    mesh.current.scale.setScalar(scale)
  })
  return (
    <group position={[-90, 68, -120]}>
      <mesh>
        <sphereGeometry args={[8, 16, 16]}/>
        <meshBasicMaterial color="#ffe580" fog={false}/>
      </mesh>
      <mesh ref={mesh}>
        <ringGeometry args={[9.5, 24, 32]}/>
        <meshBasicMaterial color="#ffdd5533" transparent opacity={0.3} side={THREE.DoubleSide} depthWrite={false} fog={false}/>
      </mesh>
    </group>
  )
}

// ─── Nuages volumétriques ─────────────────────────────────────────────────────
function Clouds() {
  const cloudData = useMemo(() => Array.from({ length: 12 }, (_, i) => ({
    x: Math.cos(i / 12 * Math.PI * 2) * (220 + (i % 3) * 40),
    y: 42 + (i % 4) * 8,
    z: Math.sin(i / 12 * Math.PI * 2) * 160,
    sx: 18 + (i * 7) % 14,
    sy: 5 + (i * 3) % 5,
    sz: 10 + (i * 5) % 9,
    speed: 0.008 + (i % 5) * 0.003,
  })), [])
  const refs = useRef<THREE.Mesh[]>([])
  useFrame((state) => {
    refs.current.forEach((mesh, i) => {
      if (mesh) mesh.position.x += cloudData[i].speed * Math.sin(state.clock.elapsedTime * 0.05 + i)
    })
  })
  return (
    <group>
      {cloudData.map((cloud, i) => (
        <mesh key={i} ref={(el) => { if (el) refs.current[i] = el }} position={[cloud.x, cloud.y, cloud.z]}>
          <sphereGeometry args={[1, 7, 5]}/>
          <meshStandardMaterial color="#d8e8f0" transparent opacity={0.55} roughness={1} fog={false}/>
        </mesh>
      ))}
    </group>
  )
}

function pointAt(progress: number) {
  const wrapped = ((progress % 1) + 1) % 1
  return trackCurve.getPointAt(wrapped)
}

function tangentAt(progress: number) {
  return trackCurve.getTangentAt(((progress % 1) + 1) % 1).normalize()
}

function makeRibbon(inner: number, outer: number, y: number, colorPattern = false) {
  const segments = 2048
  const positions = new Float32Array((segments + 1) * 2 * 3)
  const colors = colorPattern ? new Float32Array((segments + 1) * 2 * 3) : null
  const indices: number[] = []
  const red = new THREE.Color('#df202b')
  const ivory = new THREE.Color('#f0eee5')
  for (let index = 0; index <= segments; index++) {
    const progress = index / segments
    const center = pointAt(progress)
    const tangent = tangentAt(progress)
    const sideX = tangent.z
    const sideZ = -tangent.x
    const first = index * 6
    positions[first] = center.x + sideX * inner
    positions[first + 1] = y
    positions[first + 2] = center.z + sideZ * inner
    positions[first + 3] = center.x + sideX * outer
    positions[first + 4] = y
    positions[first + 5] = center.z + sideZ * outer
    if (colors) {
      const shade = Math.floor(index / 18) % 2 === 0 ? red : ivory
      shade.toArray(colors, first)
      shade.toArray(colors, first + 3)
    }
    if (index < segments) {
      const vertex = index * 2
      indices.push(vertex, vertex + 2, vertex + 1, vertex + 1, vertex + 2, vertex + 3)
    }
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3))
  if (colors) geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  return geometry
}

const chassisShape = (() => {
  const shape = new THREE.Shape()
  shape.moveTo(0, 2.62)
  shape.lineTo(0.2, 2.2)
  shape.lineTo(0.28, 1.24)
  shape.lineTo(0.65, 0.78)
  shape.lineTo(0.79, 0.2)
  shape.lineTo(0.74, -0.72)
  shape.lineTo(0.56, -1.45)
  shape.lineTo(0, -2.02)
  shape.lineTo(-0.56, -1.45)
  shape.lineTo(-0.74, -0.72)
  shape.lineTo(-0.79, 0.2)
  shape.lineTo(-0.65, 0.78)
  shape.lineTo(-0.28, 1.24)
  shape.lineTo(-0.2, 2.2)
  shape.closePath()
  return shape
})()
const chassisGeometry = new THREE.ExtrudeGeometry(chassisShape, { depth: 0.38, bevelEnabled: true, bevelSegments: 3, steps: 1, bevelSize: 0.07, bevelThickness: 0.06 })
const tireGeometry = new THREE.CylinderGeometry(0.48, 0.48, 0.34, 24)
const rimGeometry = new THREE.CylinderGeometry(0.27, 0.27, 0.35, 20)

// ─── Lignes de départ (damier) ────────────────────────────────────────────────
function StartLineMarking() {
  const geo = useMemo(() => {
    const startPos = pointAt(0)
    const startTan = tangentAt(0)
    const sideX = startTan.z
    const sideZ = -startTan.x
    // Crée 8 carreaux damier blanc/noir
    const positions: number[] = []
    const colors: number[] = []
    const indices: number[] = []
    const white = new THREE.Color('#f5f5f0')
    const black = new THREE.Color('#111416')
    const totalWidth = 9.6
    const squareSize = totalWidth / 8
    for (let col = 0; col < 8; col++) {
      const isWhite = col % 2 === 0
      const color = isWhite ? white : black
      const left = -totalWidth / 2 + col * squareSize
      const right = left + squareSize
      const front = 0.5
      const back = -0.5
      const vi = positions.length / 3
      for (const [lx, bz] of [[left, back], [right, back], [left, front], [right, front]]) {
        const wx = startPos.x + startTan.x * bz + sideX * lx
        const wz = startPos.z + startTan.z * bz + sideZ * lx
        positions.push(wx, 0.022, wz)
        color.toArray(colors, positions.length / 3 * 3 - 3)
      }
      indices.push(vi, vi + 1, vi + 2, vi + 1, vi + 3, vi + 2)
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(positions), 3))
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(colors), 3))
    g.setIndex(indices)
    g.computeVertexNormals()
    return g
  }, [])
  useEffect(() => () => geo.dispose(), [geo])
  return <mesh geometry={geo}><meshStandardMaterial vertexColors roughness={0.72}/></mesh>
}

// ─── Lignes blanches de centre de piste ───────────────────────────────────────
function CenterLine() {
  const geo = useMemo(() => makeRibbon(-0.09, 0.09, 0.019, false), [])
  useEffect(() => () => geo.dispose(), [geo])
  return <mesh geometry={geo}><meshStandardMaterial color="#d8dbd4" roughness={0.75} opacity={0.6} transparent/></mesh>
}

function Track() {
  const road = useMemo(() => makeRibbon(-4.8, 4.8, 0.015), [])
  const leftCurb = useMemo(() => makeRibbon(-5.55, -4.8, 0.045, true), [])
  const rightCurb = useMemo(() => makeRibbon(4.8, 5.55, 0.045, true), [])
  const leftRunoff = useMemo(() => makeRibbon(-8.2, -5.55, 0.012), [])
  const rightRunoff = useMemo(() => makeRibbon(5.55, 8.2, 0.012), [])
  const leftEdge = useMemo(() => makeRibbon(-4.74, -4.54, 0.028), [])
  const rightEdge = useMemo(() => makeRibbon(4.54, 4.74, 0.028), [])
  useEffect(() => () => { road.dispose(); leftCurb.dispose(); rightCurb.dispose(); leftRunoff.dispose(); rightRunoff.dispose(); leftEdge.dispose(); rightEdge.dispose() }, [road, leftCurb, rightCurb, leftRunoff, rightRunoff, leftEdge, rightEdge])
  return <>
    {/* Route principale avec texture adaptée au circuit */}
    <mesh geometry={road} receiveShadow><meshStandardMaterial color={activeTrack.theme.asphalt} roughness={0.88} metalness={0.06}/></mesh>
    <mesh geometry={leftCurb} receiveShadow><meshStandardMaterial vertexColors roughness={0.72}/></mesh>
    <mesh geometry={rightCurb} receiveShadow><meshStandardMaterial vertexColors roughness={0.72}/></mesh>
    <mesh geometry={leftRunoff} receiveShadow><meshStandardMaterial color={activeTrack.theme.runoff} roughness={1}/></mesh>
    <mesh geometry={rightRunoff} receiveShadow><meshStandardMaterial color={activeTrack.theme.runoff} roughness={1}/></mesh>
    <mesh geometry={leftEdge}><meshStandardMaterial color="#e2e4da" roughness={0.75}/></mesh>
    <mesh geometry={rightEdge}><meshStandardMaterial color="#e2e4da" roughness={0.75}/></mesh>
    <CenterLine/>
    <StartLineMarking/>
  </>
}

function SafetyBarrier() {
  const count = 192
  const geometry = useMemo(() => new THREE.BoxGeometry(0.2, 0.78, 3.2), [])
  const material = useMemo(() => new THREE.MeshStandardMaterial({ color: '#c7ceca', metalness: 0.68, roughness: 0.36 }), [])
  const instances = useRef<THREE.InstancedMesh>(null)
  const matrices = useMemo(() => {
    const result: THREE.Matrix4[] = []
    const dummy = new THREE.Object3D()
    for (let index = 0; index < count; index++) {
      const progress = index / (count / 2)
      const center = pointAt(progress)
      const tangent = tangentAt(progress)
      const sideX = tangent.z
      const sideZ = -tangent.x
      const side = index % 2 === 0 ? -1 : 1
      const offset = 9.25
      dummy.position.set(center.x + sideX * offset * side, 0.42, center.z + sideZ * offset * side)
      dummy.rotation.set(0, Math.atan2(tangent.x, tangent.z), 0)
      dummy.updateMatrix()
      result.push(dummy.matrix.clone())
    }
    return result
  }, [])
  useEffect(() => {
    if (!instances.current) return
    matrices.forEach((matrix, index) => instances.current!.setMatrixAt(index, matrix))
    instances.current.instanceMatrix.needsUpdate = true
    return () => { geometry.dispose(); material.dispose() }
  }, [geometry, material, matrices])
  return <instancedMesh ref={instances} args={[geometry, material, count]} castShadow receiveShadow/>
}

function TrackDetails({ raceStateRef }: { raceStateRef: RaceStateRef }) {
  const gantry = useMemo(() => {
    const center = pointAt(0)
    const tangent = tangentAt(0)
    return { center, tangent, sideX: tangent.z, sideZ: -tangent.x }
  }, [])
  const lightMats = useRef<(THREE.MeshStandardMaterial | null)[]>([])
  const drsLines = useMemo(() => activeTrack.drsZones.map((zone) => {
    const center = pointAt(zone.start)
    const tangent = tangentAt(zone.start)
    return { start: zone.start, center, tangent, angle: Math.atan2(tangent.x, tangent.z) }
  }), [])
  useFrame((state) => {
    const status = raceStateRef.current.status
    const blink = Math.sin(state.clock.elapsedTime * 8) > 0 ? 1.8 : 0.35
    lightMats.current.forEach((mat) => {
      if (!mat) return
      if (status === 'green') {
        mat.emissive.set('#22c55e')
        mat.emissiveIntensity = 1.25
      } else if (status === 'safety-car' || status === 'virtual-safety-car') {
        mat.emissive.set('#facc15')
        mat.emissiveIntensity = blink
      } else if (status === 'red-flag') {
        mat.emissive.set('#ef4444')
        mat.emissiveIntensity = blink
      } else {
        mat.emissive.set('#ffffff')
        mat.emissiveIntensity = 0.8
      }
    })
  })
  return <group>
    <group position={[gantry.center.x, 0, gantry.center.z]} rotation-y={Math.atan2(gantry.tangent.x, gantry.tangent.z)}>
      <mesh position={[0, 4.2, 0]} castShadow><boxGeometry args={[12.8, 0.45, 0.55]}/><meshStandardMaterial color="#171b1d" roughness={0.6} metalness={0.35}/></mesh>
      <mesh position={[-5.8, 2.15, 0]} castShadow><boxGeometry args={[0.38, 4.3, 0.38]}/><meshStandardMaterial color="#d9ddd8" roughness={0.55}/></mesh>
      <mesh position={[5.8, 2.15, 0]} castShadow><boxGeometry args={[0.38, 4.3, 0.38]}/><meshStandardMaterial color="#d9ddd8" roughness={0.55}/></mesh>
      {[-4.3, -2.15, 0, 2.15, 4.3].map((x, idx) => <mesh key={x} position={[x, 3.9, 0.32]}><boxGeometry args={[1.45, 0.72, 0.12]}/><meshStandardMaterial ref={(m) => { lightMats.current[idx] = m }} color="#181b1c" emissive="#22c55e" emissiveIntensity={1.2}/></mesh>)}
    </group>
    {drsLines.map((zone, idx) => <group key={`drs-zone-${idx}`} position={[zone.center.x, 0.025, zone.center.z]} rotation-y={zone.angle}>
      <mesh rotation-x={-Math.PI / 2} position={[0, 0, 0]}>
        <planeGeometry args={[9.4, 0.28]}/>
        <meshStandardMaterial color="#22c55e" emissive="#16a34a" emissiveIntensity={0.45} roughness={0.7}/>
      </mesh>
      <mesh position={[5.9, 1.35, 0]} castShadow>
        <boxGeometry args={[0.16, 2.7, 0.16]}/>
        <meshStandardMaterial color="#1f2428" metalness={0.5} roughness={0.4}/>
      </mesh>
      <mesh position={[5.9, 2.25, 0.12]}>
        <boxGeometry args={[1.45, 0.62, 0.08]}/>
        <meshStandardMaterial color="#0b1f12" emissive="#22c55e" emissiveIntensity={0.65}/>
      </mesh>
    </group>)}
  </group>
}

function TeamFanFlags() {
  const ferrari = useRef<THREE.Group>(null)
  const redBull = useRef<THREE.Group>(null)
  const mercedes = useRef<THREE.Group>(null)
  useFrame((state) => {
    const time = state.clock.elapsedTime
    if (ferrari.current) ferrari.current.rotation.z = -0.08 + Math.sin(time * 3.2) * 0.12
    if (redBull.current) redBull.current.rotation.z = 0.08 + Math.sin(time * 2.7 + 1.2) * 0.13
    if (mercedes.current) mercedes.current.rotation.z = -0.04 + Math.sin(time * 2.9 + 2.4) * 0.1
  })
  const flags = [
    { ref: ferrari, progress: 0.08, side: -1, color: '#e10600', accent: '#f1f0e8' },
    { ref: redBull, progress: 0.36, side: 1, color: '#3671c6', accent: '#f3cf53' },
    { ref: mercedes, progress: 0.66, side: -1, color: '#27f4d2', accent: '#15191b' },
  ] as const
  return <group>
    {flags.map((flag, index) => {
      const center = pointAt(flag.progress)
      const tangent = tangentAt(flag.progress)
      const sideX = tangent.z
      const sideZ = -tangent.x
      return <group key={`team-flag-${index}`} ref={flag.ref} position={[
        center.x + tangent.x * 2.2 + sideX * 21.2 * flag.side,
        4.1,
        center.z + tangent.z * 2.2 + sideZ * 21.2 * flag.side,
      ]} rotation-y={Math.atan2(tangent.x, tangent.z)}>
        <mesh position={[0, 0, 0]} castShadow><cylinderGeometry args={[0.055, 0.08, 4.8, 8]}/><meshStandardMaterial color="#d9ddd8" metalness={0.62} roughness={0.3}/></mesh>
        <mesh position={[0.95, 1.25, 0]} castShadow><boxGeometry args={[1.9, 1.12, 0.035]}/><meshStandardMaterial color={flag.color} side={THREE.DoubleSide} roughness={0.58}/></mesh>
        <mesh position={[0.95, 1.25, 0.025]}><boxGeometry args={[1.9, 0.18, 0.02]}/><meshStandardMaterial color={flag.accent} side={THREE.DoubleSide} roughness={0.58}/></mesh>
      </group>
    })}
  </group>
}

function CrowdSeats() {
  const count = 84
  const bodies = useRef<THREE.InstancedMesh>(null)
  const torsos = useRef<THREE.InstancedMesh>(null)
  const heads = useRef<THREE.InstancedMesh>(null)
  const caps = useRef<THREE.InstancedMesh>(null)
  const flagPoles = useRef<THREE.InstancedMesh>(null)
  const flags = useRef<THREE.InstancedMesh>(null)
  const bodyGeometry = useMemo(() => new THREE.BoxGeometry(0.58, 0.48, 0.62), [])
  const torsoGeometry = useMemo(() => new THREE.CapsuleGeometry(0.19, 0.42, 4, 6), [])
  const headGeometry = useMemo(() => new THREE.SphereGeometry(0.19, 8, 6), [])
  const capGeometry = useMemo(() => new THREE.SphereGeometry(0.195, 8, 5, 0, Math.PI * 2, 0, Math.PI * 0.48), [])
  const poleGeometry = useMemo(() => new THREE.BoxGeometry(0.035, 1.45, 0.035), [])
  const flagGeometry = useMemo(() => new THREE.BoxGeometry(0.84, 0.48, 0.025), [])
  const bodyMaterial = useMemo(() => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82 }), [])
  const torsoMaterial = useMemo(() => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.68 }), [])
  const headMaterial = useMemo(() => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88 }), [])
  const capMaterial = useMemo(() => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }), [])
  const poleMaterial = useMemo(() => new THREE.MeshStandardMaterial({ color: '#d4d6d1', metalness: 0.45, roughness: 0.4 }), [])
  const flagMaterial = useMemo(() => new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.72 }), [])
  const instances = useMemo(() => {
    const bodyMatrices: THREE.Matrix4[] = []
    const torsoMatrices: THREE.Matrix4[] = []
    const headMatrices: THREE.Matrix4[] = []
    const capMatrices: THREE.Matrix4[] = []
    const poleMatrices: THREE.Matrix4[] = []
    const flagMatrices: THREE.Matrix4[] = []
    const bodyColors: THREE.Color[] = []
    const headColors: THREE.Color[] = []
    const capColors: THREE.Color[] = []
    const flagColors: THREE.Color[] = []
    const shirts = ['#d82632', '#f0eee4', '#e2b63b', '#1f4f78', '#20272b']
    const skins = ['#7d5338', '#d7b68f', '#a97a56', '#b68b68']
    const dummy = new THREE.Object3D()
    for (let index = 0; index < count; index++) {
      const row = Math.floor(index / 14)
      const column = index % 14
      const x = (column - 6.5) * 1.08
      const z = 1.05 + row * 1.05
      const y = 1.05 + row * 0.58
      const fanRotation = (index % 3 - 1) * 0.08
      dummy.position.set(x, y + 0.42, z)
      dummy.rotation.set(0, fanRotation, 0)
      dummy.updateMatrix()
      bodyMatrices.push(dummy.matrix.clone())
      dummy.position.set(x, y + 0.38, z + 0.02)
      dummy.updateMatrix()
      torsoMatrices.push(dummy.matrix.clone())
      dummy.position.set(x, y + 0.82, z + 0.02)
      dummy.rotation.set(0, 0, 0)
      dummy.updateMatrix()
      headMatrices.push(dummy.matrix.clone())
      bodyColors.push(new THREE.Color(shirts[index % shirts.length]))
      headColors.push(new THREE.Color(skins[index % skins.length]))
      if (index % 3 === 0) {
        dummy.position.set(x, y + 0.89, z + 0.02)
        dummy.updateMatrix()
        capMatrices.push(dummy.matrix.clone())
        capColors.push(new THREE.Color(index % 2 === 0 ? '#202428' : '#7a4d32'))
      }
      if (index % 6 === 0) {
        const flagRotation = index % 12 === 0 ? -0.38 : 0.38
        dummy.position.set(x, y + 1.64, z + 0.22)
        dummy.rotation.set(0, 0, flagRotation)
        dummy.updateMatrix()
        poleMatrices.push(dummy.matrix.clone())
        dummy.translateX(0.42)
        dummy.translateY(1.22)
        dummy.updateMatrix()
        flagMatrices.push(dummy.matrix.clone())
        flagColors.push(new THREE.Color(index % 12 === 0 ? '#e10600' : '#f1f0e8'))
      }
    }
    return { bodyMatrices, torsoMatrices, headMatrices, capMatrices, poleMatrices, flagMatrices, bodyColors, headColors, capColors, flagColors }
  }, [])
  useEffect(() => {
    if (!bodies.current || !torsos.current || !heads.current || !caps.current || !flagPoles.current || !flags.current) return
    instances.bodyMatrices.forEach((matrix, index) => {
      bodies.current!.setMatrixAt(index, matrix)
      bodies.current!.setColorAt(index, instances.bodyColors[index])
      torsos.current!.setMatrixAt(index, instances.torsoMatrices[index])
      torsos.current!.setColorAt(index, instances.bodyColors[index])
      heads.current!.setMatrixAt(index, instances.headMatrices[index])
      heads.current!.setColorAt(index, instances.headColors[index])
    })
    instances.capMatrices.forEach((matrix, index) => {
      caps.current!.setMatrixAt(index, matrix)
      caps.current!.setColorAt(index, instances.capColors[index])
    })
    instances.poleMatrices.forEach((matrix, index) => flagPoles.current!.setMatrixAt(index, matrix))
    instances.flagMatrices.forEach((matrix, index) => {
      flags.current!.setMatrixAt(index, matrix)
      flags.current!.setColorAt(index, instances.flagColors[index])
    })
    for (const mesh of [bodies.current, torsos.current, heads.current, caps.current, flagPoles.current, flags.current]) {
      mesh.instanceMatrix.needsUpdate = true
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
    }
  }, [instances])
  useEffect(() => () => {
    bodyGeometry.dispose(); torsoGeometry.dispose(); headGeometry.dispose(); capGeometry.dispose()
    poleGeometry.dispose(); flagGeometry.dispose()
    bodyMaterial.dispose(); torsoMaterial.dispose(); headMaterial.dispose(); capMaterial.dispose()
    poleMaterial.dispose(); flagMaterial.dispose()
  }, [bodyGeometry, torsoGeometry, headGeometry, capGeometry, poleGeometry, flagGeometry, bodyMaterial, torsoMaterial, headMaterial, capMaterial, poleMaterial, flagMaterial])

  return <>
    <instancedMesh ref={bodies} args={[bodyGeometry, bodyMaterial, count]}/>
    <instancedMesh ref={torsos} args={[torsoGeometry, torsoMaterial, count]}/>
    <instancedMesh ref={heads} args={[headGeometry, headMaterial, count]}/>
    <instancedMesh ref={caps} args={[capGeometry, capMaterial, instances.capMatrices.length]}/>
    <instancedMesh ref={flagPoles} args={[poleGeometry, poleMaterial, instances.poleMatrices.length]}/>
    <instancedMesh ref={flags} args={[flagGeometry, flagMaterial, instances.flagMatrices.length]}/>
  </>
}

function CircuitObjects() {
  const sponsorBoards = [0.03, 0.11, 0.21, 0.34, 0.47, 0.58, 0.69, 0.81, 0.91]
  const tireStacks = [
    { progress: 0.09, side: -1 },
    { progress: 0.29, side: 1 },
    { progress: 0.52, side: -1 },
    { progress: 0.74, side: 1 },
    { progress: 0.88, side: -1 },
  ]
  const outerTrees = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15]
  const fanZones = [
    { progress: 0.08, side: -1 },
    { progress: 0.36, side: 1 },
    { progress: 0.66, side: -1 },
  ]
  return <group>
    {sponsorBoards.map((progress, index) => {
      const center = pointAt(progress)
      const tangent = tangentAt(progress)
      const side = index % 2 === 0 ? -1 : 1
      const position = new THREE.Vector3(
        center.x + tangent.z * 11.5 * side,
        0.85,
        center.z - tangent.x * 11.5 * side,
      )
      return <group key={`board-${index}`} position={position} rotation-y={Math.atan2(tangent.x, tangent.z) + (side < 0 ? 0 : Math.PI)}>
        <mesh castShadow><boxGeometry args={[5.4, 1.05, 0.18]}/><meshStandardMaterial color={index % 3 === 0 ? '#e10600' : index % 3 === 1 ? '#f1f0e8' : '#1c252b'} roughness={0.62}/></mesh>
        <mesh position={[0, -0.72, 0]}><boxGeometry args={[4.8, 0.12, 0.12]}/><meshStandardMaterial color="#20282b" metalness={0.5} roughness={0.4}/></mesh>
      </group>
    })}
    {tireStacks.map(({ progress, side }, stackIndex) => {
      const center = pointAt(progress)
      const tangent = tangentAt(progress)
      const position = new THREE.Vector3(
        center.x + tangent.z * 12.8 * side,
        0,
        center.z - tangent.x * 12.8 * side,
      )
      return <group key={`tires-${stackIndex}`} position={position}>
        {[0, 1, 2].map((row) => <mesh key={row} position={[0, 0.34 + row * 0.56, 0]} rotation-x={Math.PI / 2} castShadow>
          <torusGeometry args={[0.42, 0.13, 7, 16]}/>
          <meshStandardMaterial color={stackIndex % 2 === 0 ? '#e4e2d7' : '#202527'} roughness={0.82}/>
        </mesh>)}
      </group>
    })}
    {[0.18, 0.43, 0.64, 0.86].map((progress, index) => {
      const center = pointAt(progress)
      const tangent = tangentAt(progress)
      const side = index % 2 === 0 ? -1 : 1
      const position = new THREE.Vector3(
        center.x + tangent.z * 14.5 * side,
        0,
        center.z - tangent.x * 14.5 * side,
      )
      return <group key={`marshal-${index}`} position={position} rotation-y={Math.atan2(tangent.x, tangent.z)}>
        <mesh position={[0, 1.15, 0]} castShadow><boxGeometry args={[2.2, 2.3, 1.6]}/><meshStandardMaterial color="#d9ddd5" roughness={0.76}/></mesh>
        <mesh position={[0, 2.45, 0]} castShadow><boxGeometry args={[2.5, 0.16, 1.9]}/><meshStandardMaterial color="#20272a" roughness={0.58}/></mesh>
        <mesh position={[0, 1.15, 0.82]}><boxGeometry args={[1.5, 0.28, 0.05]}/><meshStandardMaterial color="#edcc45" emissive="#756316" emissiveIntensity={0.18}/></mesh>
      </group>
    })}
    {fanZones.map(({ progress, side }, zoneIndex) => {
      const center = pointAt(progress)
      const tangent = tangentAt(progress)
      const sideX = tangent.z
      const sideZ = -tangent.x
      return <group key={`fans-${zoneIndex}`}>
        <group position={[
          center.x + sideX * 19.5 * side,
          0,
          center.z + sideZ * 19.5 * side,
        ]} rotation-y={Math.atan2(tangent.x, tangent.z) + (side > 0 ? Math.PI : 0)}>
          {[0, 1, 2, 3, 4, 5].map((row) => <mesh key={`step-${row}`} position={[0, 0.42 + row * 0.58, row * 1.05]} castShadow>
            <boxGeometry args={[16.8, 0.78, 1.02]}/>
            <meshStandardMaterial color={row % 2 ? '#737d7d' : '#929a98'} roughness={0.84}/>
          </mesh>)}
          <mesh position={[0, 5.15, 2.15]} castShadow><boxGeometry args={[17.8, 0.18, 8.4]}/><meshStandardMaterial color="#26343a" metalness={0.42} roughness={0.45}/></mesh>
          {[-8.2, -4.1, 0, 4.1, 8.2].map((x) => <mesh key={`roof-support-${x}`} position={[x, 2.7, 5.8]} castShadow>
            <boxGeometry args={[0.16, 4.9, 0.16]}/><meshStandardMaterial color="#aeb7b4" metalness={0.55} roughness={0.38}/>
          </mesh>)}
          <CrowdSeats/>
        </group>
      </group>
    })}
    {outerTrees.map((index) => {
      const angle = (index / outerTrees.length) * Math.PI * 2
      const radiusX = 188 + (index % 3) * 14
      const radiusZ = 122 + (index % 5) * 8
      return <group key={`tree-${index}`} position={[Math.cos(angle) * radiusX, 0, Math.sin(angle) * radiusZ]}>
        <mesh position={[0, 2.1, 0]} castShadow><cylinderGeometry args={[0.16, 0.28, 4.2, 7]}/><meshStandardMaterial color="#4b3d2d" roughness={1}/></mesh>
        <mesh position={[0, 5.1, 0]} castShadow><coneGeometry args={[2.2, 6, 8]}/><meshStandardMaterial color={activeTrack.theme.treeColors[index % activeTrack.theme.treeColors.length]} roughness={0.96}/></mesh>
      </group>
    })}
  </group>
}

function Grandstands() {
  return null
}

function City({ raceStateRef }: { raceStateRef: RaceStateRef }) {
  const buildings = useMemo(() => Array.from({ length: 52 }, (_, index) => {
    const angle = index / 52 * Math.PI * 2
    const radiusX = 210 + (index % 5) * 14
    const radiusZ = 148 + (index % 6) * 10
    return {
      x: Math.cos(angle) * radiusX,
      z: Math.sin(angle) * radiusZ,
      width: 7 + (index * 13) % 13,
      depth: 8 + (index * 7) % 11,
      height: 10 + (index * 17) % 32,
      // Palette de couleurs urbaines adaptée au Grand Prix
      color: activeTrack.theme.buildingColors[index % activeTrack.theme.buildingColors.length],
      // Couleur de toit distincte
      roofColor: ['#5a5450', '#706a60', '#484e50', '#625e55'][index % 4],
      angle: Math.sin(index * 5.3) * 0.42,
      // Certains bâtiments ont des façades vitrées
      hasGlass: index % 3 === 0,
    }
  }), [])
  const windowMeshes = useRef<THREE.InstancedMesh>(null)
  const windowGeometry = useMemo(() => new THREE.BoxGeometry(1, 1, 0.08), [])
  const windowMaterial = useMemo(() => new THREE.MeshStandardMaterial({
    color: '#ffffff',
    vertexColors: true,
    emissive: '#233644',
    emissiveIntensity: 0.22,
    roughness: 0.32,
    metalness: 0.12,
  }), [])
  const windows = useMemo(() => {
    const matrices: THREE.Matrix4[] = []
    const colors: THREE.Color[] = []
    const dummy = new THREE.Object3D()

    buildings.forEach((building, buildingIndex) => {
      const rows = Math.max(2, Math.floor((building.height - 4) / 2.2))
      const rowSpacing = (building.height - 4) / rows
      const facades = [
        { span: building.width, x: 0, z: building.depth / 2 + 0.12, rotation: building.angle, alongZ: false },
        { span: building.width, x: 0, z: -building.depth / 2 - 0.12, rotation: building.angle + Math.PI, alongZ: false },
        { span: building.depth, x: building.width / 2 + 0.12, z: 0, rotation: building.angle + Math.PI / 2, alongZ: true },
        { span: building.depth, x: -building.width / 2 - 0.12, z: 0, rotation: building.angle - Math.PI / 2, alongZ: true },
      ]

      facades.forEach((facade, facadeIndex) => {
        const columns = Math.max(2, Math.floor(facade.span / 2.5))
        const columnSpacing = facade.span * 0.78 / columns
        const windowWidth = columnSpacing * 0.56
        const windowHeight = Math.min(1.3, rowSpacing * 0.58)

        for (let row = 0; row < rows; row++) {
          for (let column = 0; column < columns; column++) {
            const along = (column - (columns - 1) / 2) * columnSpacing
            const localX = facade.alongZ ? facade.x : along
            const localZ = facade.alongZ ? along : facade.z
            const worldX = building.x + localX * Math.cos(building.angle) + localZ * Math.sin(building.angle)
            const worldZ = building.z - localX * Math.sin(building.angle) + localZ * Math.cos(building.angle)
            dummy.position.set(worldX, 2 + (row + 0.5) * rowSpacing, worldZ)
            dummy.rotation.set(0, facade.rotation, 0)
            dummy.scale.set(windowWidth, windowHeight, 1)
            dummy.updateMatrix()
            matrices.push(dummy.matrix.clone())

            const variation = (buildingIndex * 7 + row * 5 + column * 3 + facadeIndex) % 13
            const tint = variation === 0 || variation === 1
              ? '#dfbd79'
              : building.hasGlass
                ? variation % 2 === 0 ? '#8faebb' : '#466d82'
                : variation % 2 === 0 ? '#7995a1' : '#4d6d7d'
            colors.push(new THREE.Color(tint))
          }
        }
      })
    })

    return { matrices, colors }
  }, [buildings])
  useEffect(() => {
    if (!windowMeshes.current) return
    windows.matrices.forEach((matrix, index) => {
      windowMeshes.current!.setMatrixAt(index, matrix)
      windowMeshes.current!.setColorAt(index, windows.colors[index])
    })
    windowMeshes.current.instanceMatrix.needsUpdate = true
    if (windowMeshes.current.instanceColor) windowMeshes.current.instanceColor.needsUpdate = true
  }, [windows])
  useEffect(() => () => {
    windowGeometry.dispose()
    windowMaterial.dispose()
  }, [windowGeometry, windowMaterial])

  return <group>
    {/* ── Sol principal ── */}
    <mesh rotation-x={-Math.PI / 2} position={[0, -0.65, 0]} receiveShadow>
      <planeGeometry args={[800, 600]}/>
      <meshStandardMaterial color={activeTrack.theme.ground} roughness={1}/>
    </mesh>

    {/* ── Zone intérieure du circuit ── */}
    <mesh rotation-x={-Math.PI / 2} position={[0, -0.1, 0]} receiveShadow>
      <planeGeometry args={[220, 160]}/>
      <meshStandardMaterial color={activeTrack.theme.infield} roughness={1}/>
    </mesh>

    {/* ── Bâtiments de la ville ── */}
    {buildings.map((building, index) => <group key={index} position={[building.x, 0, building.z]} rotation-y={building.angle}>
      {/* Corps du bâtiment */}
      <mesh position={[0, building.height / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[building.width, building.height, building.depth]}/>
        <meshStandardMaterial color={building.color} roughness={0.68} metalness={0.08}/>
      </mesh>
      {/* Toit */}
      <mesh position={[0, building.height + 0.2, 0]} castShadow>
        <boxGeometry args={[building.width * 0.76, 0.4, building.depth * 0.76]}/>
        <meshStandardMaterial color={building.roofColor} roughness={0.8}/>
      </mesh>
      {/* Antenne / équipements de toit */}
      {index % 4 === 0 && <mesh position={[0, building.height + 2.5, 0]} castShadow>
        <cylinderGeometry args={[0.08, 0.1, 5, 5]}/>
        <meshStandardMaterial color="#888" metalness={0.6} roughness={0.4}/>
      </mesh>}
      {/* Façade vitrée (bâtiments modernes) */}
      {building.hasGlass && <mesh position={[0, building.height * 0.5, building.depth / 2 + 0.04]}>
        <boxGeometry args={[building.width * 0.9, building.height * 0.85, 0.06]}/>
        <meshPhysicalMaterial color="#4a7898" roughness={0.05} metalness={0.1} transparent opacity={0.55} transmission={0.3}/>
      </mesh>}

      {/* Corniche intermédiaire */}
      <mesh position={[0, building.height * 0.6, building.depth / 2 + 0.055]}>
        <boxGeometry args={[building.width * 0.76, 0.14, 0.04]}/>
        <meshStandardMaterial color="#e5e1d5" roughness={0.5}/>
      </mesh>
    </group>)}
    <instancedMesh ref={windowMeshes} args={[windowGeometry, windowMaterial, windows.matrices.length]}/>

    <Grandstands/>
    <Track/>
    <SafetyBarrier/>
    <TrackDetails raceStateRef={raceStateRef}/>
    <CircuitObjects/>
    <TeamFanFlags/>
  </group>
}

function FormulaCar({ carRef, playerCarRef, raceStateRef, isPlayer }: {
  carRef: { current: SimCar }
  playerCarRef: { current: SimCar }
  raceStateRef: RaceStateRef
  isPlayer: boolean
}) {
  const group = useRef<THREE.Group>(null)
  const simpleGroup = useRef<THREE.Group>(null)
  const detailedGroup = useRef<THREE.Group>(null)
  const wheels = useRef<(THREE.Mesh | null)[]>([])
  const detailedWheels = useRef<(THREE.Mesh | null)[]>([])
  const wheelHubs = useRef<(THREE.Group | null)[]>([])
  const detailedWheelHubs = useRef<(THREE.Group | null)[]>([])
  const drsFlap = useRef<THREE.Mesh>(null)
  const brakeLightMat = useRef<THREE.MeshStandardMaterial>(null)
  const discMats = useRef<(THREE.MeshStandardMaterial | null)[]>([])
  const tireRingMats = useRef<(THREE.MeshStandardMaterial | null)[]>([])
  const exhaustL = useRef<THREE.PointLight>(null)
  const exhaustR = useRef<THREE.PointLight>(null)
  const accent = useMemo(() => new THREE.Color(carRef.current.color), [carRef])
  const rim = useMemo(() => new THREE.MeshStandardMaterial({ color: '#92999a', metalness: 0.82, roughness: 0.24 }), [])
  const carbonMat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#0d1215', roughness: 0.5, metalness: 0.3 }), [])
  const glassMat = useMemo(() => new THREE.MeshPhysicalMaterial({ color: '#1a2f42', roughness: 0, metalness: 0.1, transparent: true, opacity: 0.72, transmission: 0.4 }), [])
  const offset = useMemo(() => new THREE.Vector3(), [])
  useEffect(() => () => { rim.dispose(); carbonMat.dispose(); glassMat.dispose() }, [rim, carbonMat, glassMat])
  useFrame((state, delta) => {
    if (!group.current) return
    const car = carRef.current
    const position = pointAt(car.progress)
    const tangent = tangentAt(car.progress)
    offset.set(tangent.z * car.lane * 3.15, 0, -tangent.x * car.lane * 3.15)
    group.current.position.set(position.x + offset.x, 0, position.z + offset.z)
    const driftAngle = Math.atan2(car.lateralVelocity * 3.15, Math.max(car.speed / 3.6, 4))
    group.current.rotation.y = Math.atan2(tangent.x, tangent.z) + driftAngle
    group.current.rotation.z = -car.steeringAngle * Math.min(car.speed / 100, 1) * 0.14
    const progressGap = car.progress - playerCarRef.current.progress
    const wrappedGap = progressGap - Math.round(progressGap)
    const showDetailedModel = isPlayer || Math.abs(wrappedGap) * SIM_TRACK_LENGTH_METERS <= 112
    if (simpleGroup.current) simpleGroup.current.visible = !showDetailedModel
    if (detailedGroup.current) detailedGroup.current.visible = showDetailedModel
    const spin = car.speed * delta * 0.055
    wheels.current.forEach((wheel) => { if (wheel) wheel.rotation.x += spin })
    detailedWheels.current.forEach((wheel) => { if (wheel) wheel.rotation.x += spin })
    wheelHubs.current.forEach((hub, index) => {
      if (hub) hub.rotation.y = index < 2 ? car.steeringAngle : 0
    })
    detailedWheelHubs.current.forEach((hub, index) => {
      if (hub) hub.rotation.y = index < 2 ? car.steeringAngle : 0
    })
    if (isPlayer) {
      const rs = raceStateRef.current
      // DRS rear flap visually tilts open inside active DRS zone
      if (drsFlap.current) {
        const targetRot = rs.drsActive ? -0.78 : 0
        drsFlap.current.rotation.x += (targetRot - drsFlap.current.rotation.x) * (1 - Math.exp(-14 * delta))
      }
      // Pirelli compound sidewall color on player tyres
      const compoundHex = rs.tire === 'SOFT' ? '#ef4444' : rs.tire === 'MEDIUM' ? '#facc15' : '#e5e7eb'
      tireRingMats.current.forEach((mat) => {
        if (mat) mat.color.set(compoundHex)
      })
      // Rear brake/rain light reflects braking and caution states
      if (brakeLightMat.current) {
        const caution = rs.status === 'safety-car' || rs.status === 'virtual-safety-car'
        const flash = Math.sin(state.clock.elapsedTime * 16) > 0
        brakeLightMat.current.emissiveIntensity = rs.isBraking ? 3.2 : caution ? (flash ? 2.4 : 0.25) : 0.35
      }
      // Brake discs glow hotter under heavy braking at high speed
      const glowTarget = rs.isBraking ? Math.min(2.6, car.speed / 110) : 0.05
      discMats.current.forEach((mat) => {
        if (mat) mat.emissiveIntensity += (glowTarget - mat.emissiveIntensity) * (1 - Math.exp(-10 * delta))
      })
      // Exhaust glow scales with speed
      if (exhaustL.current && exhaustR.current) {
        const active = car.speed > 18 ? (car.speed / 340) * 1.1 + Math.sin(state.clock.elapsedTime * 42) * 0.2 : 0.08
        exhaustL.current.intensity = active
        exhaustR.current.intensity = active
      }
    }
  })
  const wheelPositions = [[-1, 0.52, 1.55], [1, 0.52, 1.55], [-1, 0.52, -1.44], [1, 0.52, -1.44]] as const

  const compactModel = <group ref={simpleGroup} visible={!isPlayer}>
    <mesh geometry={chassisGeometry} rotation-x={Math.PI / 2} position={[0, 0.97, 0]}>
      <meshStandardMaterial color={accent} roughness={0.38} metalness={0.18}/>
    </mesh>
    <mesh position={[0, 0.64, 2.61]}><boxGeometry args={[2.6, 0.14, 0.38]}/><primitive object={carbonMat} attach="material"/></mesh>
    <mesh position={[0, 0.73, -2.12]}><boxGeometry args={[2.45, 0.18, 0.36]}/><primitive object={carbonMat} attach="material"/></mesh>
    {wheelPositions.map((position, index) => <group key={index} ref={(node) => { wheelHubs.current[index] = node }} position={position}>
      <mesh ref={(node) => { wheels.current[index] = node }} rotation={[0, 0, Math.PI / 2]}>
        <primitive object={tireGeometry} attach="geometry"/>
        <meshStandardMaterial color="#0d1012" roughness={0.92}/>
      </mesh>
    </group>)}
  </group>

  return <group ref={group}>
    {compactModel}
    <group ref={detailedGroup} visible={isPlayer}>
    {/* ── Carrosserie principale avec clearcoat brillant ── */}
    <mesh geometry={chassisGeometry} rotation-x={Math.PI / 2} position={[0, 0.97, 0]} castShadow receiveShadow>
      <meshPhysicalMaterial color={accent} roughness={0.22} metalness={0.25} clearcoat={1.0} clearcoatRoughness={0.08} reflectivity={0.9}/>
    </mesh>

    {/* ── Cockpit (halo + vitre) ── */}
    <mesh position={[0, 0.75, 0.35]} castShadow>
      <boxGeometry args={[0.9, 0.4, 1.16]}/>
      <meshPhysicalMaterial color={accent} roughness={0.2} clearcoat={0.8} clearcoatRoughness={0.06}/>
    </mesh>

    {/* Vitre cockpit en verre physique */}
    <mesh position={[0, 1.08, 0.12]}>
      <capsuleGeometry args={[0.26, 0.6, 5, 10]}/>
      <primitive object={glassMat} attach="material"/>
    </mesh>

    {/* ── Pontons latéraux ── */}
    {[-1, 1].map((side) => <group key={side}>
      <mesh position={[side * 0.58, 0.68, 0.18]} castShadow>
        <boxGeometry args={[0.62, 0.38, 1.15]}/>
        <meshPhysicalMaterial color={accent} roughness={0.28} clearcoat={0.6}/>
      </mesh>
      {/* Entrée d'air */}
      <mesh position={[side * 0.6, 0.78, 0.68]}>
        <boxGeometry args={[0.08, 0.14, 0.42]}/>
        <primitive object={carbonMat} attach="material"/>
      </mesh>
      {/* Bargeboard */}
      <mesh position={[side * 0.47, 0.87, -0.3]}>
        <boxGeometry args={[0.08, 0.035, 1.14]}/>
        <primitive object={carbonMat} attach="material"/>
      </mesh>
      <mesh position={[side * 0.57, 0.61, 0.12]}>
        <boxGeometry args={[0.1, 0.035, 0.92]}/>
        <primitive object={carbonMat} attach="material"/>
      </mesh>
      {/* Aileron arrière latéral */}
      <mesh position={[side * 0.74, 0.82, -2.1]} castShadow>
        <boxGeometry args={[0.12, 0.66, 0.32]}/>
        <meshPhysicalMaterial color={accent} roughness={0.3} clearcoat={0.5}/>
      </mesh>
      {/* Feux de position LED */}
      <mesh position={[side * 0.93, 0.7, -0.12]}>
        <boxGeometry args={[0.04, 0.06, 0.48]}/>
        <meshStandardMaterial color="#f0f0ea" emissive="#62645f" emissiveIntensity={0.2}/>
      </mesh>
    </group>)}

    {/* ── Aileron avant ── */}
    <mesh position={[0, 0.64, 2.61]} castShadow>
      <boxGeometry args={[2.6, 0.14, 0.38]}/>
      <primitive object={carbonMat} attach="material"/>
    </mesh>
    <mesh position={[0, 0.78, 2.76]} castShadow>
      <boxGeometry args={[2.35, 0.16, 0.07]}/>
      <meshStandardMaterial color={accent} roughness={0.3}/>
    </mesh>
    {/* Flap avant */}
    <mesh position={[0, 0.86, 2.68]}>
      <boxGeometry args={[2.1, 0.07, 0.18]}/>
      <primitive object={carbonMat} attach="material"/>
    </mesh>

    {/* ── Aileron arrière haut ── */}
    <mesh position={[0, 0.73, -2.12]} castShadow>
      <boxGeometry args={[2.45, 0.18, 0.36]}/>
      <meshStandardMaterial color={accent} roughness={0.3}/>
    </mesh>
    <mesh position={[0, 0.97, -2.1]} castShadow>
      <boxGeometry args={[1.9, 0.12, 0.08]}/>
      <primitive object={carbonMat} attach="material"/>
    </mesh>
    {/* DRS flap (s'ouvre visuellement en zone DRS) */}
    <mesh ref={drsFlap} position={[0, 1.09, -2.14]}>
      <boxGeometry args={[1.72, 0.07, 0.18]}/>
      <primitive object={carbonMat} attach="material"/>
    </mesh>

    {/* ── Lumière de freinage + feu arrière ── */}
    <mesh position={[0, 0.57, -1.84]}>
      <boxGeometry args={[0.44, 0.08, 0.08]}/>
      <meshStandardMaterial ref={brakeLightMat} color="#cc1a1a" emissive="#ff0000" emissiveIntensity={0.35}/>
    </mesh>
    {/* Feux LED arrière */}
    <mesh position={[0, 0.48, -1.92]}>
      <boxGeometry args={[0.44, 0.08, 0.08]}/>
      <meshStandardMaterial color={isPlayer ? '#ef2828' : '#ffcf6a'} emissive={isPlayer ? '#ff0000' : '#ff8800'} emissiveIntensity={1.2}/>
    </mesh>
    {/* Lumières d'échappement (optimisées pour le joueur uniquement) */}
    {isPlayer && (
      <>
        <pointLight ref={exhaustL} position={[-0.35, 0.52, -2.05]} color="#ff5500" intensity={1.0} distance={5} decay={2}/>
        <pointLight ref={exhaustR} position={[0.35, 0.52, -2.05]} color="#ff4400" intensity={1.0} distance={5} decay={2}/>
      </>
    )}

    {/* ── Halo de sécurité ── */}
    <mesh position={[0, 1.42, 0.02]} rotation-x={Math.PI / 2}>
      <torusGeometry args={[0.42, 0.055, 8, 28]}/>
      <primitive object={carbonMat} attach="material"/>
    </mesh>

    {/* ── Casque pilote ── */}
    <mesh position={[0, 1.08, -0.12]} castShadow>
      <sphereGeometry args={[0.25, 18, 14]}/>
      <meshPhysicalMaterial color={isPlayer ? '#0a1620' : '#d8c9a7'} roughness={0.3} clearcoat={0.7}/>
    </mesh>
    {/* Vitre casque */}
    <mesh position={[0, 1.08, 0.08]}>
      <sphereGeometry args={[0.26, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.46]}/>
      <meshPhysicalMaterial color="#2a4a60" transparent opacity={0.65} roughness={0} metalness={0.1} side={THREE.DoubleSide}/>
    </mesh>

    {/* ── Bloc moteur visible ── */}
    <mesh position={[0, 0.88, 0.08]} rotation-x={Math.PI / 2} castShadow>
      <capsuleGeometry args={[0.34, 0.72, 6, 12]}/>
      <meshStandardMaterial color="#0d1518" roughness={0.4} metalness={0.2}/>
    </mesh>

    {/* ── Roll hoop ── */}
    <mesh position={[0, 1.44, -0.52]}>
      <boxGeometry args={[0.09, 0.56, 0.1]}/>
      <primitive object={carbonMat} attach="material"/>
    </mesh>

    {/* ── Pneus + jantes ── */}
    {wheelPositions.map((position, index) => <group key={index} ref={(node) => { detailedWheelHubs.current[index] = node }} position={position}>
      <mesh ref={(node) => { detailedWheels.current[index] = node }} rotation={[0, 0, Math.PI / 2]} castShadow>
        <primitive object={tireGeometry} attach="geometry"/>
        <meshStandardMaterial color="#0d1012" roughness={0.92} metalness={0.0}/>
      </mesh>
      <mesh position={[position[0] * 0.13, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
        <primitive object={rimGeometry} attach="geometry"/>
        <primitive object={rim} attach="material"/>
      </mesh>
      {/* Disques de frein lumineux (chauffent au freinage) */}
      <mesh position={[position[0] * 0.05, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.26, 0.26, 0.05, 20]}/>
        <meshStandardMaterial ref={(m) => { discMats.current[index] = m }} color="#4a2b24" emissive="#ff4400" emissiveIntensity={0.05}/>
      </mesh>
      {/* Anneau Pirelli coloré selon la gomme (Rouge/Jaune/Blanc) */}
      <mesh position={[position[0] * 0.18, 0, 0]} rotation={[0, Math.PI / 2, 0]}>
        <torusGeometry args={[0.37, 0.025, 8, 24]}/>
        <meshStandardMaterial ref={(m) => { tireRingMats.current[index] = m }} color="#ef4444" roughness={0.5}/>
      </mesh>
    </group>)}

    {/* ── Numéro de voiture ── */}
    {isPlayer && <mesh position={[0, 1.3, 0.55]} rotation-x={-0.3}>
      <planeGeometry args={[0.6, 0.22]}/>
      <meshStandardMaterial color="#f10808" emissive="#ff0000" emissiveIntensity={0.4}/>
    </mesh>}
    </group>
  </group>
}

function RaceWorld({ simulation, input, audio, audioEnabled, onSnapshot, cameraZoom, trackId }: RaceSceneProps) {
  const track = useMemo(() => setActiveTrack(trackId), [trackId])
  const { camera } = useThree()
  const lastSnapshot = useRef(0)
  const previousGear = useRef(0)
  const cameraShake = useRef(0)
  const cameraInitialized = useRef(false)
  useEffect(() => {
    cameraInitialized.current = false
  }, [trackId])
  const desiredCamera = useMemo(() => new THREE.Vector3(), [])
  const desiredLookAt = useMemo(() => new THREE.Vector3(), [])
  const smoothedLookAt = useMemo(() => new THREE.Vector3(), [])
  const carRefs = useMemo(() => {
    const refs = new Map<string, { current: SimCar }>()
    simulation.getCars().forEach((car) => refs.set(car.id, { current: car }))
    return refs
  }, [simulation])
  const raceStateRef = useRef({
    status: 'green' as RaceStatus,
    tire: 'SOFT' as 'SOFT' | 'MEDIUM' | 'HARD',
    drsActive: false,
    isBraking: false,
    inSlipstream: false,
    speed: 0,
  })

  useEffect(() => {
    const unsubscribe = RaceEventBus.getInstance().subscribe((event) => {
      if (event.type === 'race:crash') {
        const intensity = event.intensity ?? 0.5
        const isScrape = event.contactType === 'scrape'
        cameraShake.current = Math.max(cameraShake.current, (isScrape ? 0.16 : 0.42) * intensity)
        if (audioEnabled) {
          if (isScrape) audio.playScrape(intensity)
          else audio.playImpact(intensity)
        }
      }
    })
    return () => unsubscribe()
  }, [audio, audioEnabled])
  useFrame((state, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05)
    const snapshot = simulation.advance(delta, input.current)
    raceStateRef.current.status = snapshot.status
    raceStateRef.current.tire = snapshot.tire
    raceStateRef.current.drsActive = snapshot.drsActive
    raceStateRef.current.isBraking = snapshot.isBraking
    raceStateRef.current.inSlipstream = snapshot.inSlipstream
    raceStateRef.current.speed = snapshot.speed
    snapshot.cars.forEach((car) => {
      const ref = carRefs.get(car.id)
      if (ref) ref.current = car
    })
    const player = snapshot.cars.find((car) => car.isPlayer)
    if (player) {
      const position = pointAt(player.progress)
      const tangent = tangentAt(player.progress)
      const laneOffsetX = tangent.z * player.lane * 3.15
      const laneOffsetZ = -tangent.x * player.lane * 3.15
      const speedRatio = Math.min(snapshot.speed / 340, 1)
      const followDistance = 8.4 + speedRatio * 0.7
      const cameraHeight = 3.6 - speedRatio * 0.18
      desiredCamera.set(
        position.x + laneOffsetX - tangent.x * followDistance,
        cameraHeight,
        position.z + laneOffsetZ - tangent.z * followDistance,
      )
      // Look along the actual track curve ahead while following the car's lane
      const ahead = pointAt(player.progress + 0.022)
      const aheadTangent = tangentAt(player.progress + 0.022)
      const aheadLaneX = aheadTangent.z * player.lane * 3.15 * 0.7
      const aheadLaneZ = -aheadTangent.x * player.lane * 3.15 * 0.7
      desiredLookAt.set(
        ahead.x + aheadLaneX,
        1.15,
        ahead.z + aheadLaneZ,
      )
      if (!cameraInitialized.current) {
        camera.position.copy(desiredCamera)
        smoothedLookAt.copy(desiredLookAt)
        cameraInitialized.current = true
      } else {
        camera.position.lerp(desiredCamera, 1 - Math.exp(-8.5 * delta))
        smoothedLookAt.lerp(desiredLookAt, 1 - Math.exp(-10 * delta))
      }
      if (cameraShake.current > 0.002) {
        camera.position.x += (Math.random() - 0.5) * cameraShake.current
        camera.position.y += (Math.random() - 0.5) * cameraShake.current * 0.6
        cameraShake.current *= 0.86
      }
      camera.lookAt(smoothedLookAt)
      if (camera instanceof THREE.PerspectiveCamera) {
        const targetFov = 58 + speedRatio * 5 + (snapshot.drsActive ? 1.5 : 0)
        const fovDelta = Math.abs(targetFov - camera.fov)
        const zoomDelta = Math.abs(cameraZoom - camera.zoom)
        if (fovDelta > 0.05 || zoomDelta > 0.001) {
          camera.fov += (targetFov - camera.fov) * (1 - Math.exp(-4.0 * delta))
          camera.zoom += (cameraZoom - camera.zoom) * (1 - Math.exp(-5.0 * delta))
          camera.updateProjectionMatrix()
        }
      }
    }
    if (audioEnabled) {
      const gear = snapshot.gear
      if (gear > 0 && previousGear.current > 0 && gear !== previousGear.current) audio.playShift()
      previousGear.current = gear
      audio.setEngineSpeed(snapshot.speed, snapshot.running, snapshot.rpm)
      audio.setSkid(player && Math.abs(player.lane) > 0.58 ? 0.8 : 0)
    }
    if (state.clock.elapsedTime - lastSnapshot.current > 0.08) {
      onSnapshot(snapshot)
      lastSnapshot.current = state.clock.elapsedTime
    }
  })

  // Trouver le pilote principal pour les effets spéciaux
  const playerCarRef = useMemo(() => {
    const entries = [...carRefs.entries()]
    return entries.find(([, ref]) => ref.current.isPlayer)?.[1] ?? entries[0]?.[1]
  }, [carRefs])

  return <>
    {/* ── Ciel & atmosphère du Grand Prix ── */}
    <color attach="background" args={[track.theme.sky]}/>
    <fog attach="fog" args={[track.theme.fog, track.theme.fogNear, track.theme.fogFar]}/>

    {/* ── Éclairage ambiant ── */}
    <hemisphereLight args={[track.theme.hemiSky, track.theme.hemiGround, track.theme.hemiIntensity]}/>

    {/* ── Lumière du soleil ── */}
    <directionalLight
      position={[-90, 72, -110]}
      intensity={track.theme.sunIntensity}
      color={track.theme.sunColor}
      castShadow
      shadow-mapSize-width={2048}
      shadow-mapSize-height={2048}
      shadow-camera-left={-160}
      shadow-camera-right={160}
      shadow-camera-top={160}
      shadow-camera-bottom={-160}
      shadow-bias={-0.0005}
    />

    {/* ── Lumière de remplissage ── */}
    <directionalLight position={[80, 60, 90]} intensity={1.2} color={track.theme.fillColor}/>

    {/* ── Lumière de sol ── */}
    <ambientLight intensity={track.theme.ambientIntensity} color={track.theme.ambientColor}/>

    {/* ── Effets spéciaux visuels ── */}
    <SunFlare/>
    <Clouds/>
    <HeatHaze/>

    {/* ── Halo moteur pour le joueur (optimisé pour éviter 20+ pointLights WebGL) ── */}
    {playerCarRef && <EngineGlow carRef={playerCarRef}/>}

    {/* ── Particules de vitesse pour le joueur ── */}
    {playerCarRef && <SpeedParticles carRef={playerCarRef}/>}

    {/* ── Étincelles de frottement / collision ── */}
    <ContactSparks/>

    {/* ── Ville et circuit (reconstruit proprement au changement de GP) ── */}
    <City key={track.id} raceStateRef={raceStateRef}/>

    {/* ── Voitures ── */}
    {playerCarRef && [...carRefs.entries()].map(([id, carRef]) => <FormulaCar key={id} carRef={carRef} playerCarRef={playerCarRef} raceStateRef={raceStateRef} isPlayer={carRef.current.isPlayer}/>)}
  </>
}

type FallbackBuilding = { x: number; z: number; width: number; height: number; color: string }

const fallbackBuildings: FallbackBuilding[] = Array.from({ length: 44 }, (_, index) => {
  const angle = (index / 44) * Math.PI * 2
  return {
    x: Math.cos(angle) * (220 + (index % 4) * 12),
    z: Math.sin(angle) * (155 + (index % 5) * 9),
    width: 7 + (index * 13) % 11,
    height: 9 + (index * 17) % 25,
    color: ['#b6ada1', '#d0c4b0', '#9da9ab', '#c6c0b3'][index % 4],
  }
})

function drawPolygon(context: CanvasRenderingContext2D, points: Array<{ x: number; y: number }>, color: string) {
  if (points.length < 3) return
  context.beginPath()
  context.moveTo(points[0].x, points[0].y)
  for (let index = 1; index < points.length; index++) context.lineTo(points[index].x, points[index].y)
  context.closePath()
  context.fillStyle = color
  context.fill()
}

function drawRaceFallback(context: CanvasRenderingContext2D, width: number, height: number, snapshot: RaceSnapshot, cameraZoom: number) {
  const player = snapshot.cars.find((car) => car.isPlayer)
  if (!player || width <= 0 || height <= 0) return

  const focalLength = height * 0.48 * cameraZoom
  const horizon = height * 0.365
  const cameraHeight = 4.35
  const cameraDistance = 9.2
  const playerPosition = pointAt(player.progress)
  const playerTangent = tangentAt(player.progress)
  const trackLength = trackCurve.getLength()
  const project = (x: number, y: number, z: number) => {
    const dx = x - playerPosition.x
    const dz = z - playerPosition.z
    const forward = dx * playerTangent.x + dz * playerTangent.z
    const lateral = dx * playerTangent.z - dz * playerTangent.x - player.lane * 3.15
    const depth = cameraDistance + forward
    if (depth < 1.5) return null
    const scale = focalLength / depth
    return { x: width / 2 + lateral * scale, y: horizon + (cameraHeight - y) * scale, scale, depth }
  }
  const sky = context.createLinearGradient(0, 0, 0, horizon + height * 0.08)
  sky.addColorStop(0, '#7894a3')
  sky.addColorStop(0.72, '#b5c4c5')
  sky.addColorStop(1, '#d2d0c1')
  context.fillStyle = sky
  context.fillRect(0, 0, width, height)
  const ground = context.createLinearGradient(0, horizon, 0, height)
  ground.addColorStop(0, '#788d7a')
  ground.addColorStop(1, '#394c43')
  context.fillStyle = ground
  context.fillRect(0, horizon, width, height - horizon)

  const visibleBuildings = fallbackBuildings.map((building) => {
    const dx = building.x - playerPosition.x
    const dz = building.z - playerPosition.z
    return { ...building, forward: dx * playerTangent.x + dz * playerTangent.z, lateral: dx * playerTangent.z - dz * playerTangent.x }
  }).filter((building) => building.forward > 20 && building.forward < 250).sort((a, b) => b.forward - a.forward)
  visibleBuildings.forEach((building) => {
    const depth = cameraDistance + building.forward
    const scale = focalLength / depth
    const x = width / 2 + (building.lateral - player.lane * 3.15) * scale
    const buildingWidth = building.width * scale
    const top = horizon + (cameraHeight - building.height) * scale
    const bottom = horizon + cameraHeight * scale
    if (x + buildingWidth < 0 || x - buildingWidth > width || bottom < 0 || top > height) return
    context.fillStyle = '#27323755'
    context.fillRect(x - buildingWidth * 0.42 + 3, top + 5, buildingWidth, Math.max(2, bottom - top))
    context.fillStyle = building.color
    context.fillRect(x - buildingWidth / 2, top, buildingWidth, bottom - top)
    context.fillStyle = '#756f67'
    context.fillRect(x - buildingWidth * 0.38, top - 2, buildingWidth * 0.76, Math.max(2, scale * 0.32))
    const windowWidth = Math.max(1.5, scale * 0.7)
    const windowHeight = Math.max(2, scale * 0.9)
    const columns = Math.max(2, Math.floor(building.width / 2.8))
    const rows = Math.max(1, Math.floor(building.height / 4.5))
    for (let row = 0; row < rows; row++) {
      for (let column = 0; column < columns; column++) {
        context.fillStyle = (row + column) % 3 === 0 ? '#779098b5' : '#dfc78dba'
        context.fillRect(x - buildingWidth * 0.34 + column * (buildingWidth * 0.68 / columns), top + scale * 1.4 + row * (bottom - top) / (rows + 1), windowWidth, windowHeight)
      }
    }
  })

  const samples: Array<{ distance: number; left: { x: number; y: number }; right: { x: number; y: number }; leftOuter: { x: number; y: number }; rightOuter: { x: number; y: number } }> = []
  for (let distance = 165; distance >= -7; distance -= 3) {
    const progress = player.progress + distance / trackLength
    const center = pointAt(progress)
    const tangent = tangentAt(progress)
    const sideX = tangent.z
    const sideZ = -tangent.x
    const projected = (offset: number) => project(center.x + sideX * offset, 0.02, center.z + sideZ * offset)
    const left = projected(-4.8)
    const right = projected(4.8)
    const leftOuter = projected(-5.55)
    const rightOuter = projected(5.55)
    if (left && right && leftOuter && rightOuter) samples.push({ distance, left, right, leftOuter, rightOuter })
  }
  drawPolygon(context, [...samples.map((sample) => sample.left), ...samples.slice().reverse().map((sample) => sample.right)], '#3c4141')
  for (let index = 0; index < samples.length - 1; index++) {
    const first = samples[index]
    const second = samples[index + 1]
    const curbColor = Math.floor(first.distance / 7) % 2 === 0 ? '#e6e3d9' : '#d92c36'
    drawPolygon(context, [first.leftOuter, second.leftOuter, second.left, first.left], curbColor)
    drawPolygon(context, [first.right, second.right, second.rightOuter, first.rightOuter], curbColor)
    const centerFirst = project(playerPosition.x + playerTangent.x * first.distance, 0.025, playerPosition.z + playerTangent.z * first.distance)
    const centerSecond = project(playerPosition.x + playerTangent.x * second.distance, 0.025, playerPosition.z + playerTangent.z * second.distance)
    if (centerFirst && centerSecond && Math.floor(first.distance / 18) % 2 === 0) {
      context.strokeStyle = '#d8d9d2aa'
      context.lineWidth = Math.max(0.6, centerFirst.scale * 0.035)
      context.beginPath()
      context.moveTo(centerFirst.x, centerFirst.y)
      context.lineTo(centerSecond.x, centerSecond.y)
      context.stroke()
    }
  }

  for (let distance = 145; distance > -3; distance -= 8) {
    for (const side of [-1, 1]) {
      const progress = player.progress + distance / trackLength
      const center = pointAt(progress)
      const tangent = tangentAt(progress)
      const barrier = project(center.x + tangent.z * 6.35 * side, 0, center.z - tangent.x * 6.35 * side)
      const top = project(center.x + tangent.z * 6.35 * side, 0.78, center.z - tangent.x * 6.35 * side)
      if (!barrier || !top) continue
      const barrierWidth = Math.max(1, barrier.scale * 0.52)
      context.fillStyle = '#26303155'
      context.fillRect(barrier.x - barrierWidth, barrier.y - barrierWidth * 0.12, barrierWidth * 2, barrierWidth * 0.3)
      context.fillStyle = '#a8b0aa'
      context.fillRect(barrier.x - barrierWidth / 2, top.y, barrierWidth, barrier.y - top.y)
      context.fillStyle = '#d0d5ce'
      context.fillRect(barrier.x - barrierWidth / 2, top.y, barrierWidth, Math.max(1, barrier.scale * 0.12))
    }
  }

  const cars = snapshot.cars.map((car) => {
    let gap = car.progress - player.progress
    gap -= Math.round(gap)
    return { car, distance: gap * trackLength }
  }).filter(({ car, distance }) => !car.isPlayer && distance > -6 && distance < 155).sort((a, b) => b.distance - a.distance)

  const drawCar = (car: SimCar, isPlayer: boolean) => {
    const center = pointAt(car.progress)
    const tangent = tangentAt(car.progress)
    const driftAngle = Math.atan2(car.lateralVelocity * 3.15, Math.max(car.speed / 3.6, 4))
    const heading = Math.atan2(tangent.x, tangent.z) + driftAngle
    const headingX = Math.sin(heading)
    const headingZ = Math.cos(heading)
    const sideX = headingZ
    const sideZ = -headingX
    const localPoint = (lateral: number, forward: number, y: number) => project(
      center.x + headingX * forward + sideX * (car.lane * 3.15 + lateral),
      y,
      center.z + headingZ * forward + sideZ * (car.lane * 3.15 + lateral),
    )
    const leftRear = localPoint(-1.45, -2.25, 0.56)
    const rightRear = localPoint(1.45, -2.25, 0.56)
    const rightFront = localPoint(0.62, 2.35, 0.56)
    const leftFront = localPoint(-0.62, 2.35, 0.56)
    const base = localPoint(0, -0.1, 0.02)
    if (!leftRear || !rightRear || !rightFront || !leftFront || !base) return
    context.fillStyle = '#111b1780'
    context.beginPath()
    context.ellipse(base.x + base.scale * 0.12, base.y, base.scale * 1.75, base.scale * 0.62, 0, 0, Math.PI * 2)
    context.fill()
    for (const forward of [-1.45, 1.35]) {
      for (const lateral of [-1.08, 1.08]) {
        const wheel = localPoint(lateral, forward, 0.42)
        if (!wheel) continue
        context.fillStyle = '#101214'
        context.beginPath()
        context.ellipse(wheel.x, wheel.y, wheel.scale * 0.25, wheel.scale * 0.42, 0, 0, Math.PI * 2)
        context.fill()
      }
    }
    drawPolygon(context, [leftRear, rightRear, rightFront, leftFront], car.color)
    context.strokeStyle = '#101619'
    context.lineWidth = Math.max(1, base.scale * 0.05)
    context.stroke()
    const wingLeft = localPoint(-1.5, -2.3, 0.65)
    const wingRight = localPoint(1.5, -2.3, 0.65)
    if (wingLeft && wingRight) {
      context.strokeStyle = '#151a1d'
      context.lineWidth = Math.max(2, base.scale * 0.17)
      context.beginPath()
      context.moveTo(wingLeft.x, wingLeft.y)
      context.lineTo(wingRight.x, wingRight.y)
      context.stroke()
    }
    const cockpit = localPoint(0, 0.25, 1.2)
    if (cockpit) {
      context.fillStyle = '#101820'
      context.beginPath()
      context.ellipse(cockpit.x, cockpit.y, cockpit.scale * 0.34, cockpit.scale * 0.52, 0, 0, Math.PI * 2)
      context.fill()
      context.strokeStyle = isPlayer ? '#b5c5cc' : '#ffffff8a'
      context.lineWidth = Math.max(1, cockpit.scale * 0.055)
      context.stroke()
    }
    if (isPlayer) {
      context.fillStyle = '#e10600'
      context.fillRect(base.x - base.scale * 0.14, base.y + base.scale * 0.42, base.scale * 0.28, Math.max(2, base.scale * 0.12))
    }
  }

  cars.forEach(({ car }) => drawCar(car, false))
  drawCar(player, true)

  const vignette = context.createRadialGradient(width / 2, height * 0.46, height * 0.15, width / 2, height * 0.46, height * 0.82)
  vignette.addColorStop(0, '#00000000')
  vignette.addColorStop(1, '#07100d55')
  context.fillStyle = vignette
  context.fillRect(0, 0, width, height)
  const sunlight = context.createLinearGradient(0, horizon - 45, 0, horizon + 90)
  sunlight.addColorStop(0, '#ffffff00')
  sunlight.addColorStop(0.55, '#f4dfb416')
  sunlight.addColorStop(1, '#ffffff00')
  context.fillStyle = sunlight
  context.fillRect(0, horizon - 45, width, 135)
}

function RaceSceneFallback({ simulation, input, audio, audioEnabled, onSnapshot, cameraZoom, trackId }: RaceSceneProps) {
  setActiveTrack(trackId)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const canvas = canvasRef.current
    const context = canvas?.getContext('2d', { alpha: false })
    if (!canvas || !context) return
    let animationFrame = 0
    let previousTime = 0
    let lastSnapshotTime = 0
    let previousGear = 0
    const render = (time: number) => {
      const delta = previousTime ? Math.min((time - previousTime) / 1000, 0.05) : 0
      previousTime = time
      const snapshot = simulation.advance(delta, input.current)
      const bounds = canvas.getBoundingClientRect()
      const pixelRatio = Math.min(window.devicePixelRatio || 1, 1.5)
      const pixelWidth = Math.round(bounds.width * pixelRatio)
      const pixelHeight = Math.round(bounds.height * pixelRatio)
      if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
        canvas.width = pixelWidth
        canvas.height = pixelHeight
      }
      context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0)
      drawRaceFallback(context, bounds.width, bounds.height, snapshot, cameraZoom)
      if (audioEnabled) {
        const gear = snapshot.speed < 20 ? 0 : Math.min(8, Math.floor(snapshot.speed / 43) + 1)
        if (gear > 0 && previousGear > 0 && gear !== previousGear) audio.playShift()
        previousGear = gear
        audio.setEngineSpeed(snapshot.speed, snapshot.running, snapshot.rpm)
        const player = snapshot.cars.find((car) => car.isPlayer)
        audio.setSkid(player && Math.abs(player.lane) > 0.58 ? 0.8 : 0)
      }
      if (time - lastSnapshotTime > 90) {
        onSnapshot(snapshot)
        lastSnapshotTime = time
      }
      animationFrame = window.requestAnimationFrame(render)
    }
    animationFrame = window.requestAnimationFrame(render)
    return () => window.cancelAnimationFrame(animationFrame)
  }, [simulation, input, audio, audioEnabled, onSnapshot, cameraZoom])
  return <canvas ref={canvasRef} role="img" aria-label="Vue du circuit Riviera GP en rendu 2D"/>
}

class WebGLFallbackBoundary extends Component<{ children: ReactNode; fallback: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  render() {
    if (this.state.failed) return this.props.fallback
    return this.props.children
  }
}

export const F1RaceScene = memo(function F1RaceScene(props: RaceSceneProps) {
  const fallback = <RaceSceneFallback {...props}/>
  return <WebGLFallbackBoundary fallback={fallback}>
    <Canvas
      dpr={[1, 1.5]}
      camera={{ position: [0, 7, 18], fov: 60, near: 0.1, far: 700 }}
      shadows="soft"
      gl={{
        antialias: true,
        alpha: false,
        powerPreference: 'high-performance',
        toneMapping: THREE.ACESFilmicToneMapping,
        toneMappingExposure: 1.1,
      }}
      fallback={fallback}
    >
      <RaceWorld {...props}/>
    </Canvas>
  </WebGLFallbackBoundary>
})
