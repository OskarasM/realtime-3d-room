import type { ReactNode } from 'react'

/** Deep detail, one press away. The line above it has to stand without it. */
export function More({ label, children }: { label: string; children: ReactNode }) {
  return (
    <details className="more">
      <summary>{label}</summary>
      <div className="more-body">{children}</div>
    </details>
  )
}
