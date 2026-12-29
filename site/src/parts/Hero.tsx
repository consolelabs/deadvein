import { useCallback, useEffect, useRef, useState } from "react"
import { type P, type Wire, Body, place } from "../blood/body"
import type { Plate } from "../blood/plate"
import { Stage, calm } from "../blood/Stage"
import { repo } from "../site.config"
import { cn } from "../ui/cn"
import { Stamp } from "../ui/ink"
import { Click } from "../ui/click"
import { Wordmark } from "../ui/wordmark"
import { Install } from "./Install"

type App = { name: string; left: boolean; top: number; wire: Omit<Wire, "at" | "push"> }

const apps: App[] = [
  { name: "Google Chrome", left: true, top: 0.15, wire: { from: [-0.49, 0.78], bend: [0, 0.75], pull: [0.13, -0.05], busy: 0.5, in: 1 } },
  { name: "Slack", left: true, top: 0.45, wire: { from: [-0.42, 0.14], bend: [-0.55, 0], pull: [0.09, 0.03], busy: 0.3, in: 0.4 } },
  { name: "Zoom", left: true, top: 0.86, wire: { from: [-0.5, -0.7], bend: [0, -0.7], pull: [0.13, 0.03], busy: 0.9, in: 0.8 } },
  { name: "Spotify", left: false, top: 0.1, wire: { from: [0.05, 0.95], bend: [0.04, 0.75], pull: [-0.14, -0.05], busy: 0.1, in: 0.9 } },
  { name: "Dropbox", left: false, top: 0.34, wire: { from: [0.42, 0.62], bend: [0.42, 0.02], pull: [-0.07, 0.04], busy: 1, in: 0.2 } },
  { name: "Google Updater", left: false, top: 0.79, wire: { from: [0.5, -0.4], bend: [0.35, -0.12], pull: [-0.09, -0.02], busy: 0.2, in: 0.1 } },
]

const low = (a: App) => a.top > 0.7
const wide = (): Wire[] => apps.map((a) => ({ ...a.wire, at: [a.left ? 0 : 1, a.top], push: [a.left ? 146 : -158, 0] }))
const thin = (): Wire[] => apps.map((a) => ({ ...a.wire, at: [a.left ? 0 : 1, a.top], push: [a.left ? 10 : -10, low(a) ? -14 : 22] }))

