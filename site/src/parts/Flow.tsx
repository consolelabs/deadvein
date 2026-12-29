import { useEffect, useRef } from "react"
import { calm } from "../blood/Stage"
import { cn } from "../ui/cn"
import { speed } from "./rules"

const STEP = 7
const RISE = 7
const UP = 8
const DOWN = 6

export function Flow({ out, in: coming, className }: { out: number; in: number; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const want = useRef({ out, in: coming })
  want.current = { out, in: coming }

  useEffect(() => {
    const canvas = ref.current!
    const c = canvas.getContext("2d")!
    const still = calm()
    const past: [number, number][] = []
    let now = { ...want.current }
    let frame = 0
    let slide = 0
    let last = 0
    let w = 0
    let clock = 0
    const level = (v: number, top: number) => Math.sqrt(Math.min(1, v / top))
    const wobble = (t: number, a: number) => 0.72 + 0.28 * Math.sin(t * 0.9 + a) * Math.sin(t * 0.37 + a * 2)
    const take = () => {
      clock++
      now = { out: now.out + (want.current.out - now.out) * 0.35, in: now.in + (want.current.in - now.in) * 0.35 }
      past.push([level(now.in, 3.4e6) * wobble(clock * 0.5, 1), level(now.out, 1.5e5) * wobble(clock * 0.4, 4)])
      if (past.length > 220) past.shift()
    }
    const paint = () => {
      const h = canvas.height
      c.clearRect(0, 0, canvas.width, h)
      const mid = (UP + 0.5) * RISE
      const dot = (x: number, y: number, ink: string) => {
        c.fillStyle = ink
        c.beginPath()
        c.arc(x, y, 1.7, 0, 7)
        c.fill()
      }
      const cols = Math.floor(w / STEP)
      for (let k = 0; k <= cols; k++) {
        const got = past[past.length - 1 - (cols - k)]
        const x = k * STEP + STEP / 2 - slide * STEP
        if (!got) {
          dot(x, mid, "#3a3a3a")
          continue
        }
        const high = got[0] * UP
        const deep = got[1] * DOWN
        for (let r = 0; r < high; r++) if (r + 1 >= high || (k + r + past.length) % 3 === 0) dot(x, mid - r * RISE, r + 1 >= high ? "#e4e4e4" : "#5c5c5c")
        for (let r = 1; r <= deep; r++) dot(x, mid + r * RISE, r + 1 > deep ? "#7a1226" : "#dc1f3a")
        if (high < 0.35 && deep < 0.35) dot(x, mid, "#5c5c5c")
      }
    }
    const step = (t: number) => {
      frame = requestAnimationFrame(step)
      const dt = Math.min(0.05, (t - last) / 1000)
      last = t
      slide += dt * 7
      while (slide >= 1) {
        slide -= 1
        take()
      }
      paint()
    }
    const resize = new ResizeObserver(([e]) => {
      const dpr = Math.min(2, devicePixelRatio || 1)
      w = e.contentRect.width
      canvas.width = Math.round(w * dpr)
      canvas.height = Math.round(e.contentRect.height * dpr)
      c.setTransform(dpr, 0, 0, dpr, 0, 0)
      paint()
    })
    for (let i = 0; i < 220; i++) take()
    resize.observe(canvas)
    const watch = new IntersectionObserver(([e]) => {
      cancelAnimationFrame(frame)
      if (e.isIntersecting && !still) {
        last = performance.now()
        frame = requestAnimationFrame(step)
      }
    })
    watch.observe(canvas)
    return () => {
      cancelAnimationFrame(frame)
      resize.disconnect()
      watch.disconnect()
    }
  }, [])

  return (
    <div className={cn("grid grid-cols-[17ch_minmax(0,1fr)] items-center gap-x-4 px-3 max-sm:grid-cols-1 max-sm:px-2", className)}>
      <p className="max-sm:mb-2 max-sm:flex max-sm:gap-6">
        <span className="block">
          <span className="text-soft">in</span> {speed(coming) || "0 B/s"}
        </span>
        <span className="block text-hot">
          <span className="text-soft">out</span> {speed(out) || "0 B/s"}
        </span>
      </p>
      <canvas ref={ref} className="block h-[106px] w-full" aria-hidden="true" />
    </div>
  )
}
