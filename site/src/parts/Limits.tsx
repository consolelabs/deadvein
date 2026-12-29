import { Part } from "./Part"

const limits: [string, string][] = [
  ["a few bytes can get out", "it cuts a connection right after it sees it, so the first bytes may already be gone."],
  ["it guards while it runs", "when you quit, everything gets through again. it changes no system file."],
  ["it needs your password", "only an admin can stop traffic. the password goes straight to macOS. press space to only watch."],
  ["some servers have no name", "then you see the address. names come from the lookups your mac makes."],
]

export function Limits() {
  return (
    <Part
      id="limits"
      title="what it can't do"
      text={
        <>
          <p>deadvein uses pf, the firewall macOS already has.</p>
          <p>a firewall with a system extension is stronger. if one missed byte is too many, use one of those.</p>
        </>
      }
    >
      <dl className="grid gap-x-12 gap-y-9 sm:grid-cols-2">
        {limits.map(([term, line]) => (
          <div key={term}>
            <dt className="font-medium">{term}</dt>
            <dd className="hush mt-1">{line}</dd>
          </div>
        ))}
      </dl>
    </Part>
  )
}
