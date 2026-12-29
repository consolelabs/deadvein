import { type Plate, ink } from "./plate"

export type P = [number, number]
export type Wire = { at: P; push: P; from: P; bend: P; pull: P; busy: number; in: number }
type Vein = { wire: Wire; cut: number; since: number; heal: number; lean: P; pts: P[]; far: number[]; long: number; went: number; came: number; next: number; seed: number }
type Drop = { x: number; y: number; vx: number; vy: number; r: number; age: number; pale: boolean }

const N = 56
const SAG = 96
const rnd = Math.random
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v))
const recoil = (t: number) => (t <= 0 ? 0 : 1 - Math.exp(-5 * t) * Math.cos(10 * t))
const mix = (a: number, b: number, u: number) => a + (b - a) * u

export type Place = { x: number; y: number; size: number }
export const place = (w: number, h: number): Place => (w < 560 ? { x: w * 0.5, y: h * 0.56, size: Math.min(w * 0.27, h * 0.25) } : { x: w * 0.5, y: h * 0.535, size: Math.min(w * 0.27, h * 0.305) })

export class Body {
  veins: Vein[]
  drops: Drop[] = []
  beat = 0.55
  time = 4
  light = 1
  over = -1
  private slashes: { a: P; b: P; age: number }[] = []

  constructor(wires: Wire[]) {
    this.veins = wires.map((wire, i) => ({ wire, cut: 0, since: 0, heal: 9, lean: [0.35, 1], pts: [], far: [], long: 1, went: i * 23, came: i * 41, next: 0, seed: i * 1.7 + 0.4 }))
  }

  get dead() {
    return this.veins.filter((v) => v.cut > 0).length
  }

  sever(i: number, u = 0.52, lean: P = [0.35, 1], still = false) {
    const v = this.veins[i]
    if (v.cut) return false
    v.cut = clamp(u, 0.3, 0.8)
    v.since = still ? 4 : 0
    v.lean = lean
    v.next = 1.1
    if (still || !v.pts.length) return true
    const [x, y] = this.spot(v, v.cut)
    const s = Math.hypot(...lean) || 1
    this.slashes.push({ a: [x - (lean[0] / s) * 46, y - (lean[1] / s) * 46], b: [x + (lean[0] / s) * 46, y + (lean[1] / s) * 46], age: 0 })
    const [dx, dy] = this.way(v, v.cut)
    for (let k = 0; k < 22; k++) {
      const side = k % 3 ? 1 : -1
      const speed = 60 + rnd() * 260
      this.drops.push({ x, y, vx: dx * side * speed * 0.7 + (rnd() - 0.5) * 120, vy: dy * side * speed * 0.7 - 60 - rnd() * 230, r: 2.4 + rnd() * 3.6, age: -rnd() * 0.12, pale: false })
    }
    return true
  }

  mend(i: number, still = false) {
    const v = this.veins[i]
    if (!v.cut) return
    v.heal = still ? 9 : 0
    if (still) v.cut = 0
  }

  private spot(v: Vein, u: number): P {
    const k = clamp(u) * N
    const i = Math.min(N - 1, Math.floor(k))
    return [mix(v.pts[i][0], v.pts[i + 1][0], k - i), mix(v.pts[i][1], v.pts[i + 1][1], k - i)]
  }

  private way(v: Vein, u: number): P {
    const i = Math.min(N - 1, Math.floor(clamp(u) * N))
    const dx = v.pts[i + 1][0] - v.pts[i][0]
    const dy = v.pts[i + 1][1] - v.pts[i][1]
    const s = Math.hypot(dx, dy) || 1
    return [dx / s, dy / s]
  }

  near(x: number, y: number, reach = 20) {
    let best = { i: -1, u: 0, d: reach }
    this.veins.forEach((v, i) => {
      for (let k = 5; k <= N; k++) {
        if (!v.pts[k]) return
        const d = Math.hypot(v.pts[k][0] - x, v.pts[k][1] - y)
        if (d < best.d) best = { i, u: k / N, d }
      }
    })
    return best
  }

