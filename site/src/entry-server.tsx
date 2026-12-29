import { renderToString } from "react-dom/server"
import { App } from "./App"
import { home } from "./site.config"

export { missing } from "./site.config"
export const render = () => renderToString(<App />)

const text = "A firewall for your Mac's terminal, written in Blood. Every app is a vein on a beating heart. Deny one and it gets cut."
const alt = "There's bad blood in your Mac, beside a dotted drawing of a heart whose veins lead to apps, one of them cut and dripping"
export const head = () =>
  [
    `<link rel="canonical" href="${encodeURI(home)}" />`,
    `<meta property="og:type" content="website" />`,
    `<meta property="og:site_name" content="deadvein" />`,
    `<meta property="og:url" content="${encodeURI(home)}" />`,
    `<meta property="og:title" content="deadvein: there's bad blood in your Mac" />`,
    `<meta property="og:description" content="${text}" />`,
    `<meta property="og:image" content="${encodeURI(home)}og.png" />`,
    `<meta property="og:image:width" content="1200" />`,
    `<meta property="og:image:height" content="630" />`,
    `<meta property="og:image:alt" content="${alt}" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
  ].join("\n    ")
