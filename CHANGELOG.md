# Changelog

All notable changes are documented here. This is an application rather than a
package, so there is nothing published to version. Dates are when the change
reached `main`.

## 2026-12-13

### Added

- A recorded visitor, driven by `src/data/packet-trace.json`, when nobody else is
  in the room or the live service cannot be reached. It is labelled as a
  recording, never counted as a person, and stays still under a reduced motion
  preference until it is started.
- Three steps under the room: move, see someone else move, turn smoothing off and
  on. Phones get touch instructions, and a share button in place of the second
  window.
- Names over people's heads.
- A block saying who built this, and one sentence in the footer about each of the
  two sibling projects.
- A Menu button for the section links on tablets and phones.
- `npm run share-image`, which draws the share image from the room itself, against
  the stand-in below.
- `tests/room.spec.ts`, which puts several windows in one room against a stand-in
  for Supabase.

### Fixed

- A second window in the same browser replaced the first person instead of adding
  another, because both used the saved session's user id. Each window now has its
  own id, with no extra account and no extra guestbook row.
- Somebody who reconnected stayed frozen on other people's screens, because their
  avatar kept reading a position buffer that had been thrown away.
- The room took arrow keys meant for the page and its sliders, and browser
  shortcuts such as Ctrl+D.
- On a phone, a swipe over the room could not scroll the page, and on a desktop
  the scroll wheel zoomed the camera instead.
- Walking and looking around shared the left mouse button, so a click that moved a
  little turned the view instead. Left click now walks and the right button looks
  around. A finger still taps to walk and swipes to look.
- The sides of the room were cut off on narrow screens.
- Links in the text were drawn with a permanent focus outline.
- The browser tests read `.env`, so a contributor who had filled it in ran them
  against their own project.

### Changed

- Headline, labels and section copy rewritten in everyday words, with the
  technical term second. Detail is folded, and the page is shorter.
- The whole first screen fits a small laptop. The title and its sentence share one
  left edge, the room stands clear of the line under it, and the three steps are the
  same width with their controls in line.
- The header, footer, author block, buttons and code blocks are the same as on the
  sibling sites.
- Nothing on the page is set smaller than 13px.
- Losing the connection no longer covers the room. You can keep walking.
- The 3D renderer loads after the page has painted instead of before it. See
  `RECORDING.md`.

### Removed

- The extra delay slider. It moved both panes together, so it showed nothing
  about smoothing.

## 2026-08-24

### Fixed

- The instrument panels came off the page's left margin on any machine that
  will not give up a WebGL context. The stylesheet sized the canvas wrapper by
  matching `div:first-child`, which is only the canvas wrapper while a canvas
  exists; with none, the panels became the first child and inherited a
  full-bleed width. The wrapper is named now, and the no-WebGL path has its own
  test in every browser rather than being covered only where CI happens to lack
  a context.

## 2026-08-23, later

### Added

- A WebGL capability check in `src/scene/webgl.ts`. A browser that exposes the
  API and then refuses a context, which is what a machine with hardware
  acceleration switched off does, previously produced an uncaught Three.js error
  and a black rectangle. It now gets a sentence saying what happened and that
  the rest of the page does not need WebGL.

### Fixed

- The font assertion compared against `FontFace.family` directly. Firefox
  reports that family with the quotes from the `@font-face` descriptor still
  attached where Chromium and WebKit strip them, so a passing site failed in one
  browser for no reason to do with fonts.
- The skip link assertion required the first Tab to land on it. WebKit leaves
  links out of the tab order until the reader turns on a preference that is off
  by default, so the link is now proved reachable and functional everywhere and
  first in the tab order where links participate in it.

### Changed

- Continuous integration no longer sets placeholder Supabase credentials. They
  made the client attempt a request to a host that does not resolve, which
  WebKit reported as a page error, and they contradicted the browser suite's own
  premise: every assertion in it is written to hold with no project reachable.

## 2026-08-23

### Added

- A full site under the room: seven sections marked on a horizontal time axis,
  scrolling past a canvas that keeps the room at `/`.
- Two committed recordings, `src/data/rate-probe.json` and
  `src/data/packet-trace.json`, produced by `spike/record-trace.ts` against a
  real project, so every measured claim on the page works with no Supabase
  connection at all.
- `src/net/replay.ts`, which feeds the recording into the application's own
  `SnapshotBuffer` with adjustable extra delay and deterministic packet loss.
- Side-by-side comparison of `sample()` against `sampleRaw()` from one buffer,
  which is the argument this project exists to make.
- Both guestbook attacks promoted onto the page: the insert that is refused with
  an error, and the update that succeeds, changes nothing, and says nothing.
- Live per-sender inter-arrival measurement in the HUD, and a count of inbound
  packets refused by validation.
- Four self-hosted subset typefaces at 103.6 kB with metric-matched fallbacks,
  the shared token schema, and the portable chrome layer shared with the two
  sibling repositories.
- Social preview metadata, a canonical link, a favicon and an Open Graph image.
- Fifteen Playwright tests including axe at WCAG 2 A and AA, font loading, 44px
  targets and horizontal overflow at four widths.
- `scripts/check-prose.mjs` and `scripts/check-font-budget.mjs`, both wired into
  `npm run check`.
- Security headers and a Content Security Policy in `vercel.json`, with
  `connect-src` scoped to Supabase over https and wss.
- Contributing, security, code of conduct, issue and pull request templates.

### Fixed

- The viewport meta carried `maximum-scale=1.0, user-scalable=no`, which blocked
  pinch zoom and failed WCAG 1.4.4.
- Inbound broadcast payloads went into the snapshot buffer unchecked. Any client
  on the channel could put `NaN` into a Three.js transform, and `NaN` survives
  every interpolation after it, so the avatar never returned. `parseMove` now
  validates shape and finiteness and clamps to the same wall constant the local
  player uses.
- Three scrollable regions could not be reached by keyboard, and one control was
  40px tall. Both were found by the new browser tests rather than by review.
- Signing the guestbook twice returned a 409 and logged an error for behaviour
  that was working exactly as intended.
- The local movement clamp and the room boundary were two separate constants.

### Removed

- Tailwind. The design here wants zero border radius, one hairline for every
  division and fixed row heights, and expressing that in utility classes was
  longer than the stylesheet that replaced it.
