import { mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { describe, expect, it } from 'vitest'
import { useFormFieldErrors, type UseFormFieldErrorsReturn } from './useFormFieldErrors'

function setup(): UseFormFieldErrorsReturn {
  let api: UseFormFieldErrorsReturn | null = null
  mount(
    defineComponent({
      setup() {
        api = useFormFieldErrors()
        return () => h('div')
      },
    }),
  )
  if (!api) throw new Error('composable did not initialize')
  return api
}

describe('useFormFieldErrors', () => {
  it('驗證失敗時提供 aria-invalid 與指向錯誤節點的 aria-describedby，通過後解除', () => {
    const { onValidate, fieldAttrs, errorId } = setup()
    expect(fieldAttrs('name')).toEqual({})

    onValidate('name', false, '請輸入名稱')
    expect(fieldAttrs('name')).toEqual({
      'aria-invalid': 'true',
      'aria-describedby': errorId('name'),
    })
    expect(fieldAttrs('amount')).toEqual({})

    onValidate('name', true, '')
    expect(fieldAttrs('name')).toEqual({})
  })

  it('不同欄位使用不同的錯誤節點 id；reset 清除所有錯誤', () => {
    const { onValidate, fieldAttrs, errorId, reset } = setup()
    expect(errorId('name')).not.toBe(errorId('amount'))

    onValidate('name', false, 'a')
    onValidate('amount', false, 'b')
    reset()
    expect(fieldAttrs('name')).toEqual({})
    expect(fieldAttrs('amount')).toEqual({})
  })
})
