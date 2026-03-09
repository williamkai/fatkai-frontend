// src/stores/theme.ts
import { defineStore } from 'pinia'
import { ref, watch } from 'vue'

export const useThemeStore = defineStore(
  'theme',
  () => {
    // 1. State: 只需要一個變數
    const theme = ref<string>('light')

    // 2. Action: 切換邏輯
    const toggleTheme = () => {
      theme.value = theme.value === 'light' ? 'dark' : 'light'
    }

    // 3. 私有函式: 真正去改 DOM 的苦工 (不一定要 export 出去)
    const applyTheme = (newTheme: string) => {
      const html = document.documentElement
      html.classList.remove('light', 'dark')
      html.classList.add(newTheme)
    }

    // 4. 監聽器: 當 theme 改變 (不管是透過 toggle 還是從 localStorage 讀回來)
    // immediate: true 代表「一初始化就先執行一次」，這樣重整網頁時才會馬上套用
    watch(
      theme,
      (newVal) => {
        applyTheme(newVal)
      },
      { immediate: true },
    )

    return {
      theme,
      toggleTheme,
    }
  },
  {
    // ★★★ 關鍵！開啟持久化 ★★★
    // 這行會自動幫你做 localStorage.setItem 和 getItem
    persist: true,
  },
)
