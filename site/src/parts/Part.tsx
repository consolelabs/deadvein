import type { ReactNode } from "react"

export function Part({ id, title, text, children }: { id: string; title: string; text: ReactNode; children: ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="page band part">
      <div className="max-lg:max-w-[56ch]">
        <h2 id={`${id}-title`} className="text-head font-medium">
          {title}
        </h2>
        <div className="hush mt-3 flex flex-col gap-4">{text}</div>
      </div>
      <div className="min-w-0">{children}</div>
    </section>
  )
}
