/**
 * 掃描 src/ 內所有非測試檔的 import，產生依賴關係圖與分層規則檢查，
 * 輸出到 docs/diagrams/dependencies/README.md。
 *
 * 只解析「明確寫出的 import」（靜態、動態 import()、export from、side-effect import）。
 * unplugin-auto-import / unplugin-vue-components 自動注入的符號沒有 import 語句，不會出現在圖上。
 */
import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises'
import { dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const srcDir = join(root, 'src')
const outFile = join(root, 'docs/diagrams/dependencies/README.md')

const EXTENSIONS = ['', '.ts', '.vue', '.d.ts', '/index.ts', '/index.vue']
const SKIP_FILE = /(\.spec\.ts|\.test\.ts|\.d\.ts)$/
const SKIP_DIR = new Set(['test', '__tests__', 'node_modules'])

/** 每個 feature 內的子層分類；不在清單內歸為 other */
const FEATURE_LAYERS = ['api', 'composables', 'components', 'views', 'types', 'stores', 'offline']

// ───────────────────────────── 檔案掃描 ─────────────────────────────

async function walk(dir) {
  const result = []
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (SKIP_DIR.has(entry.name)) continue
      result.push(...(await walk(join(dir, entry.name))))
    } else if (/\.(ts|vue)$/.test(entry.name) && !SKIP_FILE.test(entry.name)) {
      result.push(join(dir, entry.name))
    }
  }
  return result
}

