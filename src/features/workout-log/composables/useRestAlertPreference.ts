export type RestAlertMode = 'vibrate' | 'sound' | 'both' | 'off'

const STORAGE_KEY = 'workout_rest_alert_mode'
const VALID_MODES: RestAlertMode[] = ['vibrate', 'sound', 'both', 'off']

function readStoredMode(): RestAlertMode {
  const raw = localStorage.getItem(STORAGE_KEY)
  if (raw && VALID_MODES.includes(raw as RestAlertMode)) {
    return raw as RestAlertMode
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
    localStorage.setItem(STORAGE_KEY, mode)
  }

  return { restAlertMode, setRestAlertMode }
}
