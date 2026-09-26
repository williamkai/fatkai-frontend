/**
 * 本地鏡像儲存偏好：裝置層級的全域設定（不是每個模組各自一個開關），修正 PWA 偵測誤判用。
 * `auto`（預設）：依 useIsPwaStandalone 偵測結果決定；`local`/`cloud` 是手動 override。
 * 見 docs/local-mirror-sync-design.md 的「manual override setting」決策。
 */
export type LocalMirrorPreference = 'auto' | 'local' | 'cloud'

export const useLocalMirrorPreferenceStore = defineStore(
  'localMirrorPreference',
  () => {
    const preference = ref<LocalMirrorPreference>('auto')
    /** 這台裝置是否已經跑過逐模組同步偏好精靈（見 features/onboarding）；換帳號登入時會重置，
     *  見 offline/storage/localMirrorOwnership.ts。 */
    const hasCompletedSyncPreferenceOnboarding = ref(false)

    const setPreference = (value: LocalMirrorPreference): void => {
      preference.value = value
    }

    const completeSyncPreferenceOnboarding = (): void => {
      hasCompletedSyncPreferenceOnboarding.value = true
    }

    /** 換裝置使用者時呼叫（見 offline/storage/localMirrorOwnership.ts）：換人要回到預設值，重新走一次精靈。 */
    const resetToDefaults = (): void => {
      preference.value = 'auto'
      hasCompletedSyncPreferenceOnboarding.value = false
    }

    return {
      preference,
      hasCompletedSyncPreferenceOnboarding,
      setPreference,
      completeSyncPreferenceOnboarding,
      resetToDefaults,
    }
  },
  {
    persist: {
      pick: ['preference', 'hasCompletedSyncPreferenceOnboarding'],
    },
  },
)
