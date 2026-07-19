import { access, cp, mkdir, rm } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const sourcePath = resolve(projectRoot, 'node_modules/vditor/dist')
const targetPath = resolve(projectRoot, 'public/vditor/dist')

try {
  await access(sourcePath)
} catch {
  throw new Error('[vditor] 找不到 node_modules/vditor/dist，請先安裝依賴')
}

await rm(targetPath, { recursive: true, force: true })
await mkdir(dirname(targetPath), { recursive: true })
await cp(sourcePath, targetPath, { recursive: true })
