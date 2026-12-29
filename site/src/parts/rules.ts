export type Verb = "deny" | "allow"
export type Rule = { id: number; verb: Verb; app: string; server: string; on: boolean }
export type Server = { name: string; out: number; in: number }
export type App = { name: string; servers: Server[] }
export type Fate = Verb | "open"

export const apps: App[] = [
  {
    name: "Google Chrome",
    servers: [
      { name: "www.youtube.com", out: 9200, in: 2100000 },
      { name: "github.com", out: 2100, in: 84000 },
      { name: "www.google-analytics.com", out: 21000, in: 310 },
      { name: "ad.doubleclick.net", out: 17500, in: 38800 },
      { name: "cdn.taboola.com", out: 12400, in: 96000 },
    ],
  },
  {
    name: "Slack",
    servers: [
      { name: "wss-primary.slack.com", out: 1800, in: 5400 },
      { name: "files.slack.com", out: 5200, in: 310000 },
      { name: "o1.ingest.sentry.io", out: 6400, in: 420 },
    ],
  },
  {
    name: "Spotify",
    servers: [
      { name: "audio-fa.scdn.co", out: 2100, in: 320000 },
      { name: "spclient.wg.spotify.com", out: 2300, in: 2600 },
    ],
  },
  { name: "Dropbox", servers: [{ name: "client.dropbox.com", out: 48000, in: 5200 }] },
]

const fits = (r: Rule, app: string, server: string) => r.on && r.app === app && (r.server === "*" || r.server === server)

export const fateOf = (rules: Rule[], app: string, server: string): Fate => {
  const hits = rules.filter((r) => fits(r, app, server))
  const best = hits.findLast((r) => r.server === server) ?? hits.at(-1)
  return best ? best.verb : "open"
}

export const decide = (rules: Rule[], verb: Verb, app: string, server: string, id: number): Rule[] => {
  const kept = rules.filter((r) => !(r.app === app && r.server === server)).map((r) => (server === "*" && r.app === app && r.verb !== verb ? { ...r, on: false } : r))
  return [...kept, { id, verb, app, server, on: true }]
}

export const speed = (n: number) => (n < 1 ? "" : n < 1000 ? `${Math.round(n)} B/s` : n < 1e6 ? `${n < 1e4 ? (n / 1000).toFixed(1) : Math.round(n / 1000)} kB/s` : `${(n / 1e6).toFixed(1)} MB/s`)
export const quoted = (app: string) => (app.includes(" ") ? `"${app}"` : app)
