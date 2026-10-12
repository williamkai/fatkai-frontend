/**
 * 停用 Vditor 預覽中的 Mermaid 區塊。
 *
 * vditor 3.11.2 的 mermaidRender 寫死 securityLevel: "loose"（無法由 options 設定），
 * 公開筆記可用 `click A call ...` 夾帶點擊即執行的 JS。Vditor 只會渲染 `.language-mermaid`
 * 元素，因此在 transform 階段移除該 class，讓區塊以純文字顯示、不載入 mermaid。
 */
const MERMAID_CLASS = 'language-mermaid'
const DISABLED_CLASS = 'language-mermaid-disabled'

export function disableMermaidBlocks(html: string): string {
  const template = document.createElement('template')
  template.innerHTML = html
  template.content.querySelectorAll(`.${MERMAID_CLASS}`).forEach((element) => {
    element.classList.remove(MERMAID_CLASS)
    element.classList.add(DISABLED_CLASS)
  })
  return template.innerHTML
}
