import { h } from "preact"
import {
  clampGap,
  formatDate,
  isArticlePage,
  relatedPages,
  relLink,
  titleOf,
} from "../../../glxy96-notes-shared/index.js"

function RelatedCard({ entry, fromSlug, locale }) {
  const page = entry.page
  const title = titleOf(page)
  const modified = page.dates?.modified instanceof Date ? page.dates.modified : null
  return h(
    "li",
    { class: "glxy96-related-card" },
    h(
      "a",
      { class: "glxy96-related-link", href: relLink(fromSlug, page.slug), "aria-label": title },
      h("img", {
        class: "glxy96-related-img",
        src: entry.thumb.url,
        alt: "",
        width: 480,
        height: 480,
        loading: "lazy",
        decoding: "async",
      }),
      h(
        "div",
        { class: "glxy96-related-overlay" },
        h("span", { class: "glxy96-related-title" }, title),
        modified &&
          h(
            "time",
            { class: "glxy96-related-date", datetime: modified.toISOString() },
            formatDate(modified, locale),
          ),
      ),
    ),
  )
}

// Seeded with the page slug so the three picks stay the same across builds.
export const RelatedNotes = (userOpts) => {
  const options = userOpts ?? {}
  const gap = clampGap(options.gap ?? 12)
  const count = Math.min(12, Math.max(0, Math.round(Number(options.relatedCount) || 3)))

  const RelatedNotesCmp = ({ allFiles, fileData, cfg, ctx, displayClass }) => {
    if (!isArticlePage(fileData)) return null
    if (count === 0) return null

    const contentDir = ctx?.argv?.directory
    const picks = relatedPages(allFiles ?? [], contentDir, fileData.slug, count)
    if (picks.length === 0) return null

    const locale = cfg?.locale ?? "ja-JP"
    return h(
      "div",
      {
        class: ["glxy96-related", displayClass].filter(Boolean).join(" "),
        style: `--glxy96-related-gap:${gap}px`,
        "data-glxy96-count": String(picks.length),
      },
      h("h3", { class: "glxy96-related-label" }, "ほかの記事"),
      h(
        "ul",
        { class: "glxy96-related-grid" },
        picks.map((entry) =>
          h(RelatedCard, { key: entry.page.slug, entry, fromSlug: fileData.slug, locale }),
        ),
      ),
    )
  }

  RelatedNotesCmp.css = `
.glxy96-related {
  margin: 3rem 0 0.5rem;
}
.glxy96-related-label {
  margin: 0 0 0.75rem;
  color: var(--gray);
  font-size: 0.72rem;
  font-weight: 500;
  letter-spacing: 0.12em;
  text-transform: uppercase;
}
.glxy96-related-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: var(--glxy96-related-gap, 12px);
  max-width: 420px;
  margin: 0;
  padding: 0;
  list-style: none;
}
.glxy96-related-card {
  aspect-ratio: 1 / 1;
  margin: 0;
  padding: 0;
  list-style: none;
}
.glxy96-related-link {
  position: relative;
  display: block;
  width: 100%;
  height: 100%;
  overflow: hidden;
  background: var(--lightgray);
  text-decoration: none;
}
.glxy96-related-link .glxy96-related-img,
.glxy96-related-img {
  display: block;
  width: 100%;
  height: 100%;
  margin: 0 !important;
  padding: 0;
  border: 0;
  border-radius: 0;
  object-fit: cover;
}
.glxy96-related-overlay {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  justify-content: flex-end;
  gap: 2px;
  padding: 9px 11px;
  background: linear-gradient(180deg, rgba(0, 0, 0, 0.06) 0%, rgba(0, 0, 0, 0.32) 50%, rgba(0, 0, 0, 0.58) 100%);
  opacity: 0;
  pointer-events: none;
  transition: opacity 0.2s ease;
}
.glxy96-related-link:hover .glxy96-related-overlay,
.glxy96-related-link:focus-visible .glxy96-related-overlay {
  opacity: 1;
}
/* Touch screens have no hover, so the title would never appear there. */
@media (hover: none) {
  .glxy96-related-overlay {
    opacity: 1;
  }
}
.glxy96-related-title {
  color: #fff;
  font-size: 0.72rem;
  font-weight: 500;
  line-height: 1.3;
}
.glxy96-related-date {
  color: rgba(255, 255, 255, 0.72);
  font-size: 0.62rem;
  letter-spacing: 0.04em;
}
@media (max-width: 800px) {
  .glxy96-related {
    margin-top: 2.2rem;
  }
  .glxy96-related-grid {
    max-width: none;
  }
  .glxy96-related-overlay {
    display: none;
  }
}
`

  return RelatedNotesCmp
}

export function init() {
  return {}
}
