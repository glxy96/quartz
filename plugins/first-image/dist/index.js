import { firstImageSource } from "../../../components/note-cards/index.js"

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
            file.data.glxy96FirstImage = firstImageSource(file.value) ?? ""
          }
        },
      ]
    },
  }
}

export { Glxy96NoteImage, NAME }
