import { h } from "preact"
import { relLink } from "../../../glxy96-notes-shared/index.js"

// "About" link above Recent Notes (index only). The explorer entry comes from
// the sortFn in quartz.config.yaml, not from here.
export const AboutRow = () => {
  const AboutRowCmp = ({ fileData, displayClass }) => {
    if (!fileData || fileData.slug !== "index") return null
    return h(
      "p",
      { class: ["glxy96-about-row", displayClass].filter(Boolean).join(" ") },
      h("a", { href: relLink(fileData.slug, "about") }, "About"),
    )
  }

  AboutRowCmp.css = `
.glxy96-about-row {
  margin: 0.8rem 0 1.2rem;
  color: var(--secondary);
  font-family: var(--headerFont);
  font-size: 1.12rem;
  font-weight: 400;
  line-height: 1.5;
  text-align: left;
}
.glxy96-about-row a {
  color: var(--secondary);
  font-family: var(--headerFont);
  font-size: 1.12rem;
  font-weight: 600;
  line-height: 1.4rem;
  padding: 0 0.1rem;
  border-radius: 5px;
  text-decoration: none;
  background: none;
}
.glxy96-about-row a:hover,
.glxy96-about-row a:focus-visible {
  color: var(--tertiary);
}
`

  return AboutRowCmp
}

export function init() {
  return {}
}
