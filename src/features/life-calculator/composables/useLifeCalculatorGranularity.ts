import type { Ref } from 'vue'

import type { LifeCalculatorGranularity } from '../constants'

const STORAGE_KEY = 'life_calculator_granularity'
const VALID_VALUES: LifeCalculatorGranularity[] = ['week', 'month', 'year']

function readStoredGranularity(): LifeCalculatorGranularity {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (raw && (VALID_VALUES as string[]).includes(raw)) {
      return raw as LifeCalculatorGranularity
    }
  } catch {
    // localStorage 可能因隱私設定不可用，退回預設值
  }
  return 'month'
}

const granularity = ref<LifeCalculatorGranularity>(readStoredGranularity())

export interface UseLifeCalculatorGranularityReturn {
  granularity: Ref<LifeCalculatorGranularity>
  setGranularity: (value: LifeCalculatorGranularity) => void
}

export function useLifeCalculatorGranularity(): UseLifeCalculatorGranularityReturn {
  const setGranularity = (value: LifeCalculatorGranularity): void => {
    granularity.value = value
    try {
      window.localStorage.setItem(STORAGE_KEY, value)
    } catch {
      // 無法持久化時仍允許當次瀏覽繼續使用
    }
  }

  return { granularity, setGranularity }
}
