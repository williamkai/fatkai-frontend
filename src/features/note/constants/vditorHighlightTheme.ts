/**
 * Vditor 程式碼區塊（```）使用 highlight.js 主題。
 * 主題 id 對應套件內 `node_modules/vditor/dist/js/highlight.js/styles/<id>.min.css`（不含副檔名）。
 *
 * 常見可選（節錄）：github、github-dark、github-dark-dimmed、atom-one-light、atom-one-dark、
 * nord、vs、vs2015、night-owl、dracula、monokai、intellij-light … 完整列表請見上述目錄。
 *
 * 筆記編輯／預覽預設採 GitHub 家族，亮色偏文件站、暗色偏 GitHub Dark。
 */
export const VDITOR_CODE_HIGHLIGHT_LIGHT = 'github' as const
export const VDITOR_CODE_HIGHLIGHT_DARK = 'github-dark' as const

export function getVditorCodeHighlightStyle(isDark: boolean): string {
  return isDark ? VDITOR_CODE_HIGHLIGHT_DARK : VDITOR_CODE_HIGHLIGHT_LIGHT
}
