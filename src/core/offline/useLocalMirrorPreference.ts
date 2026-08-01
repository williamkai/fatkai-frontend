/**
 * 組合 PWA 偵測 + 使用者手動 override，提供各 Cloud-Synced 模組讀寫路徑要看的最終判斷。
 * 這是 Phase 1（本地儲存偏好設定基礎建設）的核心輸出；目前還沒有任何模組消費
 * `shouldUseLocalMirror`——飲食/健身/體態接上本地優先讀取時（Phase 2）才會開始用到。
 */
import { computed, type ComputedRef, type Ref } from 'vue'

import {
  useLocalMirrorPreferenceStore,
  type LocalMirrorPreference,
} from '@/stores/localMirrorPreference'
import { useIsPwaStandalone } from './useIsPwaStandalone'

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
