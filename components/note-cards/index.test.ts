import test, { describe, before, after } from "node:test"
import assert from "node:assert"
import fs from "node:fs"
import os from "node:os"
import path from "node:path"

import {
  DEFAULT_FEATURED_LIMIT,
  clampLimit,
  featuredPages,
  firstImageSource,
  resolvePageThumb,
  resolveSource,
  thumbInfo,
} from "./index.js"

// 1x1 PNG (valid signature + IHDR; isLikelyImage only inspects the header).
const PNG_1X1 = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  "base64",
)

function page(index: number) {
  const slug = `note-${String(index).padStart(2, "0")}`
  return {
    slug,
    relativePath: `${slug}.md`,
    frontmatter: {
      title: `Note ${index}`,
      thumbnail: "assets/cover.png",
      modified: `2026-11-${String(index).padStart(2, "0")}`,
    },
    dates: { modified: new Date(Date.UTC(2026, 10, index)) },
    text: "body",
  }
}

describe("featured maxItems", () => {
  let dir: string
  let allFiles: any[]

  before(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), "glxy96-featured-"))
    fs.mkdirSync(path.join(dir, "assets"), { recursive: true })
    fs.writeFileSync(path.join(dir, "assets", "cover.png"), PNG_1X1)
    allFiles = ["assets/cover.png"]
    for (let i = 1; i <= 15; i++) {
      const p = page(i)
      fs.writeFileSync(path.join(dir, p.relativePath), "---\n---\n")
      allFiles.push(p)
    }
  })

  after(() => {
    fs.rmSync(dir, { recursive: true, force: true })
  })

  test("default remains 12 when the option is absent", () => {
    assert.strictEqual(clampLimit(undefined), DEFAULT_FEATURED_LIMIT)
    assert.strictEqual(clampLimit(0), DEFAULT_FEATURED_LIMIT)
    assert.strictEqual(clampLimit(Number.NaN), DEFAULT_FEATURED_LIMIT)
    assert.strictEqual(featuredPages(allFiles, dir, undefined).length, 12)
  })

  test("a positive integer above 12 is honoured, not clamped", () => {
    assert.strictEqual(clampLimit(13), 13)
    assert.strictEqual(clampLimit(20), 20)
    assert.strictEqual(clampLimit("18"), 18)
    assert.strictEqual(featuredPages(allFiles, dir, 13).length, 13)
    assert.strictEqual(featuredPages(allFiles, dir, 15).length, 15)
  })
})

describe("resolveSource", () => {
  let dir: string
  let allFiles: any[]
  const note = { slug: "tech/note", relativePath: "tech/note.md", frontmatter: {}, text: "" }

  before(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), "glxy96-resolve-"))
    fs.mkdirSync(path.join(dir, "assets"), { recursive: true })
    fs.mkdirSync(path.join(dir, "tech"), { recursive: true })
    fs.writeFileSync(path.join(dir, "assets", "cover.png"), PNG_1X1)
    fs.writeFileSync(path.join(dir, "assets", "UPPER.PNG"), PNG_1X1)
    fs.writeFileSync(path.join(dir, "tech", "note.md"), "---\n---\n")
    allFiles = [{ slug: "tech/note", relativePath: "tech/note.md" }]
  })

  after(() => {
    fs.rmSync(dir, { recursive: true, force: true })
  })

  test("accepts root, content-relative, note-relative and bare filenames", () => {
    for (const raw of [
      "/assets/cover.png",
      "assets/cover.png",
      "../assets/cover.png",
      "cover.png",
    ]) {
      assert.strictEqual(resolveSource(raw, note, allFiles, dir), "assets/cover.png", raw)
    }
  })

  test("returns the on-disk spelling when the reference case differs", () => {
    assert.strictEqual(resolveSource("upper.png", note, allFiles, dir), "assets/UPPER.PNG")
    assert.strictEqual(resolveSource("/assets/UPPER.PNG", note, allFiles, dir), "assets/UPPER.PNG")
  })

  test("never resolves outside the content directory", () => {
    assert.strictEqual(resolveSource("../../etc/passwd.png", note, allFiles, dir), null)
    assert.strictEqual(resolveSource("../outside.png", note, allFiles, dir), null)
  })

  test("rejects external URLs and non-image references", () => {
    assert.strictEqual(resolveSource("https://example.com/a.png", note, allFiles, dir), null)
    assert.strictEqual(resolveSource("notes.md", note, allFiles, dir), null)
    assert.strictEqual(resolveSource("", note, allFiles, dir), null)
    assert.strictEqual(resolveSource("assets/missing.png", note, allFiles, dir), null)
  })
})

