import { useEffect, useRef } from "react"
import { calm } from "./Stage"

const STEP = 7
const beat = (u: number) => -0.12 * Math.exp(-(((u - 0.3) / 0.045) ** 2)) + 0.2 * Math.exp(-(((u - 0.4) / 0.014) ** 2)) - 1 * Math.exp(-(((u - 0.45) / 0.016) ** 2)) + 0.46 * Math.exp(-(((u - 0.5) / 0.018) ** 2)) - 0.2 * Math.exp(-(((u - 0.68) / 0.05) ** 2))

export function Pulse({ className }: { className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const canvas = ref.current!
    const c = canvas.getContext("2d")!
    const still = calm()
    let w = 0
    let h = 0
    let frame = 0
    let last = 0
    let head = 0
    const wide = () => Math.max(260, Math.min(400, w / 3))
    const paint = () => {
      c.clearRect(0, 0, w, h)
      const mid = Math.round((h * 0.62) / STEP) * STEP
      const tall = h * 0.52
      const cols = Math.ceil(w / STEP)
      const at = still ? w : head
      for (let k = 0; k < cols; k++) {
        const x = k * STEP + STEP / 2
        const behind = (at - x + w + 120) % (w + 120)
        const fresh = still ? 0.6 : Math.max(0, 1 - behind / (w * 0.8))
        const y0 = mid + beat((x / wide()) % 1) * tall
        const y1 = mid + beat(((x + STEP) / wide()) % 1) * tall
        const from = Math.round(Math.min(y0, y1) / STEP)
        const to = Math.round(Math.max(y0, y1) / STEP)
        for (let r = from; r <= to; r++) {
          const lead = !still && behind < 26
          c.fillStyle = lead ? "#ff707a" : fresh > 0.45 ? "#dc1f3a" : fresh > 0.12 ? "#7a1226" : "#33161c"
          c.beginPath()
          c.arc(x, r * STEP, lead ? 2.4 : 1.8, 0, 7)
          c.fill()
        }
      }
    }
    const step = (t: number) => {
      frame = requestAnimationFrame(step)
      head = (head + (Math.min(50, t - last) / 1000) * Math.max(260, w * 0.32)) % (w + 120)
      last = t
      paint()
    }
    const resize = new ResizeObserver(([e]) => {
      const dpr = Math.min(2, devicePixelRatio || 1)
      w = e.contentRect.width
      h = e.contentRect.height
      canvas.width = Math.round(w * dpr)
      canvas.height = Math.round(h * dpr)
      c.setTransform(dpr, 0, 0, dpr, 0, 0)
      paint()
    })
    const watch = new IntersectionObserver(([e]) => {
      cancelAnimationFrame(frame)
      if (!e.isIntersecting || still) return
      last = performance.now()
      frame = requestAnimationFrame(step)
    })
    resize.observe(canvas)
    watch.observe(canvas)
    return () => {
      cancelAnimationFrame(frame)
      resize.disconnect()
      watch.disconnect()
    }
  }, [])
  return <canvas ref={ref} className={className} aria-hidden="true" />
}
