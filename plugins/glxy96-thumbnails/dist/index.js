import path from "path"
import fs from "fs/promises"
import sharp from "sharp"
import {
  DEFAULT_THUMB_SIZE,
  isArticlePage,
  resolvePageThumb,
  thumbInfo,
} from "../../../components/glxy96-notes-shared/index.js"

const NAME = "Glxy96Thumbnails"

function optionsOf(opts) {
  const size = Number(opts?.size)
  const quality = Number(opts?.quality)
  return {
    size: Number.isFinite(size)
      ? Math.min(1024, Math.max(160, Math.round(size)))
      : DEFAULT_THUMB_SIZE,
    quality: Number.isFinite(quality) ? Math.min(95, Math.max(40, Math.round(quality))) : 76,
  }
}

// Writes 480px WebP derivatives to assets/thumbnails/ (never over the sources).
// The filename hash covers path+size+mtime, so a replaced image gets a new URL.
export default function Glxy96Thumbnails(userOpts) {
  const { size, quality } = optionsOf(userOpts)

  async function emitThumb(ctx, page, seen) {
    const info = resolvePageThumb(page, ctx.allFiles, ctx.argv.directory)
    if (!info) return null
    if (seen.has(info.rel)) return null
    seen.add(info.rel)

    const dest = path.join(ctx.argv.output, info.rel)
    await fs.mkdir(path.dirname(dest), { recursive: true })
    try {
      await sharp(info.abs, { limitInputPixels: 100_000_000, animated: false })
        .rotate()
        .resize(size, size, { fit: "cover", position: "centre", withoutEnlargement: true })
        .webp({ quality, effort: 4 })
        .toFile(dest)
      const stat = await fs.stat(dest)
      if (stat.size === 0) throw new Error("empty output")
      return dest
    } catch (error) {
      // Keep the build alive: encoder failure just means no card.
      console.warn(
        `[${NAME}] skipped ${info.source}: ${error instanceof Error ? error.message : String(error)}`,
      )
      try {
        await fs.unlink(dest)
      } catch {}
      return null
    }
  }

  return {
    name: NAME,
    async *emit(ctx, content) {
      const seen = new Set()
      const pages = content
        .map(([, vfile]) => vfile.data)
        .filter((page) => page && isArticlePage(page))

      pages.sort((a, b) => String(a.slug).localeCompare(String(b.slug)))
      for (const page of pages) {
        const dest = await emitThumb(ctx, page, seen)
        if (dest) yield dest
      }
    },
    async *partialEmit(ctx, content, _resources, changeEvents) {
      const seen = new Set()
      const touched = new Set()
      for (const event of changeEvents ?? []) {
        if (event.type === "delete") continue
        touched.add(String(event.path).replace(/\\/g, "/").toLowerCase())
      }
      if (touched.size === 0) return
      const pages = content
        .map(([, vfile]) => vfile.data)
        .filter((page) => page && isArticlePage(page))
        .sort((a, b) => String(a.slug).localeCompare(String(b.slug)))
      for (const page of pages) {
        const info = resolvePageThumb(page, ctx.allFiles, ctx.argv.directory)
        if (!info) continue
        if (!touched.has(info.source.toLowerCase())) continue
        try {
          await fs.unlink(path.join(ctx.argv.output, info.rel))
        } catch {}
        const dest = await emitThumb(ctx, page, seen)
        if (dest) yield dest
      }
    },
  }
}

export { Glxy96Thumbnails, NAME, thumbInfo }
