// src/main.ts
import { createApp } from 'vue'
import { createPinia } from 'pinia' // 狀態管理
import piniaPluginPersistedstate from 'pinia-plugin-persistedstate'
import App from './App.vue'
import router from './router'
import './assets/main.css'

const app = createApp(App)
const pinia = createPinia()

// 這個插件是為了讓 Pinia 重新整理後資料還在 (類似存 localStorage)
// 你之後會需要，現在先裝起來也無妨，或是先註解掉
// pinia.use(piniaPluginPersistedstate)

pinia.use(piniaPluginPersistedstate)

app.use(pinia)
app.use(router)

app.mount('#app')
