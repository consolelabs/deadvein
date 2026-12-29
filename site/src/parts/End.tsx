import { Pulse } from "../blood/Pulse"
import { mailing, repo } from "../site.config"
import { Install } from "./Install"
import { cn } from "../ui/cn"
import { Tell } from "./Tell"

export function End({ method, onMethod }: { method: string; onMethod: (id: string) => void }) {
  return (
    <footer id="install" className="overflow-clip pt-[clamp(32px,4vw,64px)] pb-14">
      <Pulse className="block h-[clamp(150px,17vw,250px)] w-full" />
      <div className={cn("page mt-14 grid grid-cols-[minmax(0,1fr)] gap-x-20 gap-y-20", mailing && "lg:grid-cols-2")}>
        <div className={cn(!mailing && "max-w-[720px]")}>
          <h2 className="flex min-h-11 items-center text-xl leading-7 font-bold">start cutting.</h2>
          <Install value={method} onValue={onMethod} className="mt-3 w-full" />
          <p className="mt-5">
            <a className="go" href={repo}>
              star it on github ↗
            </a>
          </p>
        </div>
        {mailing && <Tell />}
      </div>
      <p className="page mt-[clamp(72px,8vw,112px)] text-pretty text-soft">
        deadvein is free, under the <span className="whitespace-nowrap">GPL-3.0</span>.
      </p>
    </footer>
  )
}
