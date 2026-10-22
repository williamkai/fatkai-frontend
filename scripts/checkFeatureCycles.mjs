// Guard: features/* must not depend on each other in a cycle (static imports only).
// Usage: node scripts/checkFeatureCycles.mjs [--verbose]   (--verbose also prints edge details)
import { readdirSync, readFileSync, statSync, existsSync } from 'node:fs'
import { join, dirname, resolve, relative, sep } from 'node:path'

const SRC = resolve('src')
const FEATURES = join(SRC, 'features')
const verbose = process.argv.includes('--verbose')

function walk(dir, out = []) {
  for (const n of readdirSync(dir)) {
    const p = join(dir, n)
    if (statSync(p).isDirectory()) walk(p, out)
    else if (/\.(ts|vue|tsx|mts)$/.test(n) && !/\.d\.ts$/.test(n)) out.push(p)
  }
  return out
}

function featureOf(file) {
  const rel = relative(FEATURES, file)
  if (rel.startsWith('..')) return null
  return rel.split(sep)[0]
}

function resolveSpec(spec, from) {
  let base
  if (spec.startsWith('@/')) base = join(SRC, spec.slice(2))
  else if (spec.startsWith('.')) base = resolve(dirname(from), spec)
  else return null
  for (const c of [base, base + '.ts', base + '.vue', base + '.tsx', join(base, 'index.ts')]) {
    if (existsSync(c) && statSync(c).isFile()) return c
  }
  return null
}

const IMPORT_RE = /(?:^|\n)\s*(import|export)\s+(type\s+)?([^'";]*?)\s*from\s*['"]([^'"]+)['"]/g
const SIDE_RE = /(?:^|\n)\s*import\s+['"]([^'"]+)['"]/g

const edges = new Map() // "a->b" => [{file, spec, typeOnly}]
for (const file of walk(SRC)) {
  const a = featureOf(file)
  if (!a) continue
  let text = readFileSync(file, 'utf8')
  if (file.endsWith('.vue')) {
    const m = text.match(/<script[^>]*>([\s\S]*?)<\/script>/g)
    text = m ? m.join('\n') : ''
  }
  const add = (spec, typeOnly) => {
    const target = resolveSpec(spec, file)
    if (!target) return
    const b = featureOf(target)
    if (!b || b === a) return
    const k = `${a}->${b}`
    if (!edges.has(k)) edges.set(k, [])
    edges.get(k).push({ file: relative(SRC, file), spec, typeOnly })
  }
  for (const m of text.matchAll(IMPORT_RE)) {
    const clause = m[3]
    const allInlineType = /^\{[^}]*\}$/.test(clause.trim()) &&
      clause.replace(/[{}]/g, '').split(',').map((s) => s.trim()).filter(Boolean).every((s) => s.startsWith('type '))
    add(m[4], Boolean(m[2]) || allInlineType)
  }
  for (const m of text.matchAll(SIDE_RE)) add(m[1], false)
}

const graph = new Map()
for (const k of edges.keys()) {
  const [a, b] = k.split('->')
  if (!graph.has(a)) graph.set(a, new Set())
  graph.get(a).add(b)
}

// Tarjan SCC
let idx = 0
const st = [], on = new Set(), index = new Map(), low = new Map(), sccs = []
function dfs(v) {
  index.set(v, idx); low.set(v, idx); idx++
  st.push(v); on.add(v)
  for (const w of graph.get(v) ?? []) {
    if (!index.has(w)) { dfs(w); low.set(v, Math.min(low.get(v), low.get(w))) }
    else if (on.has(w)) low.set(v, Math.min(low.get(v), index.get(w)))
  }
  if (low.get(v) === index.get(v)) {
    const c = []
    let w
    do { w = st.pop(); on.delete(w); c.push(w) } while (w !== v)
    if (c.length > 1) sccs.push(c)
  }
}
for (const v of graph.keys()) if (!index.has(v)) dfs(v)

if (verbose) {
  for (const [k, v] of edges) {
    const val = v.filter((e) => !e.typeOnly).length
    console.log(`${k}  value:${val} type:${v.length - val}`)
  }
}
if (sccs.length) {
  console.error('Feature import cycles found:')
  for (const c of sccs) {
    console.error(`  {${c.sort().join(', ')}}`)
    for (const [k, v] of edges) {
      const [a, b] = k.split('->')
      if (c.includes(a) && c.includes(b))
        for (const e of v) console.error(`    ${a} -> ${b}${e.typeOnly ? ' (type)' : ''}  ${e.file}  ${e.spec}`)
    }
  }
  process.exit(1)
}
console.log('No feature-level import cycles.')
