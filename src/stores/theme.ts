import type { PiniaPluginContext } from 'pinia'

export type AppTheme = 'light' | 'dark'

export const useThemeStore = defineStore(
  'theme',
  () => {
    const theme = ref<AppTheme>('light')
    const isDark = computed(() => theme.value === 'dark')
    const toggleTheme = (): void => {
      theme.value = theme.value === 'light' ? 'dark' : 'light'
    }

    const applyTheme = (newTheme: AppTheme): void => {
      const html = document.documentElement
      html.classList.remove('light', 'dark')
      html.classList.add(newTheme)
    }

    watch(
      theme,
      (newVal) => {
        applyTheme(newVal)
      },
      { immediate: true },
    )

    return {
      theme,
      isDark,
      toggleTheme,
    }
  },
  {
    persist: {
      pick: ['theme'],
      afterHydrate: (ctx: PiniaPluginContext) => {
        const store = ctx.store as ReturnType<typeof useThemeStore>
        if (store.theme !== 'light' && store.theme !== 'dark') {
          store.theme = 'light'
        }
      },
    },
  },
)
