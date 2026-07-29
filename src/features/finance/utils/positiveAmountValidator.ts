import type { FormItemRule } from 'element-plus'

/** 建立「金額須大於 0」的表單驗證器；allowEmpty 用於選填金額欄位（空字串視為合法） */
export function createPositiveAmountValidator(
  message: string,
  options: { allowEmpty?: boolean } = {},
): NonNullable<FormItemRule['validator']> {
  const { allowEmpty = false } = options

  return (_rule: unknown, value: string, callback: (e?: Error) => void) => {
    if (allowEmpty && (value === '' || value === undefined)) {
      callback()
      return
    }
    const num = Number(value)
    if (Number.isNaN(num) || num <= 0) callback(new Error(message))
    else callback()
  }
}
