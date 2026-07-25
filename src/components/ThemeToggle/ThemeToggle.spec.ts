import { mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { AppTheme } from '@/stores/theme'
import ThemeToggle from './ThemeToggle.vue'

const mocks = vi.hoisted(() => ({
  theme: 'light' as AppTheme,
  toggleTheme: vi.fn(),
}))

vi.mock('@/stores/theme', () => ({
  useThemeStore: () => ({
    get theme(): AppTheme {
      return mocks.theme
    },
    toggleTheme: mocks.toggleTheme,
  }),
}))

describe('ThemeToggle', () => {
  beforeEach(() => {
    mocks.theme = 'light'
    mocks.toggleTheme.mockReset()
  })

  it('淺色模式顯示未勾選狀態並說明可切換至深色模式', () => {
    const wrapper = mount(ThemeToggle)
    const checkbox = wrapper.get<HTMLInputElement>('input[type="checkbox"]')

    expect(checkbox.element.checked).toBe(false)
    expect(checkbox.attributes('aria-label')).toBe('切換為深色模式')
  })

  it('深色模式顯示勾選狀態並在變更時切換主題', async () => {
    mocks.theme = 'dark'
    const wrapper = mount(ThemeToggle)
    const checkbox = wrapper.get<HTMLInputElement>('input[type="checkbox"]')

    expect(checkbox.element.checked).toBe(true)
    expect(checkbox.attributes('aria-label')).toBe('切換為淺色模式')

    await checkbox.trigger('change')

    expect(mocks.toggleTheme).toHaveBeenCalledTimes(1)
  })
})
