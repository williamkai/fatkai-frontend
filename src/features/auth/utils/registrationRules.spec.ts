import { describe, expect, it } from 'vitest'
import type { FormItemRule } from 'element-plus'
import { createRegistrationRules } from './registrationRules'

const valid = {
  username: 'tester',
  email: 'test@example.com',
  password: 'SafePassword1',
  confirmPassword: 'SafePassword1',
}

function runValidator(rule: FormItemRule, value: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const validator = rule.validator as (r: unknown, v: string, cb: (e?: Error) => void) => void
    validator(rule, value, (e) => (e ? reject(e) : resolve()))
  })
}

/** 只涵蓋本規則檔用到的 required／min／max／type:email／validator。 */
async function validateRule(rule: FormItemRule, value: string): Promise<void> {
  if (rule.validator) return runValidator(rule, value)
  if (rule.required && !value) throw new Error(String(rule.message))
  if (rule.min !== undefined && value.length < rule.min) throw new Error(String(rule.message))
  if (rule.max !== undefined && value.length > rule.max) throw new Error(String(rule.message))
  if (rule.type === 'email' && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(value))
    throw new Error(String(rule.message))
}

async function validate(overrides: Partial<typeof valid>): Promise<true> {
  const data = { ...valid, ...overrides }
  const rules = createRegistrationRules(() => data.password)
  for (const field of Object.keys(data) as (keyof typeof data)[]) {
    for (const rule of [rules[field]].flat() as FormItemRule[])
      await validateRule(rule, data[field])
  }
  return true
}

describe('registrationRules', () => {
  it.each(['ab', 'x'.repeat(51)])('拒絕帳號長度 %s', async (username) => {
    await expect(validate({ username })).rejects.toBeDefined()
  })
  it('接受合法邊界並拒絕超長 Email', async () => {
    await expect(validate({ username: 'x'.repeat(50) })).resolves.toBe(true)
    await expect(validate({ email: `${'a'.repeat(90)}@example.com` })).rejects.toBeDefined()
  })
  it.each(['Ab1' + '中'.repeat(24), 'Ab1' + 'x'.repeat(70)])(
    '拒絕超過 72 UTF-8 bytes 的密碼',
    async (password) => {
      await expect(validate({ password, confirmPassword: password })).rejects.toBeDefined()
    },
  )
  it('接受 72 bytes 並拒絕缺少大小寫數字及不相符確認密碼', async () => {
    const password = 'Ab1' + '中'.repeat(23)
    await expect(validate({ password, confirmPassword: password })).resolves.toBe(true)
    for (const password of ['lowercase1', 'UPPERCASE1', 'NoNumbersHere']) {
      await expect(validate({ password, confirmPassword: password })).rejects.toBeDefined()
    }
    await expect(validate({ confirmPassword: 'different' })).rejects.toBeDefined()
  })
})
