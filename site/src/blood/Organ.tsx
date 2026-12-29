import { useCallback, useRef, useState } from "react"
import type { Scene } from "./shaders"
import { Stage } from "./Stage"
import type { Plate } from "./plate"

const ease = (from: number, to: number, dt: number, rate: number, still: boolean) => (still ? to : from + (to - from) * Math.min(1, dt * rate))

export function Organ({ scene, on, size = 0.46, className }: { scene: Scene; on: boolean; size?: number; className?: string }) {
  const s = useRef({ time: 3, open: on ? 1 : 0, on: on ? 1 : 0, turn: 0, beat: 0.55 })
  const want = useRef(on)
  const [bare, setBare] = useState(false)
  want.current = on
  const draw = useCallback(
    (p: Plate, dt: number, still: boolean) => {
      const a = s.current
      const goal = want.current ? 1 : 0
      a.time += dt
      a.beat += dt * 0.9
      a.open = ease(a.open, goal, dt, 6, still)
      a.on = ease(a.on, goal, dt, 5, still)
      a.turn += dt * (scene === "germ" ? 0.35 : scene === "strip" ? 0.9 : 1)
      if (scene === "strip") a.turn = 0
      const small = Math.min(p.w, p.h)
      const valve = scene === "valve"
      const glass = scene === "glass"
      p.paint({
        scene,
        time: a.time,
        beat: a.beat,
        open: glass ? 1 - a.on * 0.75 : a.open,
        on: valve ? 1 : a.on,
        turn: a.turn,
        x: p.w / 2,
        y: p.h / 2,
        size: small * size,
        spikes: scene === "strip" ? SPIKES.flatMap((high, i) => [0, i % 3 === 1 ? high : high * (1 - a.on), 0, 0, i % 3 === 1 ? 1 : 0, 0, 0, 0, 0, 0, 0, 0]) : undefined,
      })
    },
    [scene, size],
  )
  return bare ? <div className={className} /> : <Stage draw={draw} pitch={3} refresh={on} onBare={() => setBare(true)} className={className} />
}

const SPIKES = [0.62, 0.9, 0.55, 1, 0.7, 0.5, 0.85, 0.6, 0.95]
