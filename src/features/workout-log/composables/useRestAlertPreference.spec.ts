import { beforeEach, describe, expect, it, vi } from 'vitest'

const STORAGE_KEY = 'workout_rest_alert_mode'

describe('useRestAlertPreference', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
    vi.resetModules()
    localStorage.clear()
  })

  it('預設使用 both，並將有效偏好同步到 singleton 與 storage', async () => {
    const { useRestAlertPreference } = await import('./useRestAlertPreference')
    const first = useRestAlertPreference()
    const second = useRestAlertPreference()

    expect(first.restAlertMode.value).toBe('both')
    first.setRestAlertMode('sound')

    expect(first.restAlertMode.value).toBe('sound')
    expect(second.restAlertMode.value).toBe('sound')
    expect(localStorage.getItem(STORAGE_KEY)).toBe('sound')
  })

  it('載入時接受有效值、拒絕未知 persisted 值', async () => {
    localStorage.setItem(STORAGE_KEY, 'off')
    const valid = await import('./useRestAlertPreference')
    expect(valid.useRestAlertPreference().restAlertMode.value).toBe('off')

    vi.resetModules()
    localStorage.setItem(STORAGE_KEY, 'unknown')
    const invalid = await import('./useRestAlertPreference')
    expect(invalid.useRestAlertPreference().restAlertMode.value).toBe('both')
  })

  it('Storage 被瀏覽器拒絕時仍可在記憶體切換，不中斷訓練流程', async () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new DOMException('Blocked', 'SecurityError')
    })
    const { useRestAlertPreference } = await import('./useRestAlertPreference')
    const preference = useRestAlertPreference()
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('Blocked', 'QuotaExceededError')
    })

    expect(preference.restAlertMode.value).toBe('both')
    expect(() => preference.setRestAlertMode('vibrate')).not.toThrow()
    expect(preference.restAlertMode.value).toBe('vibrate')
  })
})
