import { test } from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..")
const lockPath = path.join(root, "quartz.lock.json")

// lock は Raspi のコンテナや別マシンでもそのまま使える必要がある。
// ローカルプラグインの resolved に絶対パスが入ると、そのパスが無い環境で
// `npx quartz plugin install`（lock から復元）が失敗する。相対で持つこと。
test("quartz.lock.json のローカルプラグインは相対パスで記録する", () => {
  const lock = JSON.parse(fs.readFileSync(lockPath, "utf8"))
  const absolute = Object.entries(lock.plugins ?? {})
    .filter(([, entry]) => entry.commit === "local")
    .map(([name, entry]) => `${name}: ${entry.resolved}`)
    .filter((line) => path.isAbsolute(line.split(": ").slice(1).join(": ")))
  assert.deepEqual(
    absolute,
    [],
    `ローカルプラグインの resolved が絶対パスになっている。別マシンで解決できない:\n${absolute.join("\n")}`,
  )
})
