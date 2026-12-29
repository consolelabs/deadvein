import { useEffect, useMemo, useRef, useState } from "react"
import { calm } from "../blood/Stage"
import { Click } from "../ui/click"
import { cn } from "../ui/cn"
import { Code, D, K, S } from "../ui/code"
import { Stamp } from "../ui/ink"
import { Flow } from "./Flow"
import { Part } from "./Part"
import { type Rule, type Verb, apps, decide, fateOf, quoted, speed } from "./rules"

type Row = { key: string; app: number; server: number }
type Past = { rules: Rule[]; last: number }

const SPAN = 24
const wave = (t: number, app: number, server: number) => Math.max(0.12, 0.72 + 0.42 * Math.sin(t * 1.3 + app * 2.1 + server * 1.7) * Math.sin(t * 0.41 + server) + 0.18 * Math.sin(t * 2.9 + server + app))

function Trail({ of, dead }: { of: number[]; dead: boolean }) {
  const dots = of.flatMap((v, i) => (v < 0.02 ? [`M${i * 7 + 3.5} 22h0`] : Array.from({ length: Math.max(1, Math.round(v * 4)) }, (_, r) => `M${i * 7 + 3.5} ${22 - r * 6}h0`)))
  return (
    <svg width="168" height="28" viewBox="0 0 168 28" aria-hidden="true" className={cn("block", dead ? "stroke-dried" : "stroke-red")}>
      <path d={dots.join("")} strokeWidth="3.4" strokeLinecap="round" />
    </svg>
  )
}

