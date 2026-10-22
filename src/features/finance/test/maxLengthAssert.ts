import type { VueWrapper } from '@vue/test-utils'
import type { FormRules } from 'element-plus'
import { expect } from 'vitest'

/**
 * 斷言表單欄位有對齊後端 max_length 的驗證規則（C-X03-1），且 el-form-item 有掛 prop，規則才會生效。
 */
export function expectMaxLengthRule(wrapper: VueWrapper, field: string, max: number): void {
  const rules = wrapper.getComponent({ name: 'ElForm' }).props('rules') as FormRules
  const fieldRules = rules[field]
  const list = Array.isArray(fieldRules) ? fieldRules : fieldRules ? [fieldRules] : []
  const maxRule = list.find((rule) => rule.max === max)
  expect(maxRule, `${field} 缺少 max=${max} 規則`).toBeDefined()
  expect(maxRule?.message).toContain(`${max}`)
  expect(wrapper.find(`[data-prop="${field}"]`).exists(), `${field} 的 form-item 沒有 prop`).toBe(
    true,
  )
}