describe("resolvePageThumb priority", () => {
  let dir: string
  let allFiles: any[]

  before(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), "glxy96-thumb-"))
    fs.mkdirSync(path.join(dir, "assets"), { recursive: true })
    for (const name of ["declared.png", "cover.png", "body.png"]) {
      fs.writeFileSync(path.join(dir, "assets", name), PNG_1X1)
    }
    allFiles = []
  })

  after(() => {
    fs.rmSync(dir, { recursive: true, force: true })
  })

  test("frontmatter thumbnail wins over cover and body image", () => {
    const p = {
      slug: "a",
      relativePath: "a.md",
      frontmatter: { thumbnail: "declared.png", cover: "cover.png" },
      text: "![[body.png]]",
    }
    assert.strictEqual(resolvePageThumb(p, allFiles, dir).source, "assets/declared.png")
  })

  test("cover is used when thumbnail is absent or unusable", () => {
    const withCover = {
      slug: "a",
      relativePath: "a.md",
      frontmatter: { cover: "cover.png" },
      text: "![[body.png]]",
    }
    assert.strictEqual(resolvePageThumb(withCover, allFiles, dir).source, "assets/cover.png")

    const withMissingThumb = {
      slug: "a",
      relativePath: "a.md",
      frontmatter: { thumbnail: "nope.png", cover: "cover.png" },
      text: "![[body.png]]",
    }
    assert.strictEqual(resolvePageThumb(withMissingThumb, allFiles, dir).source, "assets/cover.png")
  })

  test("falls back to the first body image", () => {
    const p = { slug: "a", relativePath: "a.md", frontmatter: {}, text: "text\n\n![[body.png]]" }
    assert.strictEqual(resolvePageThumb(p, allFiles, dir).source, "assets/body.png")
  })

  test("returns null when no image is usable", () => {
    const p = { slug: "a", relativePath: "a.md", frontmatter: {}, text: "no images here" }
    assert.strictEqual(resolvePageThumb(p, allFiles, dir), null)
  })
})

describe("thumbInfo", () => {
  let dir: string
  let file: string

  before(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), "glxy96-thumbinfo-"))
    fs.mkdirSync(path.join(dir, "assets"), { recursive: true })
    file = path.join(dir, "assets", "cover.png")
    fs.writeFileSync(file, PNG_1X1)
  })

  after(() => {
    fs.rmSync(dir, { recursive: true, force: true })
  })

  test("is deterministic for an unchanged file", () => {
    assert.deepStrictEqual(thumbInfo(dir, "assets/cover.png"), thumbInfo(dir, "assets/cover.png"))
    assert.match(
      thumbInfo(dir, "assets/cover.png").rel,
      /^assets\/thumbnails\/cover-[0-9a-f]{8}\.webp$/,
    )
  })

  test("changes the filename when the file changes", () => {
    const before = thumbInfo(dir, "assets/cover.png").rel
    fs.writeFileSync(file, Buffer.concat([PNG_1X1, Buffer.from("extra")]))
    const after = thumbInfo(dir, "assets/cover.png").rel
    assert.notStrictEqual(before, after)
  })

  test("treats a text file named *.png as no thumbnail", () => {
    const fake = path.join(dir, "assets", "fake.png")
    fs.writeFileSync(fake, "this is not a png")
    assert.strictEqual(thumbInfo(dir, "assets/fake.png"), null)
  })
})

describe("firstImageSource", () => {
  test("returns the first image in document order", () => {
    assert.strictEqual(firstImageSource("![[b.png]]\n\n![a](a.png)"), "b.png")
    assert.strictEqual(firstImageSource("![a](a.png)\n\n![[b.png]]"), "a.png")
    assert.strictEqual(firstImageSource('<img src="c.png">'), "c.png")
  })

  test("skips non-image embeds and external images", () => {
    assert.strictEqual(firstImageSource("![[audio.m4a]]\n\n![[photo.png]]"), "photo.png")
    assert.strictEqual(firstImageSource("![](https://example.com/a.png)"), null)
    assert.strictEqual(firstImageSource("no images"), null)
  })

  test("ignores image syntax written inside code", () => {
    const fenced = "解説です。\n\n```\n![[DSCF2956.jpeg]][^1]\n```\n\n本文。"
    assert.strictEqual(firstImageSource(fenced), null)

    const inline = "`![[photo.jpeg]]` のように書く。"
    assert.strictEqual(firstImageSource(inline), null)

    const afterCode = "```\n![[example.png]]\n```\n\n![[real.jpeg]]"
    assert.strictEqual(firstImageSource(afterCode), "real.jpeg")

    // page.text はレンダリング後で、コードは <pre>/<code> になっている
    const rendered = '<p>本文</p><pre><code>![[a.jpeg]]</code></pre>'
    assert.strictEqual(firstImageSource(rendered), null)
  })
})
