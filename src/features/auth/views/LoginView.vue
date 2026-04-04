<script setup lang="ts">
import type { FormInstance, FormRules } from 'element-plus'
import { authAPI } from '../api'
import type { LoginData } from '../types'

const router = useRouter()
const authStore = useAuthStore()

const formRef = ref<FormInstance>()
const loginForm = reactive<LoginData>({
  username: '',
  password: '',
})

const rules = reactive<FormRules<LoginData>>({
  username: [{ required: true, message: '請輸入帳號', trigger: 'blur' }],
  password: [{ required: true, message: '請輸入密碼', trigger: 'blur' }],
})

const isLoading = ref(false)

const handleSubmit = async () => {
  if (isLoading.value || !formRef.value) return

  await formRef.value.validate(async (valid) => {
    if (!valid) return

    isLoading.value = true

    try {
      const apiResponse = await authAPI.login(loginForm)
      if (apiResponse.result) {
        authStore.loginSuccess(apiResponse.data)
        ElMessage.success('登入成功！')
        router.push('/home')
      } else {
        ElMessage.error(apiResponse.message || '登入失敗')
      }
    } catch (err) {
      loginForm.password = ''
      console.error('Login error:', err)
    } finally {
      isLoading.value = false
    }
  })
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

      <el-form
        ref="formRef"
        :model="loginForm"
        :rules="rules"
        class="space-y-6"
        @submit.prevent="handleSubmit"
      >
        <div class="space-y-2">
          <label class="text-sm font-bold text-gray-700 dark:text-gray-300 ml-1">帳號</label>
          <el-form-item prop="username" class="mb-0!">
            <el-input
              v-model="loginForm.username"
              size="large"
              placeholder="請輸入帳號"
              class="custom-input"
            >
              <template #prefix>
                <el-icon><i-ep-user /></el-icon>
              </template>
            </el-input>
          </el-form-item>
        </div>

        <div class="space-y-2">
          <label class="text-sm font-bold text-gray-700 dark:text-gray-300 ml-1">密碼</label>
          <el-form-item prop="password" class="mb-0!">
            <el-input
              v-model="loginForm.password"
              type="password"
              size="large"
              placeholder="••••••••"
              show-password
              class="custom-input"
            >
              <template #prefix>
                <el-icon><i-ep-lock /></el-icon>
              </template>
            </el-input>
          </el-form-item>
        </div>

        <el-button
          type="primary"
          size="large"
          native-type="submit"
          :loading="isLoading"
          class="w-full rounded-xl! text-lg! font-bold! h-12! mt-4 bg-indigo-600! border-indigo-600! hover:bg-indigo-700!"
        >
          {{ isLoading ? '驗證中...' : '立即登入' }}
        </el-button>
        <div class="text-center mt-4">
          <router-link
            to="/register"
            class="text-sm font-bold text-indigo-600 hover:text-indigo-700 dark:text-indigo-400 transition-colors"
          >
            還沒有賬號？點此註冊
          </router-link>
        </div>
      </el-form>
    </BaseCard>
  </div>
</template>

<style scoped>
:deep(.el-input__wrapper) {
  border-radius: 0.75rem;
  padding-left: 1rem;
}
:deep(.el-input__wrapper.is-focus) {
  box-shadow: 0 0 0 1px #4f46e5 inset !important;
}
/* 隱藏 el-form-item 預設的 margin-bottom，讓 Tailwind 的 space-y-6 生效 */
:deep(.el-form-item) {
  margin-bottom: 0;
}
/* 讓驗證錯誤的紅字有適當的間距 */
:deep(.el-form-item__error) {
  padding-top: 4px;
  position: static;
}
</style>
