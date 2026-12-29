import { useState } from "react"
import { Chrome } from "./parts/Chrome"
import { End } from "./parts/End"
import { Hero } from "./parts/Hero"
import { Limits } from "./parts/Limits"
import { Organs } from "./parts/Organs"
import { Proof } from "./parts/Proof"
import { methods, repo } from "./site.config"
import { InkDefs, Stamp } from "./ui/ink"

export function App() {
  const [method, setMethod] = useState(methods[0].id)
  const [denied, setDenied] = useState<number[]>([])
  return (
    <>
      <InkDefs />
      <nav aria-label="Page" className="page absolute inset-x-0 top-0 z-20 flex items-center justify-end gap-7 py-7">
        <span role="status">
          {denied.length > 0 && (
            <Stamp key={denied.length} small press>
              {denied.length} denied
            </Stamp>
          )}
        </span>
        <a className="text-soft no-underline transition-colors duration-150 hover:text-ink" href={repo}>
          github ↗
        </a>
      </nav>
      <main>
        <Hero method={method} onMethod={setMethod} denied={denied} onDenied={setDenied} />
        <Chrome />
        <Organs />
        <Proof />
        <Limits />
      </main>
      <End method={method} onMethod={setMethod} />
    </>
  )
}
