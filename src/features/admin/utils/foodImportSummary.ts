import type { FoodImportOptions, FoodImportResult } from '../types'

/**
 * 正式匯入前的確認文字：把「會覆蓋人工編輯、改動私人 Fork、改名稱與品牌」這些影響範圍的選項
 * 與試跑結果的數字明列出來，避免只看到檔名與筆數就按下去。
 */
export function describeImportEffects(
  options: FoodImportOptions,
  dryRun: FoodImportResult | null,
): string[] {
  if (options.on_existing === 'skip') return ['已存在的商品：略過，只新增尚未存在的商品']
  const lines = ['已存在的商品：更新來源欄位（營養素、份量、分類、咖啡因、過敏原、圖片網址）']
  if (options.include_edited) lines.push('包含已被人工編輯過的食物（會覆蓋人工修改）')
  if (options.update_forks) lines.push('連同使用者尚未調整的私人 Fork 一起更新')
  if (options.update_brand) lines.push('補品牌，並一併改寫食物名稱與品牌')
  if (dryRun) {
    lines.push(
      `試跑結果：新建 ${dryRun.created}、連結 ${dryRun.linked}、更新 ${dryRun.updated}、` +
        `略過 ${dryRun.skipped}、Fork 更新 ${dryRun.forks_updated}`,
    )
  }
  return lines
}