  across(a: P, b: P) {
    const out: { i: number; u: number }[] = []
    const side = (p: P, q: P, r: P) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0])
    this.veins.forEach((v, i) => {
      if (v.cut) return
      for (let k = 5; k < N; k++) {
        const p = v.pts[k]
        const q = v.pts[k + 1]
        if (p && q && side(a, b, p) * side(a, b, q) < 0 && side(p, q, a) * side(p, q, b) < 0) {
          out.push({ i, u: k / N })
          return
        }
      }
    })
    return out
  }

  private lay(v: Vein, w: number, h: number, at: Place) {
    const { wire } = v
    const p0: P = [at.x + wire.from[0] * at.size, at.y - wire.from[1] * at.size]
    const p1: P = [p0[0] + wire.bend[0] * at.size, p0[1] - wire.bend[1] * at.size]
    const p3: P = [wire.at[0] * w + wire.push[0], wire.at[1] * h + wire.push[1]]
    const p2: P = [p3[0] + wire.pull[0] * w, p3[1] + wire.pull[1] * h]
    const open = this.gap(v)
    v.pts = []
    v.far = [0]
    for (let k = 0; k <= N; k++) {
      const u = k / N
      const n = 1 - u
      const sway = 4 * u * n
      const x = n * n * n * p0[0] + 3 * n * n * u * p1[0] + 3 * n * u * u * p2[0] + u * u * u * p3[0] + Math.cos(this.time * 0.5 + v.seed * 3 + u * 3) * 4 * sway
      const y = n * n * n * p0[1] + 3 * n * n * u * p1[1] + 3 * n * u * u * p2[1] + u * u * u * p3[1] + Math.sin(this.time * 0.7 + v.seed + u * 5) * 7 * sway
      v.pts.push([x, y])
      if (k) v.far.push(v.far[k - 1] + Math.hypot(x - v.pts[k - 1][0], y - v.pts[k - 1][1]))
    }
    v.long = v.far[N]
    if (open > 0)
      for (let k = 0; k <= N; k++) {
        const off = Math.abs(v.far[k] - v.cut * v.long)
        const s = clamp(1 - off / SAG)
        v.pts[k][1] += 24 * Math.min(1, v.long / 260) * open * s * s * (k / N < v.cut ? 1 : 0.7)
      }
  }

  private gap(v: Vein) {
    if (!v.cut) return 0
    return recoil(v.since - 0.1) * (v.heal < 9 ? 1 - clamp(v.heal / 0.3) : 1)
  }

  step(plate: Plate, dt: number) {
    const at = place(plate.w, plate.h)
    const thin = plate.w < 560 ? 0.62 : 1
    this.time += dt
    const live = this.veins.length - this.dead
    this.beat += dt * (live ? 0.62 + 0.075 * live : 0.32)
    this.light += ((live ? 1 : 0.72) - this.light) * Math.min(1, dt * 2)
    for (const v of this.veins) {
      this.lay(v, plate.w, plate.h, at)
      v.went += dt * (30 + v.wire.busy * 60)
      v.came += dt * (34 + v.wire.in * 70)
      if (!v.cut) continue
      v.since += dt
      if (v.heal < 9) {
        v.heal += dt
        if (v.heal > 0.32) {
          v.cut = 0
          v.heal = 9
        }
        continue
      }
      v.next -= dt
      if (v.next < 0) {
        v.next = 0.7 + rnd() * (v.since > 8 ? 3.4 : 1.3)
        const g = 17 * thin * this.gap(v)
        const [x, y] = this.spot(v, v.cut - g / v.long)
        this.drops.push({ x, y: y + 5 * thin, vx: 0, vy: 0, r: (3.2 + rnd() * 2) * thin, age: -0.5, pale: false })
      }
    }
    for (const d of this.drops) {
      d.age += dt
      if (d.age < 0) continue
      d.vy += 760 * dt
      d.x += d.vx * dt
      d.y += d.vy * dt
    }
    this.drops = this.drops.filter((d) => d.y < plate.h + 30)
    for (const s of this.slashes) s.age += dt
    this.slashes = this.slashes.filter((s) => s.age < 0.3)
  }

  draw(c: CanvasRenderingContext2D, plate: Plate) {
    const thin = plate.w < 560 ? 0.62 : 1
    c.lineCap = "round"
    const order = this.veins.map((_, i) => i).sort((a, b) => (this.veins[a].cut ? 1 : 0) - (this.veins[b].cut ? 1 : 0))
    for (const i of order) {
      const v = this.veins[i]
      const g = (17 * thin * this.gap(v)) / v.long
      const drained = v.cut ? clamp((v.since - 0.15) / 1.5) * (v.heal < 9 ? 0 : 1) : 0
      const wide = (u: number) => {
        const far = (this.beat % 1) * 1.7 - 0.15
        const push = Math.exp(-(((far - u) / 0.1) ** 2))
        const alive = !v.cut || u < v.cut
        const lip = v.cut ? Math.exp(-((Math.max(0, Math.abs(u - v.cut) - g) * v.long) / 7)) * 3 * this.gap(v) : 0
        return (mix(20, 8.5, Math.sqrt(u)) + (alive ? push * 4.5 : -drained * 2) + lip + (this.over === i && !v.cut ? 2 : 0)) * thin
      }
      for (const [part, shift, tone] of [
        [1, 0, 0.34],
        [0.66, -0.12, 0.6],
        [0.2, -0.24, 0.93],
      ]) {
        for (let k = 0; k < N; k++) {
          const u = (k + 0.5) / N
          if (v.cut && Math.abs(u - v.cut) < g) continue
          const [dx, dy] = this.way(v, u)
          const size = wide(u)
          const outer = v.cut > 0 && u > v.cut
          const dry = outer && (u - v.cut) / (1 - v.cut) < drained * 1.05
          const up = dx > 0 ? 1 : -1
          const nx = dy * up
          const ny = -dx * up
          const lift = -shift * size
          c.strokeStyle = ink(dry ? tone * 0.42 : this.over === i ? tone * 1.15 : tone)
          c.lineWidth = size * part
          c.beginPath()
          c.moveTo(v.pts[k][0] + nx * lift, v.pts[k][1] + ny * lift)
          c.lineTo(v.pts[k + 1][0] + nx * lift, v.pts[k + 1][1] + ny * lift)
          c.stroke()
        }
      }
      this.cells(c, v, v.went, 92 - v.wire.busy * 40, false, g, thin)
      if (!v.cut) this.cells(c, v, -v.came, 104 - v.wire.in * 50, true, g, thin)
      if (v.cut && g > 0)
        for (const side of [-1, 1]) {
          const [x, y] = this.spot(v, v.cut + side * g)
          c.fillStyle = ink(side < 0 ? 1 : 0.62, false, true)
          c.beginPath()
          c.arc(x, y, wide(v.cut + side * g) * 0.42, 0, 7)
          c.fill()
        }
    }
    for (const d of this.drops) {
      const born = d.age < 0 ? clamp(1 + d.age / 0.5) : 1
      const tall = 1 + Math.min(1.3, Math.abs(d.vy) * 0.0034)
      c.fillStyle = ink(d.r > 4 ? 0.9 : 0.8, d.pale, true)
      c.beginPath()
      c.ellipse(d.x, d.y, d.r * born, d.r * born * tall, 0, 0, 7)
      c.fill()
    }
    for (const s of this.slashes) {
      const head = clamp(s.age / 0.08)
      const tail = clamp((s.age - 0.1) / 0.18)
      c.strokeStyle = ink(1, true, true)
      c.lineWidth = 4.5 * thin * (1 - tail * 0.6)
      c.beginPath()
      c.moveTo(mix(s.a[0], s.b[0], tail), mix(s.a[1], s.b[1], tail))
      c.lineTo(mix(s.a[0], s.b[0], head), mix(s.a[1], s.b[1], head))
      c.stroke()
    }
  }

  private cells(c: CanvasRenderingContext2D, v: Vein, run: number, every: number, pale: boolean, g: number, thin: number) {
    const start = pale ? 47 : 0
    for (let far = (((run + start) % every) + every) % every; far < v.long; far += every) {
      const u = far / v.long
      if (u < 0.08 || (v.cut && u > v.cut - g)) continue
      const [x, y] = this.spot(v, u)
      const [dx, dy] = this.way(v, u)
      const r = mix(5, 3, u) * thin
      c.fillStyle = ink(pale ? 1 : 0.95, pale)
      c.beginPath()
      c.ellipse(x, y, r * 1.9, r, Math.atan2(dy, dx), 0, 7)
      c.fill()
    }
  }
}
