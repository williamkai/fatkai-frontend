<script setup lang="ts">
import type { FormInstance, FormRules } from 'element-plus'
import TurnstileField from '../components/TurnstileField.vue'
import type { RegisterData } from '../types'

const router = useRouter()
const { register, isLoading } = useAuth()

const turnstileToken = ref('')
const turnstileFieldRef = ref<InstanceType<typeof TurnstileField> | null>(null)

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
    { min: 8, message: '密碼長度至少需要 8 個字元', trigger: 'blur' },
    {
      validator: (_rule: unknown, value: string, callback: (e?: Error) => void) => {
        if (!value) return callback()
        if (!/[A-Z]/.test(value)) return callback(new Error('密碼需包含至少一個大寫字母'))
        if (!/[a-z]/.test(value)) return callback(new Error('密碼需包含至少一個小寫字母'))
        if (!/[0-9]/.test(value)) return callback(new Error('密碼需包含至少一個數字'))
        callback()
      },
      trigger: 'blur',
    },
  ],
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

const handleSubmit = async () => {
  if (isLoading.value || !formRef.value) return

  await formRef.value.validate(async (valid) => {
    if (!valid) return

    if (!turnstileToken.value) {
      ElMessage.warning('請先完成人機驗證')
      return
    }

    const submitData: RegisterData = {
      username: registerForm.username,
      email: registerForm.email,
      password: registerForm.password,
      turnstile_token: turnstileToken.value,
    }

    const success = await register(submitData)
    if (success) {
      await ElMessageBox.alert(
        '我們已經發送了一封驗證信到您的電子信箱，請點擊信中的連結來開通您的帳號。',
        '🎉 註冊成功',
        {
          confirmButtonText: '我知道了，前往登入頁',
          type: 'success',
          center: true,
          roundButton: true,
        },
      )
      router.push('/login')
    } else {
      registerForm.password = ''
      registerForm.confirmPassword = ''
      turnstileFieldRef.value?.reset()
    }
  })
}
</script>

<template>
  <div class="min-h-[60vh] flex items-center justify-center py-8">
    <BaseCard class="w-full max-w-md p-8! border-t-4 border-emerald-500">
      <div class="mb-8 text-center">
        <h2
          class="text-2xl sm:text-3xl font-black tracking-tight mb-2 text-gray-900 dark:text-white"
        >
          建立新帳號
        </h2>
        <p class="text-sm text-gray-500 dark:text-gray-400">加入 Kai Studio，開始管理你的生活</p>
      </div>

      <el-form
        ref="formRef"
        :model="registerForm"
        :rules="rules"
        class="space-y-5 app-auth-form"
        @submit.prevent="handleSubmit"
      >
        <div class="space-y-2">
          <label class="text-sm font-bold text-gray-700 dark:text-gray-300 ml-1">帳號</label>
          <el-form-item prop="username" class="mb-0!">
            <el-input
              v-model="registerForm.username"
              size="large"
              placeholder="請輸入欲建立的帳號"
              autocomplete="username"
              class="custom-input app-form-input-auth app-form-input-focus-emerald"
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
              autocomplete="email"
              class="custom-input app-form-input-auth app-form-input-focus-emerald"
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
              placeholder="至少 8 碼，需含大小寫字母與數字"
              show-password
              autocomplete="new-password"
              class="custom-input app-form-input-auth app-form-input-focus-emerald"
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
              autocomplete="new-password"
              class="custom-input app-form-input-auth app-form-input-focus-emerald"
            >
              <template #prefix
                ><el-icon><i-ep-circle-check /></el-icon
              ></template>
            </el-input>
          </el-form-item>
        </div>

        <TurnstileField ref="turnstileFieldRef" v-model="turnstileToken" class="mt-2" />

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
