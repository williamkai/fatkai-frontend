/**
 * 應用程式進入點：建立 Vue 實例、註冊 Pinia（含持久外掛）與 Vue Router，最後掛載至 `#app`。
 */
import { createPinia } from 'pinia'
import piniaPluginPersistedstate from 'pinia-plugin-persistedstate'
import { createApp } from 'vue'
import App from './App.vue'
import './assets/main.css'
import router from './router'

import request from '@/core/http/request'
import { useAuthStore } from '@/stores/auth'

const app = createApp(App)
const pinia = createPinia()

pinia.use(piniaPluginPersistedstate)

app.use(pinia)

// --- 新增：注入 auth 處理邏輯到 HTTP Client ---
const authStore = useAuthStore()
request.setAuthHandlers({
  onRefreshSuccess: () => {
    // 依據下方 auth.ts 的修改，不需再傳遞 payload
    authStore.refreshSuccess()
  },
  onTokenInvalid: () => {
    ElMessage.error('憑證無效，請重新登入')
  },
  onAuthFail: () => {
    authStore.logout()
    window.location.href = '/login?expired=1'
  },
})
// ---------------------------------------------
app.use(router)

app.mount('#app')
