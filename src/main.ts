/**
 * 應用程式進入點：建立 Vue 實例、註冊 Pinia（含持久外掛）、Vue Router 與 Unhead，最後掛載至 `#app`。
 */
import { createPinia } from 'pinia'
import piniaPluginPersistedstate from 'pinia-plugin-persistedstate'
import { createApp } from 'vue'
import { createHead } from '@unhead/vue/client'
import App from './App.vue'
import './assets/main.css'
import router from './router'

import request from '@/core/http/request'
import { unsubscribeBrowserPushOnly } from '@/features/notification/composables/browserPushUnsubscribe'
import { userAPI } from '@/features/user/api'
import {
  applyUserDetailToAuthStore,
  refreshTokenIfSessionDriftedOnUserDetail,
} from '@/features/user/composables/userDetailSession'
import { syncFromUserDetail } from '@/features/user/composables/userPreferencesSession'
import { useAuthStore } from '@/stores/auth'

const app = createApp(App)
const pinia = createPinia()
const head = createHead()

pinia.use(piniaPluginPersistedstate)

app.use(pinia)
app.use(head)

// --- 注入 auth 處理邏輯到 HTTP Client ---
// --- 修正 1：在元件外部使用 Store，必須明確傳入 pinia 實例 ---
const authStore = useAuthStore(pinia)

request.setAuthHandlers({
  onRefreshSuccess: (data) => {
    authStore.refreshSuccess(data.user)
  },
  onAuthFail: async () => {
    try {
      authStore.logout()
      // 被動登出已無有效憑證：只取消瀏覽器端推播訂閱（不打後端，不會拋出，有逾時上限），避免前一位使用者的推播繼續彈到這台裝置
      await unsubscribeBrowserPushOnly()
    } catch (error) {
      console.warn('[bootstrap] 被動登出清理失敗，仍導向登入頁', error)
    } finally {
      // 無論清理是否成功都必須離開受保護頁面
      window.location.href = '/login?expired=1'
    }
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
    // 偏好設定（如飲食搜尋捷徑）一併寫入本地快取，避免其他頁面掛載時還要再打一次 API 才拿得到，
    // 離線／連線不穩時也不會 fallback 回預設值。
    syncFromUserDetail(response.data)
  } catch (error) {
    // 暫時性失敗保留持久化 session；HTTP 攔截器會處理認證失效並清除 session。
    console.warn('[bootstrap] 同步持久化 session 失敗，保留目前快取', error)
  }
}

app.use(router)
app.mount('#app')

// 背景同步，不擋首次渲染：路由守衛只需要 isLoggedIn／hasModule 等同步值（來自 persisted 快取）即可判斷，
// 不需要等這支 API。若快取的角色／模組跟伺服器有落差，會在這支 API 回來後才更新，短暫窗口內不影響資料存取
// 安全性（每支 API 仍各自經過 request.ts 的驗證與 401 處理）。
void syncPersistedSession()