export function Chrome() {
  const [open, setOpen] = useState<number[]>([0])
  const [at, setAt] = useState("0/2")
  const [rules, setRules] = useState<Rule[]>([])
  const [last, setLast] = useState(-1)
  const [past, setPast] = useState<Past[]>([])
  const [tick, setTick] = useState(0)
  const [cuts, setCuts] = useState<Record<string, number>>({})
  const grid = useRef<HTMLDivElement>(null)
  const next = useRef(1)

  useEffect(() => {
    if (calm()) return
    let timer = 0
    const watch = new IntersectionObserver(([e]) => {
      clearInterval(timer)
      if (e.isIntersecting) timer = window.setInterval(() => setTick((t) => t + 1), 1000)
    })
    watch.observe(grid.current!)
    return () => {
      clearInterval(timer)
      watch.disconnect()
    }
  }, [])

  const rows = useMemo<Row[]>(() => apps.flatMap((a, i) => [{ key: `${i}`, app: i, server: -1 }, ...(open.includes(i) ? a.servers.map((_, j) => ({ key: `${i}/${j}`, app: i, server: j })) : [])]), [open])
  const here = Math.max(0, rows.findIndex((r) => r.key === at))
  const row = rows[here]

  const live = (app: number, server: number) => {
    const s = apps[app].servers[server]
    if (fateOf(rules, apps[app].name, s.name) === "deny") return { out: 0, in: 0 }
    const now = wave(tick, app, server)
    return { out: s.out * now, in: s.in * now }
  }
  const trail = (app: number, server: number) =>
    Array.from({ length: SPAN }, (_, i) => {
      const then = tick - SPAN + 1 + i
      const list = server < 0 ? apps[app].servers.map((_, j) => j) : [server]
      const on = list.filter((j) => !(cuts[`${app}/${j}`] <= then))
      const most = Math.max(...list.map((j) => apps[app].servers[j].out)) * 1.3
      return on.reduce((sum, j) => sum + apps[app].servers[j].out * wave(then, app, j), 0) / (server < 0 ? list.reduce((a, j) => a + apps[app].servers[j].out, 0) * 1.3 : most)
    })
  const sum = (app: number) => apps[app].servers.map((_, j) => live(app, j)).reduce((a, b) => ({ out: a.out + b.out, in: a.in + b.in }), { out: 0, in: 0 })
  const all = apps.map((_, i) => sum(i)).reduce((a, b) => ({ out: a.out + b.out, in: a.in + b.in }), { out: 0, in: 0 })

  const settle = (now: Rule[]) =>
    setCuts((old) => Object.fromEntries(apps.flatMap((a, i) => a.servers.flatMap((s, j) => (fateOf(now, a.name, s.name) === "deny" ? [[`${i}/${j}`, old[`${i}/${j}`] ?? tick] as const] : [])))))
  const judge = (verb: Verb) => {
    const id = next.current++
    const now = decide(rules, verb, apps[row.app].name, row.server < 0 ? "*" : apps[row.app].servers[row.server].name, id)
    setPast((p) => [...p, { rules, last }])
    setRules(now)
    settle(now)
    setLast(id)
  }
  const undo = () => {
    const back = past.at(-1)
    if (!back) return
    setRules(back.rules)
    settle(back.rules)
    setLast(back.last)
    setPast((p) => p.slice(0, -1))
  }
  const flip = () => {
    if (open.includes(row.app)) {
      setOpen((o) => o.filter((x) => x !== row.app))
      setAt(`${row.app}`)
    } else setOpen((o) => [...o, row.app])
  }
  const move = (by: number) => setAt(rows[Math.min(rows.length - 1, Math.max(0, here + by))].key)

  const keys: Record<string, () => void> = { j: () => move(1), ArrowDown: () => move(1), k: () => move(-1), ArrowUp: () => move(-1), G: () => move(99), " ": flip, d: () => judge("deny"), a: () => judge("allow"), u: undo }
  const hints: [string, string, () => void][] = [
    ["space", open.includes(row.app) ? "close" : "open", flip],
    ["d", "deny", keys.d],
    ["a", "allow", keys.a],
    ["u", "undo", undo],
  ]

  return (
    <Part
      id="try"
      title="one server, or the whole app"
      text={
        <>
          <p>
            chrome stays. <span className="whitespace-nowrap">google-analytics</span> goes.
          </p>
          <p>what you deny on an app covers every server under it. each decision is one plain line in a file you can edit.</p>
        </>
      }
    >
      <p className="hush">
        four apps with made-up traffic.{" "}
        <span className="ask">
          <Click /> a row, then <span className="pointer-coarse:hidden">press d</span>
          <span className="hidden pointer-coarse:inline">tap deny</span>.
        </span>
      </p>
      <div className="mt-5 font-term text-code">
        <div className="flex flex-wrap gap-x-7 px-3 max-sm:gap-x-4 max-sm:px-2">
          {hints.map(([key, word, run]) => (
            <button
              key={key}
              type="button"
              tabIndex={-1}
              onClick={() => {
                run()
                grid.current?.focus({ preventScroll: true })
              }}
              className="hint h-9 cursor-pointer border-0 bg-transparent p-0 pointer-coarse:h-11"
            >
              <b>{key}</b> <span className="text-soft">{word}</span>
            </button>
          ))}
          <span aria-hidden="true" className="ml-auto flex h-9 items-center gap-[1ch] text-right text-soft max-sm:hidden">
            <span className="w-[10ch]">out</span>
            <span className="w-[10ch]">in</span>
          </span>
        </div>
        <div
          ref={grid}
          role="treegrid"
          aria-label="Apps and the servers they use"
          aria-activedescendant={`row-${row.key}`}
          tabIndex={0}
          className="mt-2 outline-offset-[6px] focus-visible:outline-1 focus-visible:outline-faint"
          onKeyDown={(e) => {
            if (e.metaKey || e.ctrlKey || e.altKey || !keys[e.key]) return
            e.preventDefault()
            keys[e.key]()
          }}
        >
          {rows.map((r) => {
            const app = apps[r.app]
            const isApp = r.server < 0
            const now = isApp ? sum(r.app) : live(r.app, r.server)
            const fates = isApp ? app.servers.map((s) => fateOf(rules, app.name, s.name)) : [fateOf(rules, app.name, app.servers[r.server].name)]
            const cut = fates.filter((f) => f === "deny").length
            const dead = cut === fates.length
            const kept = fates.every((f) => f === "allow")
            const word = dead ? "denied" : cut ? `${cut} denied` : kept ? "allowed" : ""
            return (
              <div
                key={r.key}
                id={`row-${r.key}`}
                role="row"
                aria-level={isApp ? 1 : 2}
                aria-selected={r.key === row.key}
                aria-expanded={isApp ? open.includes(r.app) : undefined}
                className="row"
                onClick={() => {
                  setAt(r.key)
                  if (isApp && r.key === row.key) flip()
                }}
              >
                <span aria-hidden="true" className={cn("text-[1.35em] leading-none", r.key === row.key ? "text-hot" : "text-faint")}>
                  {r.key === row.key || isApp ? (isApp && open.includes(r.app) ? "▾" : "▸") : ""}
                </span>
                <span role="gridcell" className={cn("truncate", isApp ? "font-bold" : "pl-[2ch]", dead && "text-hot")}>
                  {isApp ? app.name : app.servers[r.server].name}
                </span>
                <span role="gridcell" className={cn("text-right", dead ? "text-hot" : "text-soft")}>
                  {word}
                </span>
                <span role="gridcell" className="pl-4 max-[1179px]:hidden">
                  <Trail of={trail(r.app, r.server)} dead={dead} />
                </span>
                <span role="gridcell" className="text-right max-sm:hidden">
                  {speed(now.out)}
                </span>
                <span role="gridcell" className="text-right text-soft max-sm:hidden">
                  {speed(now.in)}
                </span>
              </div>
            )
          })}
        </div>
        <Flow out={all.out} in={all.in} className="mt-6" />
      </div>
      <p className="hush mt-10">~/.config/deadvein/rules</p>
      <Code className="mt-2 min-h-[112px]">
        {rules.length === 0 && <D>nothing denied yet.</D>}
        {rules.map((r) => (
          <span key={r.id} className={cn("block", !r.on && "text-faint [&_*]:text-faint")}>
            {r.verb === "deny" ? <K>deny</K> : "allow"} {r.app.includes(" ") ? <S>{quoted(r.app)}</S> : r.app} {r.id === last ? <Stamp small press>{r.server}</Stamp> : r.server}
            {!r.on && " off"}
          </span>
        ))}
      </Code>
    </Part>
  )
}
