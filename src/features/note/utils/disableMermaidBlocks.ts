/**
 * 停用 Vditor 預覽中的 Mermaid 區塊。
 *
 * vditor 3.11.2 的 mermaidRender 寫死 securityLevel: "loose"（無法由 options 設定），
 * 公開筆記可用 `click A call ...` 夾帶點擊即執行的 JS。Vditor 只會渲染 `.language-mermaid`
 * 元素，因此在 transform 階段移除該 class，讓區塊以純文字顯示、不載入 mermaid。
 */
function disableBlocks(html: string, languages: string[]): string {
  const template = document.createElement('template')
  template.innerHTML = html
  for (const language of languages) {
    const className = `language-${language}`
    template.content.querySelectorAll(`.${className}`).forEach((element) => {
      element.classList.remove(className)
      element.classList.add(`${className}-disabled`)
    })
  }
  return template.innerHTML
}

export function disableMermaidBlocks(html: string): string {
  return disableBlocks(html, ['mermaid'])
}

/**
 * 預覽中停用的圖表語言。Mermaid 不執行點擊腳本，PlantUML 不將原文傳到第三方，ECharts 的
 * option 會經 vditor 的 looseJsonParse（`Function(...)`）執行任意 JS；graphviz 的錯誤訊息
 * 以 innerHTML 插入，flowchart／markmap／mindmap／abc／smiles 同樣由 vditor 無條件渲染。
 * 專案內沒有使用這些語法，一律改顯示程式碼，避免公開筆記夾帶可執行內容。
 */
const DISABLED_DIAGRAM_LANGUAGES = [
  'mermaid',
  'plantuml',
  'echarts',
  'graphviz',
  'flowchart',
  'markmap',
  'mindmap',
  'abc',
  'smiles',
]

export function disableExternalDiagramBlocks(html: string): string {
  return disableBlocks(html, DISABLED_DIAGRAM_LANGUAGES)
}
