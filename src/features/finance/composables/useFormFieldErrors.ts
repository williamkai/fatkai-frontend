import { reactive, useId } from 'vue'
import type { FormItemProp } from 'element-plus'

export interface FormFieldA11yAttrs {
  'aria-invalid'?: 'true'
  'aria-describedby'?: string
}

export interface UseFormFieldErrorsReturn {
  /** 綁到 `<el-form @validate>`，記錄各欄位目前的驗證錯誤 */
  onValidate: (prop: FormItemProp, isValid: boolean, message: string) => void
  /** 綁到輸入元件：驗證失敗時提供 aria-invalid 與錯誤說明關聯 */
  fieldAttrs: (prop: string) => FormFieldA11yAttrs
  /** 給 `<el-form-item #error>` 的錯誤節點 id */
  errorId: (prop: string) => string
  /** 表單重置時一併清除 */
  reset: () => void
}

/**
 * Element Plus 只顯示視覺錯誤文字，不會在輸入元件上設 aria-invalid／aria-describedby；
 * 這裡依 form 的 validate 事件補上，讓輔助技術取得欄位無效狀態與錯誤說明（L-096）。
 */
export function useFormFieldErrors(): UseFormFieldErrorsReturn {
  const uid = useId()
  const errors = reactive<Record<string, string>>({})

  const keyOf = (prop: FormItemProp): string => (Array.isArray(prop) ? prop.join('.') : prop)
  const errorId = (prop: string): string => `${uid}-${prop}-error`

  const onValidate = (prop: FormItemProp, isValid: boolean, message: string): void => {
    const key = keyOf(prop)
    if (isValid) delete errors[key]
    else errors[key] = message
  }

  const fieldAttrs = (prop: string): FormFieldA11yAttrs =>
    errors[prop] ? { 'aria-invalid': 'true', 'aria-describedby': errorId(prop) } : {}

  const reset = (): void => {
    for (const key of Object.keys(errors)) delete errors[key]
  }

  return { onValidate, fieldAttrs, errorId, reset }
}
