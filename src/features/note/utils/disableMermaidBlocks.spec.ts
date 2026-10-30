import { describe, expect, it } from 'vitest'
import { disableExternalDiagramBlocks, disableMermaidBlocks } from './disableMermaidBlocks'

describe('disableMermaidBlocks', () => {
  it('移除 language-mermaid class，避免 Vditor 以 loose 模式渲染', () => {
    const html = '<div class="language-mermaid">graph TD; A--&gt;B; click A call eval("x")</div>'
    const result = disableMermaidBlocks(html)

    expect(result).not.toContain('class="language-mermaid"')
    expect(result).toContain('language-mermaid-disabled')
    expect(result).toContain('click A call eval')
  })

  it('同時處理多個區塊，並保留其他 class 與無關內容', () => {
    const html =
      '<p>文字</p><pre class="vditor-x language-mermaid">a</pre><div class="language-mermaid">b</div>'
    const container = document.createElement('div')
    container.innerHTML = disableMermaidBlocks(html)

    expect(container.querySelectorAll('.language-mermaid')).toHaveLength(0)
    expect(container.querySelectorAll('.language-mermaid-disabled')).toHaveLength(2)
    expect(container.querySelector('.vditor-x')).not.toBeNull()
    expect(container.querySelector('p')?.textContent).toBe('文字')
  })

  it('不含 Mermaid 的內容維持不變', () => {
    const html = '<h1>標題</h1><pre><code class="language-ts">x</code></pre>'
    expect(disableMermaidBlocks(html)).toBe(html)
  })
  it('停用 PlantUML 的渲染 class 並保留原文，避免內文外送', () => {
    const result = disableExternalDiagramBlocks(
      '<pre><code class="language-plantuml">@startuml A -&gt; B @enduml</code></pre>',
    )
    const container = document.createElement('div')
    container.innerHTML = result
    expect(container.querySelector('.language-plantuml')).toBeNull()
    expect(container.querySelector('.language-plantuml-disabled')?.textContent).toContain(
      '@startuml',
    )
    expect(container.querySelector('object')).toBeNull()
  })

  it('停用 ECharts 的渲染 class 並保留原文，避免 option 被當成 JS 執行', () => {
    const result = disableExternalDiagramBlocks(
      '<pre><code class="language-echarts">{ a: (()=&gt;1)() }</code></pre>',
    )
    const container = document.createElement('div')
    container.innerHTML = result
    expect(container.querySelector('.language-echarts')).toBeNull()
    expect(container.querySelector('.language-echarts-disabled')?.textContent).toContain('=>1')
  })

  it.each(['graphviz', 'flowchart', 'markmap', 'mindmap', 'abc', 'smiles'])(
    '停用 %s 的渲染 class 並保留原文',
    (language) => {
      const result = disableExternalDiagramBlocks(
        `<pre><code class="language-${language}">source</code></pre>`,
      )
      const container = document.createElement('div')
      container.innerHTML = result
      expect(container.querySelector(`.language-${language}`)).toBeNull()
      expect(container.querySelector(`.language-${language}-disabled`)?.textContent).toBe('source')
    },
  )
})
