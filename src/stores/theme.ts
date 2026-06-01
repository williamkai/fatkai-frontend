export const useThemeStore = defineStore(
  'theme',
  () => {
    const theme = ref<string>('light')
    const isDark = computed(() => theme.value === 'dark')
    const toggleTheme = () => {
      theme.value = theme.value === 'light' ? 'dark' : 'light'
    }

    const applyTheme = (newTheme: string) => {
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
    },
  },
)