export function Hero({ method, onMethod, denied, onDenied }: { method: string; onMethod: (id: string) => void; denied: number[]; onDenied: (all: number[]) => void }) {
  const body = useRef<Body>(null)
  const box = useRef<HTMLDivElement>(null)
  const plate = useRef<Plate>(null)
  const swipe = useRef<P | null>(null)
  const moved = useRef(false)
  const [over, setOver] = useState(-1)
  const [bare, setBare] = useState(false)
  const now = useRef(denied)
  now.current = denied

  const act = useCallback(
    (i: number, u?: number, lean?: P) => {
      const b = body.current
      const still = calm()
      if (now.current.includes(i)) {
        b?.mend(i, still)
        now.current = now.current.filter((x) => x !== i)
      } else {
        b?.sever(i, u, lean, still)
        now.current = [...now.current, i]
      }
      onDenied(now.current)
    },
    [onDenied],
  )

  const draw = useCallback((p: Plate, dt: number, still: boolean) => {
    if (!body.current || (plate.current && plate.current.w < 560 !== p.w < 560)) {
      const old = body.current
      body.current = new Body(p.w < 560 ? thin() : wide())
      now.current.forEach((i) => body.current!.sever(i, old?.veins[i].cut || undefined, undefined, true))
    }
    plate.current = p
    const b = body.current
    b.step(p, dt)
    if (still) b.drops = []
    const at = place(p.w, p.h)
    p.paint({ scene: "heart", time: b.time, beat: b.beat, light: b.light, ...at }, (c) => b.draw(c, p))
  }, [])

  useEffect(() => {
    if (body.current) body.current.over = over
  }, [over])

  const spot = (e: React.PointerEvent): P => {
    const r = box.current!.getBoundingClientRect()
    return [e.clientX - r.left, e.clientY - r.top]
  }
  const drag = (e: React.PointerEvent) => {
    if (e.pointerType === "touch") return
    const p = spot(e)
    const from = swipe.current
    if (from && e.buttons === 1) {
      for (const hit of body.current?.across(from, p) ?? []) {
        moved.current = true
        act(hit.i, hit.u, [p[0] - from[0], p[1] - from[1]])
      }
      swipe.current = p
    } else swipe.current = null
    const near = body.current?.near(...p)
    setOver(near ? near.i : -1)
  }

  return (
    <header className="page relative min-[1180px]:min-h-[min(100svh,900px)]">
      <div className="pointer-events-none relative z-10 flex flex-col pt-[clamp(88px,13vh,124px)] max-w-[560px] min-[1180px]:pb-24">
        <Wordmark className="h-11 w-fit sm:h-12" />
        <h1 className="mt-11 text-hero font-bold tracking-[-0.02em]">
          <span className="line">
            there's{" "}
            <Stamp tilt press>
              bad blood
            </Stamp>
          </span>
          <span className="line [--i:1]">in your mac.</span>
          <span className="line [--i:2]">cut it out.</span>
        </h1>
        <p className="line mt-6 max-w-[50ch] text-pretty [--i:3]">
          a firewall for your mac's terminal, written in{" "}
          <a className="link pointer-events-auto" href="https://blood-lang.org/">
            blood
          </a>
          . every app is a vein on a beating heart. deny one and it gets cut.
        </p>
        <Install value={method} onValue={onMethod} className="line pointer-events-auto mt-10 w-full [--i:4]" />
        <p className="line pointer-events-auto mt-6 flex w-fit flex-wrap gap-x-8 gap-y-2 [--i:5]">
          <a className="go" href={repo}>
            star it on github ↗
          </a>
          <span className="text-soft">macOS 15 or newer, apple silicon.</span>
        </p>
      </div>
      <div
        ref={box}
        className={cn("@container relative mx-auto mt-14 h-[540px] max-w-[780px] touch-pan-y select-none sm:max-[1180px]:h-[640px] min-[1180px]:absolute min-[1180px]:top-6 [--off:clamp(0px,(100vw-1248px)/2,150px)] min-[1180px]:right-[calc(var(--off)*-1)] min-[1180px]:mt-0 min-[1180px]:h-[clamp(640px,calc(100svh-48px),820px)] min-[1180px]:w-[min(760px,calc(100%-560px+var(--off)))]", over >= 0 && "cursor-crosshair")}
        onPointerDown={(e) => {
          swipe.current = e.pointerType === "touch" ? null : spot(e)
          moved.current = false
        }}
        onPointerMove={drag}
        onPointerLeave={() => {
          swipe.current = null
          setOver(-1)
        }}
        onClick={(e) => {
          if (moved.current || (e.target as HTMLElement).closest("button")) return
          const r = box.current!.getBoundingClientRect()
          const near = body.current?.near(e.clientX - r.left, e.clientY - r.top, 26)
          if (near && near.i >= 0) act(near.i, near.u)
        }}
      >
        {bare ? <img src="./heart.png" alt="" className="absolute inset-0 size-full object-contain" /> : <Stage draw={draw} pitch={4} refresh={denied} onBare={() => setBare(true)} className="absolute inset-0 size-full" />}
        {apps.map((a, i) => {
          const cut = denied.includes(i)
          return (
            <button
              key={a.name}
              type="button"
              aria-pressed={cut}
              aria-label={`${a.name}: ${cut ? "denied" : "allowed"}`}
              onClick={() => act(i)}
              onPointerEnter={() => setOver(i)}
              onFocus={() => setOver(i)}
              onBlur={() => setOver(-1)}
              className={cn(
                "absolute h-11 cursor-pointer border-0 bg-transparent p-0 whitespace-nowrap",
                a.left ? "left-0 text-left @min-[560px]:w-[134px] @min-[560px]:text-right" : "right-0 text-right @min-[560px]:w-[146px] @min-[560px]:text-left",
                "@min-[560px]:-translate-y-1/2", low(a) ? "-translate-y-[10px]" : "-translate-y-[16px]",
              )}
              style={{ top: `${a.top * 100}%` }}
            >
              {cut ? (
                <Stamp small press>
                  {a.name}
                </Stamp>
              ) : (
                <span className={cn("transition-colors duration-100", over === i ? "text-hot" : "text-ink")}>{a.name}</span>
              )}
            </button>
          )
        })}
        <p className="pointer-events-none absolute inset-x-0 bottom-0 text-center text-soft">
          <span className="ask">
            {denied.length === apps.length ? (
              <>
                that was everything. <Click /> one to allow it.
              </>
            ) : denied.length ? (
              <>
                <Click /> it again to allow it.
              </>
            ) : (
              <>
                <Click /> a vein to cut it<span className="pointer-coarse:hidden">, or swipe across</span>.
              </>
            )}
          </span>
        </p>
      </div>
    </header>
  )
}
