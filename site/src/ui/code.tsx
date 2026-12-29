import type { ReactNode } from "react"
import { cn } from "./cn"

export const K = ({ children }: { children: ReactNode }) => <span className="text-hot">{children}</span>
export const D = ({ children }: { children: ReactNode }) => <span className="text-faint">{children}</span>
export const S = ({ children }: { children: ReactNode }) => <span className="text-string">{children}</span>
export const T = ({ children }: { children: ReactNode }) => <span className="text-soft">{children}</span>

export function Code({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <pre className={cn("overflow-x-auto font-term text-code", className)} tabIndex={0}>
      <code>{children}</code>
    </pre>
  )
}
