import { firstImageSource } from "../../../components/glxy96-notes-shared/index.js"

const NAME = "Glxy96NoteImage"

// Records the first body image during parsing: the renderer only receives
// file.data, and components should not re-parse markdown or carry note text.
export default function Glxy96NoteImage() {
  return {
    name: NAME,
    markdownPlugins() {
      return [
        () => (tree, file) => {
          if (file.data && typeof file.data.glxy96FirstImage !== "string") {
            const first = firstImageSource(file.value)
            if (first) file.data.glxy96FirstImage = first
          }
        },
      ]
    },
  }
}

export { Glxy96NoteImage, NAME }
