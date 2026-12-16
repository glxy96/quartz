import test from "node:test"
import assert from "node:assert"

import { FeaturedNotes } from "./featured-notes/dist/index.js"
import { ReaderModeInit } from "./reader-mode/dist/index.js"
import { RelatedNotes } from "./related-notes/dist/index.js"
import NoteImage from "../plugins/first-image/dist/index.js"
import Thumbnails from "../plugins/thumbnails/dist/index.js"

// Loading these modules is the point: a syntax error inside a component only
// shows up as a build warning today, and the component is silently dropped.
const components = { FeaturedNotes, ReaderModeInit, RelatedNotes }
const plugins = { NoteImage, Thumbnails }

test("every component module loads and returns a component", () => {
  for (const [name, factory] of Object.entries(components)) {
    assert.equal(typeof factory, "function", name)
    assert.equal(typeof factory({}), "function", name)
  }
})

test("every plugin module loads and returns a Quartz plugin", () => {
  for (const [name, factory] of Object.entries(plugins)) {
    const plugin = factory({})
    assert.equal(typeof plugin.name, "string", name)
    assert.ok("markdownPlugins" in plugin || "emit" in plugin, name)
  }
})
