<script setup lang="ts">
import { ElMessage, ElMessageBox } from 'element-plus'
import { authAPI } from '../api'
// 假設你有定義 RegisterData，若無請在 ../types 中補上
import type { RegisterData } from '../types'
import type { FormInstance, FormRules } from 'element-plus'
const router = useRouter()

const formRef = ref<FormInstance>()
// 這裡多加一個 confirmPassword 用於前端驗證，送出 API 時再濾掉
const registerForm = reactive({
  username: '',
  email: '',
  password: '',
  confirmPassword: '',
})

// 自訂密碼二次確認驗證規則
const rules = reactive<FormRules>({
  username: [{ required: true, message: '請輸入帳號', trigger: 'blur' }],
  email: [
    { required: true, message: '請輸入 Email', trigger: 'blur' },
    { type: 'email', message: '請輸入有效的 Email 格式', trigger: ['blur', 'change'] },
  ],
  password: [
    { required: true, message: '請輸入密碼', trigger: 'blur' },
    { min: 6, message: '密碼長度至少需要 6 個字元', trigger: 'blur' },
  ],
  // 👉 改變在這裡：直接使用 Inline 寫法，TS 會自動推導所有參數型別！
  confirmPassword: [
    {
      required: true,
      trigger: 'blur',
      validator: (rule, value, callback) => {
        if (value === '') {
          callback(new Error('請再次輸入密碼'))
        } else if (value !== registerForm.password) {
          callback(new Error('兩次輸入的密碼不一致！'))
        } else {
          callback()
        }
      },
    },
  ],
})
const isLoading = ref(false)

const handleSubmit = async () => {
  if (isLoading.value || !formRef.value) return

  await formRef.value.validate(async (valid) => {
    if (!valid) return

    isLoading.value = true

    try {
      // 整理要送出的資料，去除 confirmPassword
      const submitData: RegisterData = {
        username: registerForm.username,
        email: registerForm.email,
        password: registerForm.password,
      }

      const apiResponse = await authAPI.register(submitData)
      if (apiResponse.result) {
        await ElMessageBox.alert(
          '我們已經發送了一封驗證信到您的電子信箱，請點擊信中的連結來開通您的帳號。',
          '🎉 註冊成功',
          {
            confirmButtonText: '我知道了，前往登入頁',
            type: 'success',
            center: true,
            roundButton: true, // 讓按鈕圓角，配合你的 UI 風格
          },
        )
        router.push('/login')
      } else {
        ElMessage.error(apiResponse.message || '註冊失敗')
      }
    } catch (err) {
      registerForm.password = ''
      registerForm.confirmPassword = ''
      console.error('Register error:', err)
    } finally {
      isLoading.value = false
    }
  })
}
</script>

<template>
  <div class="min-h-[60vh] flex items-center justify-center py-8">
    <BaseCard class="w-full max-w-md p-8! border-t-4 border-emerald-500">
      <div class="mb-8 text-center">
        <h2 class="text-3xl font-black tracking-tight mb-2 text-gray-900 dark:text-white">
          建立新帳號
        </h2>
        <p class="text-sm text-gray-500 dark:text-gray-400">加入 Kai Studio，開始管理你的生活</p>
      </div>

      <el-form
        ref="formRef"
        :model="registerForm"
        :rules="rules"
        class="space-y-5"
        @submit.prevent="handleSubmit"
      >
        <div class="space-y-2">
          <label class="text-sm font-bold text-gray-700 dark:text-gray-300 ml-1">帳號</label>
          <el-form-item prop="username" class="mb-0!">
            <el-input
              v-model="registerForm.username"
              size="large"
              placeholder="請輸入欲建立的帳號"
              class="custom-input"
            >
              <template #prefix
                ><el-icon><i-ep-user /></el-icon
              ></template>
            </el-input>
          </el-form-item>
        </div>

        <div class="space-y-2">
          <label class="text-sm font-bold text-gray-700 dark:text-gray-300 ml-1">電子信箱</label>
          <el-form-item prop="email" class="mb-0!">
            <el-input
              v-model="registerForm.email"
              size="large"
              placeholder="example@email.com"
              class="custom-input"
            >
              <template #prefix
                ><el-icon><i-ep-message /></el-icon
              ></template>
            </el-input>
          </el-form-item>
        </div>

        <div class="space-y-2">
          <label class="text-sm font-bold text-gray-700 dark:text-gray-300 ml-1">密碼</label>
          <el-form-item prop="password" class="mb-0!">
            <el-input
              v-model="registerForm.password"
              type="password"
              size="large"
              placeholder="請設定至少 6 碼密碼"
              show-password
              class="custom-input"
            >
              <template #prefix
                ><el-icon><i-ep-lock /></el-icon
              ></template>
            </el-input>
          </el-form-item>
        </div>

        <div class="space-y-2">
          <label class="text-sm font-bold text-gray-700 dark:text-gray-300 ml-1">確認密碼</label>
          <el-form-item prop="confirmPassword" class="mb-0!">
            <el-input
              v-model="registerForm.confirmPassword"
              type="password"
              size="large"
              placeholder="請再次輸入密碼"
              show-password
              class="custom-input"
            >
              <template #prefix
                ><el-icon><i-ep-circle-check /></el-icon
              ></template>
            </el-input>
          </el-form-item>
        </div>

        <el-button
          type="primary"
          size="large"
          native-type="submit"
          :loading="isLoading"
          class="w-full rounded-xl! text-lg! font-bold! h-12! mt-6 bg-emerald-500! border-emerald-500! hover:bg-emerald-600!"
        >
          {{ isLoading ? '處理中...' : '註冊帳號' }}
        </el-button>
        <div class="text-center mt-4">
          <router-link
            to="/resend-verification"
            class="text-sm font-bold text-gray-600 hover:text-gray-700 dark:text-gray-400 transition-colors"
          >
            重寄驗證郵件
          </router-link>
        </div>

        <div class="text-center mt-4">
          <router-link
            to="/login"
            class="text-sm font-bold text-indigo-600 hover:text-indigo-700 dark:text-indigo-400 transition-colors"
          >
            返回登入介面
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
  box-shadow: 0 0 0 1px #10b981 inset !important; /* Tailwind emerald-500 */
}
:deep(.el-form-item) {
  margin-bottom: 0;
}
:deep(.el-form-item__error) {
  padding-top: 4px;
  position: static;
}
</style>
