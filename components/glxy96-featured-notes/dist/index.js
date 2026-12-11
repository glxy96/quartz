// Main entry: re-export the component so component-only plugins' init()
// and side-effect imports work (see Quartz v5 component plugin docs).
export { FeaturedNotes, init } from "./components/index.js"
