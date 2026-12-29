import { useEffect, useRef } from "react"
import { Plate } from "./plate"

export const calm = () => typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches

export type Draw = (plate: Plate, dt: number, still: boolean) => void

export function Stage({ draw, pitch = 4, className, refresh, onBare }: { draw: Draw; pitch?: number; className?: string; refresh?: unknown; onBare?: () => void }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const latest = useRef(draw)
  const again = useRef<() => void>(undefined)
  latest.current = draw

  useEffect(() => {
    const canvas = ref.current!
    const plate = Plate.on(canvas)
    if (!plate) {
      onBare?.()
      return
    }
    const still = calm()
    let frame = 0
    let last = 0
    let seen = false
    const step = (now: number) => {
      frame = requestAnimationFrame(step)
      const gap = now - last
      if (gap < 7) return
      last = now
      latest.current(plate, Math.min(0.05, gap / 1000), false)
    }
    const once = () => plate.w > 0 && latest.current(plate, 0, still)
    const go = () => {
      cancelAnimationFrame(frame)
      once()
      if (still || !seen) return
      last = performance.now()
      frame = requestAnimationFrame(step)
    }
    const resize = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect
      if (!width || !height) return
      plate.fit(width, height, pitch)
      once()
    })
    const watch = new IntersectionObserver(
      ([entry]) => {
        seen = entry.isIntersecting
        if (seen) go()
        else cancelAnimationFrame(frame)
      },
      { rootMargin: "40px" },
    )
    const lost = (e: Event) => {
      e.preventDefault()
      cancelAnimationFrame(frame)
      onBare?.()
    }
    canvas.addEventListener("webglcontextlost", lost)
    again.current = () => still && once()
    resize.observe(canvas)
    watch.observe(canvas)
    return () => {
      canvas.removeEventListener("webglcontextlost", lost)
      cancelAnimationFrame(frame)
      watch.disconnect()
      resize.disconnect()
    }
  }, [pitch, onBare])

  useEffect(() => {
    again.current?.()
  }, [refresh])

  return <canvas ref={ref} className={className} aria-hidden="true" />
}