/** 從原始碼抽出 import 語句：回傳 { spec, typeOnly } */
function parseImports(code) {
  const found = []
  const staticRe = /(?:^|\n)\s*(import|export)\s+(type\s+)?([^'"`;]*?)\s*from\s*['"]([^'"]+)['"]/g
  for (const m of code.matchAll(staticRe)) {
    const clause = m[3] ?? ''
    // import { type A, type B } 全為 type 時也算 type-only
    const names = clause
      .replace(/[{}]/g, '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
    const allInlineType = names.length > 0 && names.every((n) => n.startsWith('type '))
    found.push({ spec: m[4], typeOnly: Boolean(m[2]) || allInlineType })
  }
  const sideEffectRe = /(?:^|\n)\s*import\s*['"]([^'"]+)['"]/g
  for (const m of code.matchAll(sideEffectRe)) found.push({ spec: m[1], typeOnly: false })
  const dynamicRe = /import\(\s*['"]([^'"]+)['"]\s*\)/g
  for (const m of code.matchAll(dynamicRe)) found.push({ spec: m[1], typeOnly: false })
  return found
}

function extractScript(file, code) {
  if (!file.endsWith('.vue')) return code
  const blocks = [...code.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)]
  return blocks.map((b) => b[1]).join('\n')
}

// ───────────────────────────── 解析路徑 ─────────────────────────────

const knownFiles = new Set()

function resolveSpec(fromFile, spec) {
  let base
  if (spec.startsWith('@/')) base = join(srcDir, spec.slice(2))
  else if (spec.startsWith('.')) base = resolve(dirname(fromFile), spec)
  else return null
  for (const ext of EXTENSIONS) {
    if (knownFiles.has(base + ext)) return base + ext
  }
  return null
}

// ───────────────────────────── 分類 ─────────────────────────────

/** 回傳 { layer, feature }，layer 為粗分層代號 */
function classify(file) {
  const rel = relative(srcDir, file).split('\\').join('/')
  const parts = rel.split('/')
  if (parts[0] === 'features') {
    const feature = parts[1]
    const sub = FEATURE_LAYERS.includes(parts[2]) ? parts[2] : 'other'
    const isRoutes = parts[2] === 'routes.ts'
    return { layer: isRoutes ? 'feature-routes' : `feature-${sub}`, feature, rel }
  }
  if (parts[0] === 'components') return { layer: 'components-shared', feature: null, rel }
  if (parts[0] === 'composables') return { layer: 'composables-shared', feature: null, rel }
  if (['core', 'config', 'stores', 'offline', 'router', 'seo', 'layouts'].includes(parts[0])) {
    return { layer: parts[0], feature: null, rel }
  }
  return { layer: 'app-root', feature: null, rel }
}

const LAYER_LABEL = {
  'app-root': 'App 根（main／App）',
  router: 'router',
  layouts: 'layouts',
  seo: 'seo',
  'feature-views': 'feature views',
  'feature-components': 'feature components',
  'feature-composables': 'feature composables',
  'feature-api': 'feature api',
  'feature-types': 'feature types',
  'feature-stores': 'feature stores',
  'feature-offline': 'feature offline',
  'feature-routes': 'feature routes',
  'feature-other': 'feature 其他',
  'components-shared': 'components（共用）',
  'composables-shared': 'composables（共用）',
  stores: 'stores（全站）',
  offline: 'offline（App 層）',
  config: 'config',
  core: 'core',
}

// ───────────────────────────── 主流程 ─────────────────────────────

const files = await walk(srcDir)
files.forEach((f) => knownFiles.add(f))

/** edges: { from, to, typeOnly }，已解析成 src 內檔案 */
const edges = []
for (const file of files) {
  const code = extractScript(file, await readFile(file, 'utf8'))
  for (const { spec, typeOnly } of parseImports(code)) {
    const target = resolveSpec(file, spec)
    if (target && target !== file) edges.push({ from: file, to: target, typeOnly })
  }
}

// 1. 分層邊
const layerEdges = new Map()
for (const e of edges) {
  const a = classify(e.from).layer
  const b = classify(e.to).layer
  if (a === b) continue
  const key = `${a}→${b}`
  layerEdges.set(key, (layerEdges.get(key) ?? 0) + 1)
}

// 2. feature 之間的邊
const featureEdges = new Map()
for (const e of edges) {
  const a = classify(e.from)
  const b = classify(e.to)
  if (!a.feature || !b.feature || a.feature === b.feature) continue
  const key = `${a.feature}→${b.feature}`
  const entry = featureEdges.get(key) ?? { total: 0, typeOnly: 0, files: new Set() }
  entry.total += 1
  if (e.typeOnly) entry.typeOnly += 1
  entry.files.add(`${a.rel} → ${b.rel}`)
  featureEdges.set(key, entry)
}

// 3. 規則檢查
const violations = []
const rule = (id, text, predicate) => {
  const hits = edges.filter(predicate)
  violations.push({ id, text, hits })
}

const L = (f) => classify(f).layer
const rel = (f) => classify(f).rel

rule(
  'R1',
  'core 不得 import stores／features／config（例外：request.ts 的 type-only RefreshPayload）',
  (e) => {
    if (L(e.from) !== 'core') return false
    if (!['stores', 'config'].includes(L(e.to)) && !classify(e.to).feature) return false
    const allowed =
      rel(e.from) === 'core/http/request.ts' &&
      e.typeOnly &&
      rel(e.to) === 'features/auth/types/index.ts'
    return !allowed
  },
)
rule('R2', 'views 不得直接 import api 或 core/http/request', (e) => {
  return (
    L(e.from) === 'feature-views' &&
    (L(e.to) === 'feature-api' || rel(e.to) === 'core/http/request.ts')
  )
})
rule('R3', 'components 不得直接 import api 或 core/http/request', (e) => {
  return (
    L(e.from) === 'feature-components' &&
    (L(e.to) === 'feature-api' || rel(e.to) === 'core/http/request.ts')
  )
})
rule('R4', 'api 層不得 import composables／components／views／stores', (e) => {
  return (
    L(e.from) === 'feature-api' &&
    [
      'feature-composables',
      'feature-components',
      'feature-views',
      'feature-stores',
      'composables-shared',
    ].includes(L(e.to))
  )
})
rule('R5', 'offline（App 層）對 feature 只允許 type-only import', (e) => {
  return L(e.from) === 'offline' && Boolean(classify(e.to).feature) && !e.typeOnly
})
rule('R6', '（參考）共用 composables／components import 特定 feature（type-only 除外）', (e) => {
  return (
    ['composables-shared', 'components-shared'].includes(L(e.from)) &&
    Boolean(classify(e.to).feature) &&
    !e.typeOnly
  )
})
rule('R7', '（參考）feature 之間非 type-only 的互相 import', (e) => {
  const a = classify(e.from)
  const b = classify(e.to)
  return Boolean(a.feature && b.feature && a.feature !== b.feature && !e.typeOnly)
})

// 4. 循環依賴（檔案層級，Tarjan SCC）
const graph = new Map()
for (const f of files) graph.set(f, [])
for (const e of edges) if (!e.typeOnly) graph.get(e.from).push(e.to)

function findCycles() {
  let index = 0
  const stack = []
  const onStack = new Set()
  const idx = new Map()
  const low = new Map()
  const sccs = []
  const visit = (v) => {
    idx.set(v, index)
    low.set(v, index)
    index += 1
    stack.push(v)
    onStack.add(v)
    for (const w of graph.get(v)) {
      if (!idx.has(w)) {
        visit(w)
        low.set(v, Math.min(low.get(v), low.get(w)))
      } else if (onStack.has(w)) {
        low.set(v, Math.min(low.get(v), idx.get(w)))
      }
    }
    if (low.get(v) === idx.get(v)) {
      const comp = []
      let w
      do {
        w = stack.pop()
        onStack.delete(w)
        comp.push(w)
      } while (w !== v)
      if (comp.length > 1) sccs.push(comp)
    }
  }
  for (const v of graph.keys()) if (!idx.has(v)) visit(v)
  return sccs
}
const cycles = findCycles()

// ───────────────────────────── 輸出 ─────────────────────────────

const nodeId = (layer) => `n_${layer.replace(/-/g, '_')}`
const lines = []
lines.push(
  '<!-- 此檔由 scripts/genDependencyDiagrams.mjs 產生，請勿手動修改；重跑：npm run diagrams:deps -->',
)
lines.push('# 第 3 層：依賴關係圖與規則檢查')
lines.push('')
lines.push(
  '由 `scripts/genDependencyDiagrams.mjs` 解析 `src/` 內所有非測試檔的 import 產生。線上的數字是 import 語句數量，不是呼叫次數。',
)
lines.push('')
lines.push(
  '> 限制：只看得到明確寫出的 import。`unplugin-auto-import`（`ref`、`useRouter`、`ElMessage`，以及 `composables/`、各 feature `composables/`、`stores/` 的具名匯出）和 `unplugin-vue-components`（元件）自動注入的符號沒有 import 語句，不會出現在圖上，也不會被規則檢查抓到。',
)
lines.push('')
lines.push(
  `掃描範圍：${files.length} 個檔案、${edges.length} 條 import 邊（已排除 spec／test／\`.d.ts\`）。`,
)
lines.push('')

// 圖 1：分層
const hide = new Set(['app-root'])
lines.push('## 1. 分層之間的依賴')
lines.push('')
lines.push('不含 `app-root`。違規細節請看下方規則檢查。')
lines.push('')
lines.push('```mermaid')
lines.push('flowchart TB')
const usedLayers = new Set()
for (const key of layerEdges.keys()) {
  const [a, b] = key.split('→')
  if (hide.has(a) || hide.has(b)) continue
  usedLayers.add(a)
  usedLayers.add(b)
}
for (const l of [...usedLayers].sort()) lines.push(`    ${nodeId(l)}["${LAYER_LABEL[l] ?? l}"]`)
for (const [key, n] of [...layerEdges.entries()].sort()) {
  const [a, b] = key.split('→')
  if (hide.has(a) || hide.has(b)) continue
  lines.push(`    ${nodeId(a)} -->|${n}| ${nodeId(b)}`)
}
lines.push('```')
lines.push('')

// 圖 2：feature 之間
lines.push('## 2. feature 之間的依賴')
lines.push('')
lines.push('實線為至少有一條非 type-only import；虛線為全部都是 type-only。')
lines.push('')
lines.push('```mermaid')
lines.push('flowchart LR')
const feats = new Set()
for (const key of featureEdges.keys()) key.split('→').forEach((f) => feats.add(f))
for (const f of [...feats].sort()) lines.push(`    f_${f.replace(/-/g, '_')}["${f}"]`)
for (const [key, v] of [...featureEdges.entries()].sort()) {
  const [a, b] = key.split('→')
  const arrow = v.total === v.typeOnly ? '-.->' : '-->'
  lines.push(`    f_${a.replace(/-/g, '_')} ${arrow}|${v.total}| f_${b.replace(/-/g, '_')}`)
}
lines.push('```')
lines.push('')
lines.push('| 來源 feature | 目標 feature | import 數 | 其中 type-only |')
lines.push('|---|---|---|---|')
for (const [key, v] of [...featureEdges.entries()].sort()) {
  const [a, b] = key.split('→')
  lines.push(`| ${a} | ${b} | ${v.total} | ${v.typeOnly} |`)
}
lines.push('')

// 規則檢查
lines.push('## 3. 規則檢查')
lines.push('')
lines.push(
  'R1–R5 出處為 `AGENTS.md`／`README.md` 的分層契約，命中即違規。R6、R7 標「參考」：專案規則沒有明文禁止，只列出來方便看耦合。',
)
lines.push('')
lines.push('| 規則 | 說明 | 命中數 |')
lines.push('|---|---|---|')
for (const v of violations) lines.push(`| ${v.id} | ${v.text} | ${v.hits.length} |`)
lines.push('')
for (const v of violations) {
  if (v.hits.length === 0) continue
  lines.push(`### ${v.id} 明細`)
  lines.push('')
  const unique = [
    ...new Set(v.hits.map((e) => `${rel(e.from)} → ${rel(e.to)}${e.typeOnly ? '（type）' : ''}`)),
  ].sort()
  for (const u of unique) lines.push(`- \`${u}\``)
  lines.push('')
}

// 循環
lines.push('## 4. 循環依賴')
lines.push('')
lines.push('檔案層級、排除 type-only import 後的強連通分量。')
lines.push('')
if (cycles.length === 0) {
  lines.push('無。')
} else {
  cycles.forEach((c, i) => {
    lines.push(
      `- 循環 ${i + 1}（${c.length} 個檔案）：${c
        .map((f) => `\`${rel(f)}\``)
        .sort()
        .join('、')}`,
    )
  })
}
lines.push('')

await mkdir(dirname(outFile), { recursive: true })
await writeFile(outFile, lines.join('\n'))
console.log(
  `[diagrams:deps] 已寫入 ${relative(root, outFile)}（${files.length} 檔、${edges.length} 邊、${cycles.length} 個循環）`,
)
for (const v of violations) console.log(`  ${v.id}: ${v.hits.length}`)
