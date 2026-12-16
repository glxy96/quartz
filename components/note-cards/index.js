// Shared by the on-page cards and the thumbnail emitter, so the URL rendered
// into HTML is the same file the emitter writes.
// Node-only (build/render time): no browser APIs, no external packages.

import fs from "fs"
import path from "path"
import { createHash } from "crypto"

export const DEFAULT_FEATURED_LIMIT = 12
export const DEFAULT_GAP = 14
export const DEFAULT_THUMB_SIZE = 480
export const THUMB_DIR = "assets/thumbnails"

const IMAGE_EXTS = new Set([
  ".jpg",
  ".jpeg",
  ".png",
  ".webp",
  ".gif",
  ".avif",
  ".svg",
  ".bmp",
  ".tif",
  ".tiff",
])

export function isImagePath(value) {
  if (typeof value !== "string") return false
  return IMAGE_EXTS.has(path.posix.extname(stripQuery(value)).toLowerCase())
}

function stripQuery(value) {
  return value.split("#")[0].split("?")[0]
}

function safeDecode(value) {
  try {
    return decodeURIComponent(value)
  } catch {
    return value
  }
}

export function normalizeSource(value) {
  if (typeof value !== "string") return ""
  let s = value.trim()
  if (!s) return ""
  // Markdown angle-bracket destination: <assets/foo bar.png>
  if (s.startsWith("<") && s.endsWith(">")) s = s.slice(1, -1)
  s = s.replace(/\\([ ()])/g, "$1")
  s = safeDecode(s)
  s = stripQuery(s).replace(/\\/g, "/").trim()
  return s
}

export function isExternalSource(value) {
  const s = normalizeSource(value)
  return /^(?:[a-z]+:)?\/\//i.test(s) || s.startsWith("data:") || s.startsWith("mailto:")
}

// Drop the YAML frontmatter block if present.
export function stripFrontmatter(text) {
  const raw = String(text ?? "")
  if (raw.startsWith("---")) {
    const match = raw.match(/^---\r?\n[\s\S]*?\r?\n---[ \t]*(?:\r?\n|$)/)
    if (match) return raw.slice(match[0].length)
  }
  return raw
}

