<script setup lang="ts">
import BaseCard from '@/components/Base/BaseCard.vue' // 使用 BaseCard
import { useAuthStore } from '@/stores/auth'
import { Lock, User } from '@element-plus/icons-vue' // 引入 Icon
import { ElMessage } from 'element-plus'
import { reactive, ref, watchEffect } from 'vue'
import { useRouter } from 'vue-router'
import { authAPI } from '../api'
import type { LoginData } from '../types'

const router = useRouter()
const authStore = useAuthStore()

const loginForm = reactive<LoginData>({
  username: '',
  password: '',
})

const isLoading = ref(false)

// 監聽登入狀態
watchEffect(() => {
  if (authStore.user) {
    router.replace('/food-items')
  }
})

const handleSubmit = async () => {
  if (!loginForm.username || !loginForm.password) {
    ElMessage.warning('請輸入完整的帳號與密碼')
    return
  }

  isLoading.value = true

  try {
    const apiResponse = await authAPI.login(loginForm)
    if (apiResponse.result) {
      authStore.loginSuccess(apiResponse.data)
      ElMessage.success('登入成功！')
    } else {
      ElMessage.error(apiResponse.message || '登入失敗')
    }
  } catch (err) {
    loginForm.password = ''
    console.error('Login error:', err)
  } finally {
    isLoading.value = false
  }
}
</script>

<template>
  <div class="min-h-[60vh] flex items-center justify-center">
    <BaseCard class="w-full max-w-md p-8! border-t-4 border-indigo-600">
      <div class="mb-8 text-center">
        <h2 class="text-3xl font-black tracking-tight mb-2 text-gray-900 dark:text-white">
          歡迎回來
        </h2>
        <p class="text-sm text-gray-500 dark:text-gray-400">Kai Studio 個人管理系統</p>
      </div>

      <div class="space-y-6">
        <div class="space-y-2">
          <label class="text-sm font-bold text-gray-700 dark:text-gray-300 ml-1">帳號</label>
          <el-input
            v-model="loginForm.username"
            size="large"
            placeholder="請輸入帳號"
            :prefix-icon="User"
            class="custom-input"
          />
        </div>

        <div class="space-y-2">
          <label class="text-sm font-bold text-gray-700 dark:text-gray-300 ml-1">密碼</label>
          <el-input
            v-model="loginForm.password"
            type="password"
            size="large"
            placeholder="••••••••"
            show-password
            :prefix-icon="Lock"
            class="custom-input"
            @keyup.enter="handleSubmit"
          />
        </div>

        <el-button
          type="primary"
          size="large"
          :loading="isLoading"
          class="w-full !rounded-xl !text-lg !font-bold !h-12 mt-4 !bg-indigo-600 !border-indigo-600 hover:!bg-indigo-700"
          @click="handleSubmit"
        >
          {{ isLoading ? '驗證中...' : '立即登入' }}
        </el-button>
      </div>
    </BaseCard>
  </div>
</template>

<style scoped>
/* 稍微調整 Element Plus Input 的樣式以符合設計 */
:deep(.el-input__wrapper) {
  border-radius: 0.75rem; /* rounded-xl */
  padding-left: 1rem;
}
:deep(.el-input__wrapper.is-focus) {
  box-shadow: 0 0 0 1px #4f46e5 inset !important; /* indigo-600 */
}
</style>
