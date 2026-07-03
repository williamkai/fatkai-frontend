import type { ComputedRef } from 'vue'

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

/** 隱形 el-date-picker 觸發器：依螢幕寬度調整 popper placement */
export function useResponsiveDatePickerPlacement(): UseResponsiveDatePickerPlacementReturn {
  const isMobile = ref(false)
  let mediaQueryList: MediaQueryList | null = null

  const updateIsMobile = (): void => {
    if (mediaQueryList) {
      isMobile.value = mediaQueryList.matches
    }
  }

  onMounted(() => {
    mediaQueryList = window.matchMedia(MOBILE_MEDIA_QUERY)
    updateIsMobile()
    mediaQueryList.addEventListener('change', updateIsMobile)
  })

  onUnmounted(() => {
    mediaQueryList?.removeEventListener('change', updateIsMobile)
  })

  const pickerPlacement = computed(() => (isMobile.value ? 'bottom' : 'bottom-start'))

  const pickerPopperOptions: DatePickerPopperOptions = {
    modifiers: [
      { name: 'offset', options: { offset: [0, 8] } },
      { name: 'preventOverflow', options: { padding: 8 } },
    ],
  }

  return { pickerPlacement, pickerPopperOptions }
}
