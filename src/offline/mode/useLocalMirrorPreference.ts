/**
 * 組合 PWA 偵測 + 使用者手動 override，提供各 Cloud-Synced 模組讀寫路徑要看的最終判斷。
 * `shouldUseLocalMirror` 已被 `useModuleSyncMode` 消費，供飲食/健身/體態/財務等模組判斷
 * `local_only_forced`/`local_only_by_choice`/`synced` 三態。
 */
import { computed, type ComputedRef, type Ref } from 'vue'

import {
  useLocalMirrorPreferenceStore,
  type LocalMirrorPreference,
} from '@/stores/localMirrorPreference'
import { useIsPwaStandalone } from '@/core/device/useIsPwaStandalone'

export interface UseLocalMirrorPreferenceReturn {
  isPwaStandalone: Ref<boolean>
  preference: Ref<LocalMirrorPreference>
  setPreference: (value: LocalMirrorPreference) => void
  shouldUseLocalMirror: ComputedRef<boolean>
}

export function useLocalMirrorPreference(): UseLocalMirrorPreferenceReturn {
  const { isPwaStandalone } = useIsPwaStandalone()
  const store = useLocalMirrorPreferenceStore()

  const shouldUseLocalMirror = computed<boolean>(() => {
    if (store.preference === 'local') return true
    if (store.preference === 'cloud') return false
    return isPwaStandalone.value
  })

  const preference = computed<LocalMirrorPreference>({
    get: () => store.preference,
    set: (value) => store.setPreference(value),
  })

  return {
    isPwaStandalone,
    preference,
    setPreference: store.setPreference,
    shouldUseLocalMirror,
  }
}
