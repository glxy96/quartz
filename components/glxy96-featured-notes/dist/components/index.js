import { h } from "preact"
import {
  DEFAULT_GAP,
  DEFAULT_FEATURED_LIMIT,
  clampGap,
  clampLimit,
  featuredPages,
  formatDate,
  relLink,
  titleOf,
} from "../../../glxy96-notes-shared/index.js"

function Card({ entry, fromSlug, locale }) {
  const page = entry.page
  const title = titleOf(page)
  const modified = page.dates?.modified instanceof Date ? page.dates.modified : null
  const href = relLink(fromSlug, page.slug)

  return h(
    "li",
    { class: "glxy96-card" },
    h(
      "a",
      { class: "glxy96-card-link", href, "aria-label": title },
      h("img", {
        class: "glxy96-card-img",
        src: entry.thumb.url,
        alt: "",
        width: 480,
        height: 480,
        loading: "lazy",
        decoding: "async",
      }),
      h(
        "div",
        { class: "glxy96-card-overlay" },
        h("span", { class: "glxy96-card-title" }, title),
        modified &&
          h(
            "time",
            { class: "glxy96-card-date", datetime: modified.toISOString() },
            formatDate(modified, locale),
          ),
      ),
    ),
  )
}

// Cards come only from the shared selection, so an entry always has an image.
export const FeaturedNotes = (userOpts) => {
  const options = userOpts ?? {}
  const gap = clampGap(options.gap ?? DEFAULT_GAP)
  const limit = clampLimit(options.maxItems ?? DEFAULT_FEATURED_LIMIT)

  const FeaturedNotesCmp = ({ allFiles, fileData, cfg, ctx, displayClass }) => {
    if (!fileData || fileData.slug !== "index") return null

    const contentDir = ctx?.argv?.directory
    const entries = featuredPages(allFiles ?? [], contentDir, limit)
    if (entries.length === 0) return null

    const locale = cfg?.locale ?? "ja-JP"
    return h(
      "div",
      {
        class: ["glxy96-featured", displayClass].filter(Boolean).join(" "),
        style: `--glxy96-gap:${gap}px`,
        "data-glxy96-limit": String(limit),
      },
      h(
        "ul",
        { class: "glxy96-grid" },
        entries.map((entry) =>
          h(Card, { key: entry.page.slug, entry, fromSlug: fileData.slug, locale }),
        ),
      ),
    )
  }

  FeaturedNotesCmp.css = `
.glxy96-featured {
  margin: 0 0 1.25rem;
}
.glxy96-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: var(--glxy96-gap, ${DEFAULT_GAP}px);
  margin: 0;
  padding: 0;
  list-style: none;
}
.glxy96-card {
  aspect-ratio: 1 / 1;
  margin: 0;
  padding: 0;
  list-style: none;
}
.glxy96-card-link {
  position: relative;
  display: block;
  width: 100%;
  height: 100%;
  overflow: hidden;
  background: var(--lightgray);
  text-decoration: none;
}
/* Base Quartz's \`img { margin: 1rem 0 }\` caused light bands above/below the
   square crop, so it is reset here. */
.glxy96-card-link .glxy96-card-img,
.glxy96-card-img {
  display: block;
  width: 100%;
  height: 100%;
  margin: 0 !important;
  padding: 0;
  border: 0;
  border-radius: 0;
  object-fit: cover;
  transition: transform 0.35s ease;
}
.glxy96-card-overlay {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  justify-content: flex-end;
  align-items: flex-start;
  gap: 3px;
  padding: 14px 16px;
  background: linear-gradient(180deg, rgba(0, 0, 0, 0.08) 0%, rgba(0, 0, 0, 0.3) 48%, rgba(0, 0, 0, 0.58) 100%);
  opacity: 0;
  pointer-events: none;
  transition: opacity 0.2s ease;
}
.glxy96-card-link:hover .glxy96-card-overlay,
.glxy96-card-link:focus-visible .glxy96-card-overlay {
  opacity: 1;
}
/* Touch screens have no hover, so the title would never appear there. */
@media (hover: none) {
  .glxy96-card-overlay {
    opacity: 1;
  }
}
.glxy96-card-title {
  color: #fff;
  font-size: 0.9rem;
  font-weight: 500;
  line-height: 1.35;
  letter-spacing: 0.01em;
}
.glxy96-card-date {
  color: rgba(255, 255, 255, 0.74);
  font-size: 0.7rem;
  letter-spacing: 0.04em;
}
@media (max-width: 800px) {
  .glxy96-featured {
    margin-bottom: 1rem;
  }
  .glxy96-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .glxy96-card-overlay {
    display: none;
  }
}
`

  return FeaturedNotesCmp
}

export function init() {
  return {}
}
