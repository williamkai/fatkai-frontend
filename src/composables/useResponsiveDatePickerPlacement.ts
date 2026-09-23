import type { ComputedRef } from 'vue'

import { useMediaQuery } from '@/core/device/useMediaQuery'

const MOBILE_MEDIA_QUERY = '(max-width: 767px)'

export interface DatePickerPopperOptions {
  modifiers: Array<{
    name: string
    options: Record<string, unknown>
  }>
}

export interface UseResponsiveDatePickerPlacementReturn {
  pickerPlacement: ComputedRef<'bottom' | 'bottom-start'>
  pickerPopperOptions: DatePickerPopperOptions
}

const PICKER_POPPER_OPTIONS: DatePickerPopperOptions = {
  modifiers: [
    { name: 'offset', options: { offset: [0, 8] } },
    { name: 'preventOverflow', options: { padding: 8 } },
  ],
}

/** 隱形 el-date-picker 觸發器：依螢幕寬度調整 popper placement */
export function useResponsiveDatePickerPlacement(): UseResponsiveDatePickerPlacementReturn {
  const isMobile = useMediaQuery(MOBILE_MEDIA_QUERY)
  const pickerPlacement = computed(() => (isMobile.value ? 'bottom' : 'bottom-start'))

  return { pickerPlacement, pickerPopperOptions: PICKER_POPPER_OPTIONS }
}