// Code blocks are not rendered as images: a `![[photo.jpeg]]` written inside a
// fence or an inline code span is an example, not a picture. Drop them before
// looking for the first image.
export function stripCodeRegions(text) {
  // page.text reaches this function already rendered, so code lives in
  // <pre>/<code> elements instead of fences.
  const html = String(text ?? "")
    .replace(/<pre\b[\s\S]*?<\/pre>/gi, "")
    .replace(/<code\b[\s\S]*?<\/code>/gi, "")
  const out = []
  let fenced = false
  for (const line of html.split("\n")) {
    const trimmed = line.trimStart()
    if (trimmed.startsWith("```") || trimmed.startsWith("~~~")) {
      fenced = !fenced
      continue
    }
    if (fenced) continue
    out.push(line.replace(/`[^`]*`/g, ""))
  }
  return out.join("\n")
}

// First image reference in the body; non-image embeds are skipped.
export function firstImageSource(text) {
  const body = stripCodeRegions(stripFrontmatter(text))
  const found = []

  // ![alt](destination "optional title")
  const mdImage = /!\[[^\]]*\]\(\s*(<[^>]*>|[^\s)]+)(?:\s+["'][^"']*["'])?\s*\)/g
  let m
  while ((m = mdImage.exec(body))) {
    found.push({ index: m.index, value: m[1] })
  }

  // ![[target|alias]] / ![[target#heading]]
  const wikiEmbed = /!\[\[([^\]\n]+)\]\]/g
  while ((m = wikiEmbed.exec(body))) {
    const target = m[1].split("|")[0].trim()
    if (isImagePath(normalizeSource(target))) {
      found.push({ index: m.index, value: target })
    }
  }

  // <img src="...">
  const htmlImage = /<img\b[^>]*\bsrc\s*=\s*["']([^"']+)["'][^>]*>/gi
  while ((m = htmlImage.exec(body))) {
    found.push({ index: m.index, value: m[1] })
  }

  found.sort((a, b) => a.index - b.index)
  for (const entry of found) {
    const value = normalizeSource(entry.value)
    if (value && !isExternalSource(value) && isImagePath(value)) return value
  }
  return null
}

function pageRelativePath(page, contentDir) {
  if (!page || typeof page !== "object") return ""
  if (typeof page.relativePath === "string" && page.relativePath) {
    return page.relativePath.replace(/\\/g, "/").replace(/^\/+/, "")
  }
  const fp = typeof page.filePath === "string" ? page.filePath : ""
  if (fp && contentDir && path.isAbsolute(fp)) {
    const rel = path.relative(contentDir, fp).replace(/\\/g, "/")
    if (!rel.startsWith("..")) return rel
  }
  if (typeof page.slug === "string" && page.slug) {
    // Best effort only; markdown stems are the common case.
    return `${page.slug.replace(/\/index$/, "")}.md`
  }
  return ""
}

// lower-case path → on-disk spelling, for the whole build
function buildAssetIndex(allFiles, contentDir) {
  const byLowercasePath = new Map()
  const byBasename = new Map()
  const add = (value) => {
    if (!value) return
    const rel = String(value).replace(/\\/g, "/").replace(/^\/+/, "")
    if (!rel || rel.endsWith(".md")) return
    const lower = rel.toLowerCase()
    if (!byLowercasePath.has(lower)) byLowercasePath.set(lower, rel)
    if (isImagePath(rel)) {
      const base = path.posix.basename(rel).toLowerCase()
      if (!byBasename.has(base)) byBasename.set(base, [])
      const list = byBasename.get(base)
      if (!list.includes(rel)) list.push(rel)
    }
  }

  for (const file of allFiles ?? []) {
    if (typeof file === "string") {
      add(file)
    } else if (file && typeof file === "object") {
      const rel = file.relativePath || pageRelativePath(file, contentDir)
      add(rel)
    }
  }
  return { byLowercasePath, byBasename }
}

// Returns the on-disk spelling of `rel`. macOS resolves a wrong-case path, Linux
// (the raspi build) does not, so a misspelled case would drop the card there.
function matchOnDisk(contentDir, rel) {
  if (!contentDir) return null
  const abs = path.join(contentDir, rel)
  const dir = path.dirname(abs)
  const wanted = path.basename(abs)
  let names
  try {
    names = fs.readdirSync(dir)
  } catch {
    return null
  }
  // Compare against the directory listing: statSync would accept a wrong-case
  // path on macOS and hand back a name Linux cannot resolve.
  const hit = names.includes(wanted)
    ? wanted
    : names.find((name) => name.toLowerCase() === wanted.toLowerCase())
  if (!hit) return null
  return path.relative(contentDir, path.join(dir, hit)).split(path.sep).join("/") || null
}

// Accepts /assets/x, assets/x, ../assets/x and Obsidian's bare filename.
export function resolveSource(raw, page, allFiles, contentDir) {
  const source = normalizeSource(raw)
  if (!source || isExternalSource(source) || !isImagePath(source)) return null

  const noteRel = pageRelativePath(page, contentDir)
  const noteDir = noteRel ? path.posix.dirname(noteRel) : "."
  const cleaned = source.replace(/^\/+/, "")

  const candidates = []
  if (cleaned.startsWith("assets/")) candidates.push(cleaned)
  if (noteDir && noteDir !== ".") candidates.push(path.posix.normalize(`${noteDir}/${cleaned}`))
  candidates.push(cleaned)
  if (noteDir && noteDir !== ".")
    candidates.push(path.posix.normalize(`${noteDir}/assets/${path.posix.basename(cleaned)}`))
  candidates.push(path.posix.normalize(`assets/${path.posix.basename(cleaned)}`))

  const { byLowercasePath, byBasename } = buildAssetIndex(allFiles, contentDir)

  for (const candidate of candidates) {
    if (candidate.startsWith("..")) continue
    const lower = candidate.toLowerCase()
    if (byLowercasePath.has(lower)) return byLowercasePath.get(lower)
    const onDisk = matchOnDisk(contentDir, candidate)
    if (onDisk) return onDisk
  }

  const base = path.posix.basename(cleaned).toLowerCase()
  const matches = byBasename.get(base)
  if (matches && matches.length === 1) return matches[0]

  return null
}

// Magic-byte check: a text file named *.png, an empty file or a truncated image
// is "no thumbnail" rather than a broken card.
export function isLikelyImage(absPath, ext) {
  try {
    const stat = fs.statSync(absPath)
    if (!stat.isFile() || stat.size < 32) return false
    const fd = fs.openSync(absPath, "r")
    const buf = Buffer.alloc(64)
    let n = 0
    try {
      n = fs.readSync(fd, buf, 0, buf.length, 0)
    } finally {
      fs.closeSync(fd)
    }
    if (n < 4) return false
    const b = buf.subarray(0, n)
    const e = (ext || path.extname(absPath)).toLowerCase()

    if (e === ".jpg" || e === ".jpeg") return b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff
    if (e === ".png") {
      return b.slice(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
    }
    if (e === ".gif") return b.slice(0, 3).toString("ascii") === "GIF"
    if (e === ".webp") {
      return (
        b.slice(0, 4).toString("ascii") === "RIFF" && b.slice(8, 12).toString("ascii") === "WEBP"
      )
    }
    if (e === ".avif") {
      return (
        b.slice(4, 8).toString("ascii") === "ftyp" &&
        /avi[fs]/.test(b.slice(8, 24).toString("ascii"))
      )
    }
    if (e === ".bmp") return b.slice(0, 2).toString("ascii") === "BM"
    if (e === ".tif" || e === ".tiff") {
      const le = b[0] === 0x49 && b[1] === 0x49 && b[2] === 0x2a && b[3] === 0x00
      const be = b[0] === 0x4d && b[1] === 0x4d && b[2] === 0x00 && b[3] === 0x2a
      return le || be
    }
    if (e === ".svg") {
      const head = b.toString("utf8").toLowerCase()
      return head.includes("<svg") || (head.includes("<?xml") && stat.size > 64)
    }
    return false
  } catch {
    return false
  }
}

const thumbCache = new Map()

// Deterministic thumbnail path. The hash covers path+size+mtime, so replacing
// an image changes the URL and identical references share one file.
export function thumbInfo(contentDir, sourceRel) {
  if (!contentDir || !sourceRel || !isImagePath(sourceRel)) return null
  const abs = path.join(contentDir, sourceRel)
  const ext = path.extname(sourceRel).toLowerCase()

  let stat
  try {
    stat = fs.statSync(abs)
    if (!stat.isFile()) return null
  } catch {
    return null
  }

  // size/mtime are in the key so watch-mode rebuilds notice replaced images.
  const cacheKey = `${contentDir}\u0000${sourceRel}\u0000${stat.size}\u0000${Math.floor(stat.mtimeMs)}`
  if (thumbCache.has(cacheKey)) return thumbCache.get(cacheKey)

  if (!isLikelyImage(abs, ext)) {
    thumbCache.set(cacheKey, null)
    return null
  }

  const hash = createHash("sha1")
    .update(
      `${sourceRel.replace(/\\/g, "/").toLowerCase()}|${stat.size}|${Math.floor(stat.mtimeMs)}`,
    )
    .digest("hex")
    .slice(0, 8)

  const stem =
    path.posix
      .basename(sourceRel, ext)
      .normalize("NFKD")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 48) || "image"

  const rel = `${THUMB_DIR}/${stem}-${hash}.webp`
  const info = { source: sourceRel, rel, url: `/${rel}`, abs, hash }
  thumbCache.set(cacheKey, info)
  return info
}

// thumbnail → cover → first body image; unusable references fall through.
export function resolvePageThumb(page, allFiles, contentDir) {
  if (!page || typeof page !== "object") return null
  const fm = page.frontmatter ?? {}
  const declared = [fm.thumbnail, fm.cover].filter((v) => typeof v === "string" && v.trim() !== "")

  for (const raw of declared) {
    const src = resolveSource(raw, page, allFiles, contentDir)
    if (!src) continue
    const info = thumbInfo(contentDir, src)
    if (info) return info
  }

  // プラグインが「画像なし」と判断したページは "" が入る。page.text は
  // コードブロックの中身が残った本文なので、そこからの再判定はしない。
  const recorded = page.glxy96FirstImage
  const bodySource =
    typeof recorded === "string" ? recorded || null : firstImageSource(page.text)
  if (bodySource) {
    const src = resolveSource(bodySource, page, allFiles, contentDir)
    if (src) {
      const info = thumbInfo(contentDir, src)
      if (info) return info
    }
  }
  return null
}

export function isArticlePage(page) {
  if (!page || typeof page !== "object") return false
  const slug = String(page.slug ?? "")
  if (!slug || slug === "index" || slug === "about" || slug === "404") return false
  if (slug.endsWith("/index")) return false
  if (slug.startsWith("tags/")) return false
  const fm = page.frontmatter ?? {}
  if (fm.unlisted === true) return false
  if (fm.publish === false) return false
  return true
}

export function modifiedTime(page) {
  const modified = page?.dates?.modified
  if (modified instanceof Date) return modified.getTime()
  if (typeof modified === "number") return modified
  const fmModified = page?.frontmatter?.modified
  if (typeof fmModified === "string") {
    const t = Date.parse(fmModified)
    if (!Number.isNaN(t)) return t
  }
  return 0
}

export function byModifiedDesc(a, b) {
  return modifiedTime(b) - modifiedTime(a) || String(a.slug).localeCompare(String(b.slug))
}

export function titleOf(page) {
  const title = page?.frontmatter?.title
  if (typeof title === "string" && title.trim()) return title
  return (
    String(page?.slug ?? "Untitled")
      .split("/")
      .pop() || "Untitled"
  )
}

export function formatDate(date, locale) {
  return date.toLocaleDateString(locale || "ja-JP", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  })
}

export function relLink(fromSlug, toSlug) {
  const depth =
    String(fromSlug || "")
      .split("/")
      .filter(Boolean).length - 1
  return `${depth > 0 ? "../".repeat(depth) : "./"}${toSlug}`
}

export function clampGap(value) {
  const n = Number(value)
  if (!Number.isFinite(n)) return DEFAULT_GAP
  return Math.min(32, Math.max(0, Math.round(n)))
}

export function clampLimit(value) {
  const n = Number(value)
  if (!Number.isFinite(n) || n < 1) return DEFAULT_FEATURED_LIMIT
  return Math.max(1, Math.round(n))
}

export function seededShuffle(list, seedText) {
  let seed = 2166136261
  const text = String(seedText ?? "")
  for (let i = 0; i < text.length; i++) {
    seed ^= text.charCodeAt(i)
    seed = Math.imul(seed, 16777619)
  }
  const rand = () => {
    seed |= 0
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  const out = [...list]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1))
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}

export function featuredPages(allFiles, contentDir, limit) {
  const max = clampLimit(limit)
  return (allFiles ?? [])
    .filter(isArticlePage)
    .map((page) => ({ page, thumb: resolvePageThumb(page, allFiles, contentDir) }))
    .filter((entry) => entry.thumb)
    .sort((a, b) => byModifiedDesc(a.page, b.page))
    .slice(0, max)
}

export function relatedPages(allFiles, contentDir, currentSlug, count) {
  const max = Math.min(12, Math.max(0, Math.round(Number(count) || 3)))
  const pool = (allFiles ?? [])
    .filter(isArticlePage)
    .filter((page) => page.slug !== currentSlug)
    .map((page) => ({ page, thumb: resolvePageThumb(page, allFiles, contentDir) }))
    .filter((entry) => entry.thumb)
    .sort((a, b) => String(a.page.slug).localeCompare(String(b.page.slug)))

  return seededShuffle(pool, currentSlug).slice(0, max)
}
