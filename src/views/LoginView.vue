<script setup lang="ts">
import { reactive, ref, watchEffect } from 'vue'
import { useRouter } from 'vue-router'
import { useAuthStore } from '@/stores/auth'
import { authAPI, type LoginData } from '@/api/auth'
import AppInput from '@/components/Base/AppInput.vue'

const router = useRouter()
const authStore = useAuthStore()

const loginForm = reactive<LoginData>({
  username: '',
  password: '',
})

const isLoading = ref(false)

// 監聽登入狀態，登入成功自動跳轉
watchEffect(() => {
  if (authStore.user) {
    const target = '/food-items'
    router.replace(target)
  }
})

const handleSubmit = async () => {
  if (!loginForm.username || !loginForm.password) {
    ElMessage.warning('請輸入完整的帳號與密碼')
    return
  }

  isLoading.value = true

  try {
    // ★★★ 修正點：不要再寫 { data: apiResponse } 了 ★★★
    // 現在 authAPI.login 直接回傳後端的 JSON (ApiResponse)
    const apiResponse = await authAPI.login(loginForm)

    // 這樣 apiResponse 就是 { result: true, data: { ... } }
    if (apiResponse.result) {
      authStore.loginSuccess(apiResponse.data)
      ElMessage.success('登入成功！')
    } else {
      ElMessage.error(apiResponse.message || '登入失敗')
    }
  } catch (err) {
    loginForm.password = ''
    console.error('登入流程終止:', err)
  } finally {
    isLoading.value = false
  }
}
</script>

<template>
  <div
    class="max-w-md mx-auto mt-20 p-8 bg-white rounded-3xl shadow-xl border border-gray-100 dark:bg-zinc-800 dark:border-zinc-700 transition-colors"
  >
    <div class="mb-8 text-center">
      <h2 class="text-3xl font-black tracking-tight mb-2 text-gray-900 dark:text-white">
        歡迎回來
      </h2>
      <p class="text-sm text-gray-500 dark:text-gray-400">Kai Studio 個人飲食健身紀錄系統</p>
    </div>

    <div class="space-y-6">
      <div class="space-y-2">
        <label class="text-sm font-bold text-gray-700 dark:text-gray-300 ml-1">帳號</label>
        <AppInput
          v-model="loginForm.username"
          size="large"
          placeholder="請輸入帳號"
          clearable
          class="!text-lg"
        >
          <template #prefix>
            <span class="text-gray-400">👤</span>
          </template>
        </AppInput>
      </div>

      <div class="space-y-2">
        <label class="text-sm font-bold text-gray-700 dark:text-gray-300 ml-1">密碼</label>
        <el-input
          v-model="loginForm.password"
          type="password"
          size="large"
          placeholder="••••••••"
          show-password
          @keyup.enter="handleSubmit"
        >
          <template #prefix>
            <span class="text-gray-400">🔒</span>
          </template>
        </el-input>
      </div>

      <el-button
        type="primary"
        size="large"
        :loading="isLoading"
        class="w-full !rounded-xl !text-lg !font-bold !h-12 mt-4"
        @click="handleSubmit"
      >
        {{ isLoading ? '驗證中...' : '立即登入' }}
      </el-button>
    </div>
  </div>
</template>
