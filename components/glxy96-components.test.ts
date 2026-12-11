import test from "node:test"
import assert from "node:assert"

import { AboutRow } from "./glxy96-about-row/dist/index.js"
import { FeaturedNotes } from "./glxy96-featured-notes/dist/index.js"
import { ReaderModeInit } from "./glxy96-reader-mode/dist/index.js"
import { RelatedNotes } from "./glxy96-related-notes/dist/index.js"
import NoteImage from "../plugins/glxy96-note-image/dist/index.js"
import Thumbnails from "../plugins/glxy96-thumbnails/dist/index.js"

// Loading these modules is the point: a syntax error inside a component only
// shows up as a build warning today, and the component is silently dropped.
const components = { AboutRow, FeaturedNotes, ReaderModeInit, RelatedNotes }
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
