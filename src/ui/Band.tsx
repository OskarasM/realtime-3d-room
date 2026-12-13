import type { ReactNode } from 'react'

/**
 * One section, standing on the time axis.
 *
 * The axis is this site's structural device, in the same way the instrument
 * grid is three-dispose-guard's and the transcript rail is scene-narrator's.
 * Three sites share a token schema, a hairline rule and a 12px gutter, which
 * would make them identical if hue were the only thing separating them, so each
 * one's primary layout axis and repeating unit differ instead. Here the axis
 * runs horizontally, the repeating unit is a tick, and each section is marked
 * with the figure it is about: 5 per 30 s, 120 ms late, 0 rows.
 */
export function Band({
  id,
  mark,
  title,
  lede,
  children,
}: {
  id: string
  mark: string
  title: string
  lede?: ReactNode
  children: ReactNode
}) {
  const titleId = `${id}-title`

  return (
    <section className="band" id={id} aria-labelledby={titleId}>
      <div className="band-shell">
        <div className="axis">
          <span className="section-number">{mark}</span>
          <span className="axis-rule" aria-hidden="true" />
        </div>

        <div className="section-heading">
          <h2 id={titleId}>{title}</h2>
          {lede ? <p>{lede}</p> : null}
        </div>

        {children}
      </div>
    </section>
  )
}
