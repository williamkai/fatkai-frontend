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
import { userAPI } from '@/features/user/api'
import {
  applyUserDetailToAuthStore,
  refreshTokenIfSessionDriftedOnUserDetail,
} from '@/features/user/composables/userDetailSession'
import { useAuthStore } from '@/stores/auth'

const app = createApp(App)
const pinia = createPinia()

pinia.use(piniaPluginPersistedstate)

app.use(pinia)

// --- 新增：注入 auth 處理邏輯到 HTTP Client ---
const authStore = useAuthStore()
request.setAuthHandlers({
  onRefreshSuccess: (data) => {
    authStore.refreshSuccess(data.user)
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

/**
 * 將持久化的 UI session 與 Cookie 對應的最新使用者資料同步。
 * 暫時性連線／服務失敗時保留快取；認證失效則由 HTTP 攔截器清除 session 並導向登入。
 */
async function syncPersistedSession(): Promise<void> {
  if (!authStore.isLoggedIn) return
  try {
    const response = await userAPI.getMe()
    if (!response.result || !response.data) {
      console.warn(
        '[bootstrap] 無法同步持久化 session，保留目前快取',
        response.message ?? response.code ?? 'API 回傳失敗',
      )
      return
    }

    await refreshTokenIfSessionDriftedOnUserDetail(response.data)
    applyUserDetailToAuthStore(response.data)
  } catch (error) {
    // 暫時性失敗保留持久化 session；HTTP 攔截器會處理認證失效並清除 session。
    console.warn('[bootstrap] 同步持久化 session 失敗，保留目前快取', error)
  }
}

async function bootstrap(): Promise<void> {
  await syncPersistedSession()

  app.use(router)
  app.mount('#app')
}

void bootstrap()
