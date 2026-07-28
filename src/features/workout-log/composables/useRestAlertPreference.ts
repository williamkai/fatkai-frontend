export type RestAlertMode = 'vibrate' | 'sound' | 'both' | 'off'

const STORAGE_KEY = 'workout_rest_alert_mode'
const VALID_MODES: RestAlertMode[] = ['vibrate', 'sound', 'both', 'off']

function readStoredMode(): RestAlertMode {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (raw && VALID_MODES.includes(raw as RestAlertMode)) {
      return raw as RestAlertMode
    }
  } catch {
    // Storage 可能因瀏覽器隱私設定不可用；仍保留記憶體內偏好。
  }
  return 'both'
}

const restAlertMode = ref<RestAlertMode>(readStoredMode())

export interface UseRestAlertPreferenceReturn {
  restAlertMode: Ref<RestAlertMode>
  setRestAlertMode: (mode: RestAlertMode) => void
}

export function useRestAlertPreference(): UseRestAlertPreferenceReturn {
  const setRestAlertMode = (mode: RestAlertMode): void => {
    restAlertMode.value = mode
    try {
      window.localStorage.setItem(STORAGE_KEY, mode)
    } catch {
      // 偏好無法持久化時不應阻斷訓練流程。
    }
  }

  return { restAlertMode, setRestAlertMode }
}
