export const site = {
  owner: "consolelabs",
  domain: "deadvein.console.so",
  brew: "consolelabs/tap/deadvein",
  port: "deadvein",
  tarball: "deadvein-macos-arm64.tar.gz",
}

export const mailing = false

export const repo = `https://github.com/${site.owner}/deadvein`
export const home = `https://${site.domain}/`

export type Method = { id: string; lines: string[]; note: string }

export const methods: Method[] = [
  { id: "agent", lines: [`install this ${repo}/blob/main/README.md`], note: "paste it to your agent. it installs the cli and the skill." },
  { id: "homebrew", lines: [`brew install ${site.brew}`], note: "deadvein update gets the newest version." },
  { id: "curl", lines: [`curl -fsSL https://${site.domain}/install.sh | sh`], note: "downloads the newest release. deadvein update gets the next one." },
  { id: "nix", lines: [`nix profile install github:${site.owner}/deadvein`], note: "needs flakes turned on." },
  { id: "mise", lines: [`mise use -g github:${site.owner}/deadvein`], note: "takes the program from the github release." },
  { id: "source", lines: [`git clone ${repo}`, "cd deadvein && ./build.sh"], note: "needs blood 0.0.25. you get ./deadvein." },
]

export const missing = ["owner", "domain"].filter((key) => `<${key}>` === site[key as "owner" | "domain"])
