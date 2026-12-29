import { type ReactNode, useState } from "react"
import { Organ } from "../blood/Organ"
import type { Scene } from "../blood/shaders"
import { Click } from "../ui/click"
import { cn } from "../ui/cn"
import { Code, D, K, S, T } from "../ui/code"
import { Tabs, TabsList, TabsPanel, TabsTab } from "../ui/tabs"
import { Part } from "./Part"

type Tab = { id: string; scene: Scene; size: number; alt: string; line: string; hint: (on: boolean) => string; first: boolean; print: (on: boolean) => ReactNode }

const Line = ({ off, children }: { off?: boolean; children: ReactNode }) => <span className={cn("block", off && "text-faint [&_*]:text-faint")}>{children}</span>
const Bar = ({ n, hot }: { n: number; hot?: boolean }) => <span className={hot ? "text-hot" : "text-soft"}>{"▄".repeat(n).padEnd(20)}</span>

const tabs: Tab[] = [
  {
    id: "rules",
    scene: "valve",
    size: 0.44,
    alt: "a heart valve",
    line: "a rule is a valve. deny shuts it, allow opens it.",
    hint: (on) => (on ? "the valve to shut it." : "the valve to open it."),
    first: false,
    print: (on) => (
      <>
        <Line>
          <D>{"  1  "}</D>
          {on ? "allow" : <K>deny</K>} <S>"Google Chrome"</S> ad.doubleclick.net
        </Line>
        <Line>
          <D>{"  2  "}</D>
          <K>deny</K> Slack *.sentry.io
        </Line>
        <Line>
          <D>{"  3  "}</D>
          allow Spotify *
        </Line>
        <Line off>
          <D>{"  4  "}</D>
          deny Zoom * off
        </Line>
      </>
    ),
  },
  {
    id: "lists",
    scene: "germ",
    size: 0.36,
    alt: "a germ",
    line: "a list denies thousands of known servers at once.",
    hint: (on) => (on ? "the germ to turn the list off." : "the germ to turn the list on."),
    first: true,
    print: (on) => (
      <>
        <Line off={!on}>
          {on ? <K>on </K> : "off"}
          {`  ${"peter-lowe".padEnd(15)}${(on ? "3,571" : "").padStart(6)}  `}
          <T>ads and trackers</T>
        </Line>
        <Line off>
          {`off  ${"steven-black".padEnd(15)}${"".padStart(6)}  `}
          <T>ads and malware</T>
        </Line>
        <Line off>
          {`off  ${"spamhaus-drop".padEnd(15)}${"".padStart(6)}  `}
          <T>networks run by criminals</T>
        </Line>
      </>
    ),
  },
  {
    id: "log",
    scene: "strip",
    size: 0.42,
    alt: "a heart monitor strip",
    line: "each new connection is a spike. red ones were denied.",
    hint: (on) => (on ? "the strip to show the rest." : "the strip to hide the rest."),
    first: false,
    print: (on) => (
      <>
        {(
          [
            ["14:02:11", "new   ", "Google Chrome", "github.com"],
            ["14:02:12", "denied", "Google Chrome", "ad.doubleclick.net"],
            ["14:02:15", "new   ", "Spotify", "audio-fa.scdn.co"],
            ["14:02:19", "denied", "Slack", "o1.ingest.sentry.io"],
          ] as const
        )
          .filter((l) => !on || l[1] === "denied")
          .map(([at, word, app, server]) => (
            <Line key={at}>
              <D>{at}</D>
              {"  "}
              {word === "denied" ? <K>{word}</K> : <D>{word}</D>}
              {`  ${app} `}
              <D>to</D>
              {` ${server}`}
            </Line>
          ))}
      </>
    ),
  },
  {
    id: "history",
    scene: "glass",
    size: 0.46,
    alt: "an hourglass filled with blood",
    line: "what each app sent, and what it received.",
    hint: (on) => (on ? "the hourglass to see today." : "the hourglass to see the last 7 days."),
    first: false,
    print: (on) => (
      <>
        <Line>
          <D>{`${"app".padEnd(15)}${"sent".padStart(28)}${"received".padStart(11)}`}</D>
        </Line>
        {(
          [
            ["Dropbox", 20, "1.1 GB", "64 MB", 13, "210 MB", "9 MB"],
            ["Zoom", 11, "590 MB", "2.3 GB", 20, "318 MB", "1.2 GB"],
            ["Google Chrome", 4, "214 MB", "9.8 GB", 3, "41 MB", "1.4 GB"],
            ["Slack", 2, "96 MB", "1.7 GB", 1, "12 MB", "230 MB"],
          ] as const
        )
          .toSorted((a, b) => (on ? b[1] - a[1] : b[4] - a[4]))
          .map((r) => (
            <Line key={r[0]}>
              {r[0].padEnd(15)}
              <Bar n={on ? r[1] : r[4]} hot />
              {(on ? r[2] : r[5]).padStart(8)}
              <T>{(on ? r[3] : r[6]).padStart(11)}</T>
            </Line>
          ))}
      </>
    ),
  },
]

export function Organs() {
  const [on, setOn] = useState<Record<string, boolean>>(() => Object.fromEntries(tabs.map((t) => [t.id, t.first])))
  return (
    <Part
      id="tabs"
      title="four more organs"
      text={
        <>
          <p>the heart is the first tab. each of the other four draws what it holds.</p>
          <p>every tab is a plain command too, so it works in scripts, and with your agent.</p>
        </>
      }
    >
      <Tabs defaultValue="rules">
        <TabsList aria-label="deadvein's other tabs">
          {tabs.map((t) => (
            <TabsTab key={t.id} value={t.id}>
              {t.id}
            </TabsTab>
          ))}
        </TabsList>
        {tabs.map((t) => (
          <TabsPanel key={t.id} value={t.id}>
            <p className="hush mt-5">
              {t.line}
              <span className="ask">
                <Click /> {t.hint(on[t.id])}
              </span>
            </p>
            <div className="mt-4 grid grid-cols-[minmax(0,1fr)] items-center gap-x-10 gap-y-6 min-[1180px]:grid-cols-[340px_minmax(0,1fr)]">
              <button
                type="button"
                aria-pressed={on[t.id]}
                aria-label={`${t.alt}. press ${t.hint(on[t.id])}`}
                onClick={() => setOn((o) => ({ ...o, [t.id]: !o[t.id] }))}
                className="block h-[320px] w-full max-w-[340px] cursor-pointer border-0 bg-transparent p-0 max-md:mx-auto"
              >
                <Organ scene={t.scene} on={on[t.id]} size={t.size} className="block size-full" />
              </button>
              <div className="min-w-0">
                <p className="font-term text-code text-soft">
                  $ deadvein {t.id}
                  {t.id === "history" && (on.history ? " --days 7" : " --days 1")}
                </p>
                <Code className="mt-2 min-h-[140px]">{t.print(on[t.id])}</Code>
              </div>
            </div>
          </TabsPanel>
        ))}
      </Tabs>
    </Part>
  )
}
