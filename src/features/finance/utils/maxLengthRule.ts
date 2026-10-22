import type { FormItemRule } from 'element-plus'

/** 字數上限規則（對齊後端 max_length）；錯誤訊息為繁體中文 */
export function maxLengthRule(label: string, max: number): FormItemRule {
  return { max, message: `${label}不可超過 ${max} 個字`, trigger: ['blur', 'change'] }
}
