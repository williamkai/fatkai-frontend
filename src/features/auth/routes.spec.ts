import { describe, expect, it } from 'vitest'
import routes from './routes'

function findRoute(name: string): { meta?: Record<string, unknown> } | undefined {
  for (const route of routes) {
    for (const child of route.children ?? []) {
      if (child.name === name) return child as { meta?: Record<string, unknown> }
    }
  }
  return undefined
}

describe('auth routes', () => {
  it('信箱驗證連結不受目前登入狀態擋住（已登入的人點驗證信連結不會被導走）', () => {
    const verify = findRoute('CompleteRegistration')
    expect(verify).toBeDefined()
    expect(verify?.meta?.requiresGuest).toBeUndefined()
  })

  it('信箱驗證連結略過性別守衛，避免 token 在 onboarding 導向中遺失', () => {
    expect(findRoute('CompleteRegistration')?.meta?.skipGenderGate).toBe(true)
  })

  it('登入與註冊維持只給未登入者', () => {
    expect(findRoute('Login')?.meta?.requiresGuest).toBe(true)
  })
})
