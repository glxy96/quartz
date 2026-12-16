import { test } from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..")
const configPath = path.join(root, "quartz.config.yaml")

// quartz.config.yaml は `quartz plugin install` / `remove` が YAML を丸ごと
// 再出力する（quartz/cli/plugin-data.js の writeDataToFile）。ここに書いた
// コメントは次のプラグイン操作で消えるので、理由は DOCUMENTATION.md の
// 「付録: quartz.config.yaml の設定意図」に書く。書いてしまったらここで止める。
test("quartz.config.yaml にコメントを書かない", () => {
  const lines = fs.readFileSync(configPath, "utf8").split("\n")
  const comments = lines.filter(
    (line, i) => /^\s*#/.test(line) && !(i === 0 && line.startsWith("# yaml-language-server")),
  )
  assert.deepEqual(
    comments,
    [],
    `プラグイン操作で消えるため、config にコメントを書かない。理由は DOCUMENTATION.md の付録へ:\n${comments.join("\n")}`,
  )
})
