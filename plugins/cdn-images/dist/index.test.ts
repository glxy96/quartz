import assert from "node:assert/strict"
import { describe, test } from "node:test"

import { cdnUrl, originalFromCdn } from "./index.js"

describe("cdnUrl", () => {
  test("builds a transformation URL for an absolute path", () => {
    assert.strictEqual(
      cdnUrl("/assets/a.jpg", 800),
      "/cdn-cgi/image/width=800,fit=scale-down,format=auto/assets/a.jpg",
    )
  })
})

describe("originalFromCdn", () => {
  test("returns the original path for a transformation URL", () => {
    const url = cdnUrl("/assets/a.jpg", 1600)
    assert.strictEqual(originalFromCdn(url), "/assets/a.jpg")
  })

  test("accepts an absolute URL as served to the browser", () => {
    const url = `https://glxy96.com${cdnUrl("/assets/a.jpg", 800)}`
    assert.strictEqual(originalFromCdn(url), "/assets/a.jpg")
  })

  test("returns null for URLs that are not transformations", () => {
    assert.strictEqual(originalFromCdn("/assets/a.jpg"), null)
    assert.strictEqual(originalFromCdn("/cdn-cgi/image/width=800"), null)
    assert.strictEqual(originalFromCdn("/cdn-cgi/image/width=800/"), null)
  })
})
