import { visit } from "unist-util-visit"

const MARKER = "/cdn-cgi/image/"
const IMAGE_EXT = /\.(?:jpe?g|png|webp)$/i

// Images already served from our own asset pipeline are left alone: thumbnails
// are 480px webp files made by the thumbnails plugin, so re-encoding them
// through the CDN would only lose quality.
const SKIP_PREFIXES = ["/assets/thumbnails/"]

export function cdnUrl(pathname, width) {
  return `${MARKER}width=${width},fit=scale-down,format=auto${pathname}`
}

// /cdn-cgi/image/width=1600,fit=scale-down,format=auto/assets/a.jpg -> /assets/a.jpg
// Returns null for URLs that were not produced by cdnUrl.
export function originalFromCdn(pathname) {
  const url = new URL(pathname, "https://placeholder.invalid")
  if (!url.pathname.startsWith(MARKER)) return null
  const rest = url.pathname.slice(MARKER.length)
  const slash = rest.indexOf("/")
  if (slash <= 0 || slash === rest.length - 1) return null
  return rest.slice(slash)
}

export default function CdnImages(options = {}) {
  const widths = Array.isArray(options.widths) && options.widths.length
    ? options.widths
    : [800, 1600]
  const sizes = typeof options.sizes === "string" ? options.sizes : "(max-width: 800px) 100vw, 800px"

  return {
    name: "CdnImages",
    htmlPlugins() {
      return [
        () => (tree, file) => {
          const slug = typeof file?.data?.slug === "string" ? file.data.slug : "index"
          const dir = slug.includes("/") ? slug.slice(0, slug.lastIndexOf("/")) : ""
          const base = `https://placeholder.invalid/${dir ? `${dir}/` : ""}`

          visit(tree, "element", (node) => {
            if (node.tagName !== "img") return
            const src = node.properties?.src
            if (typeof src !== "string" || src === "") return
            if (/^(?:[a-z]+:)?\/\//i.test(src) || src.startsWith("data:")) return

            const pathname = new URL(src, base).pathname
            if (!IMAGE_EXT.test(pathname)) return
            if (pathname.startsWith(MARKER)) return
            if (SKIP_PREFIXES.some((prefix) => pathname.startsWith(prefix))) return

            node.properties.src = cdnUrl(pathname, widths[widths.length - 1])
            node.properties.srcset = widths
              .map((width) => `${cdnUrl(pathname, width)} ${width}w`)
              .join(", ")
            node.properties.sizes = sizes
          })
        },
      ]
    },
  }
}
