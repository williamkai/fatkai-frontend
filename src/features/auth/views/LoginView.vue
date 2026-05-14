<script setup lang="ts">
import type { FormInstance, FormRules } from 'element-plus'
import TurnstileField from '../components/TurnstileField.vue'
import type { LoginData } from '../types'

const route = useRoute()
const router = useRouter()
const authStore = useAuthStore()
const { login, googleLogin, isLoading } = useAuth()

const handleGoogleLogin = () => {
  googleLogin()
}

// 與 refresh 失敗、AUTH_TOKEN_INVALID 導向之 ?expired=1 對齊
onMounted(() => {
  if (route.query.expired === '1') {
    ElMessage.warning('登入已過期，請重新登入')
    void router.replace({ path: '/login', query: {} })
  }
})

const formRef = ref<FormInstance>()
const loginForm = reactive({
  username: '',
  password: '',
})

const turnstileToken = ref('')
const turnstileFieldRef = ref<InstanceType<typeof TurnstileField> | null>(null)

type LoginFormFields = Pick<LoginData, 'username' | 'password'>
const rules = reactive<FormRules<LoginFormFields>>({
  username: [{ required: true, message: '請輸入帳號', trigger: 'blur' }],
  password: [{ required: true, message: '請輸入密碼', trigger: 'blur' }],
})

const handleSubmit = async () => {
  if (isLoading.value || !formRef.value) return

  await formRef.value.validate(async (valid) => {
    if (!valid) return

    if (!turnstileToken.value) {
      ElMessage.warning('請先完成人機驗證')
      return
    }

    const payload: LoginData = {
      username: loginForm.username,
      password: loginForm.password,
      turnstile_token: turnstileToken.value,
    }

    const data = await login(payload)
    if (data) {
      authStore.loginSuccess(data)
      const hasGender = Boolean(data.user.gender?.trim())
      void router.push(hasGender ? '/home' : { name: 'OnboardingIntro' })
    } else {
      loginForm.password = ''
      turnstileFieldRef.value?.reset()
    }
  })
}
</script>

<template>
  <div class="min-h-[60vh] flex items-center justify-center">
    <BaseCard class="w-full max-w-md p-8! border-t-4 border-indigo-600">
      <div class="mb-8 text-center">
        <h2
          class="text-2xl sm:text-3xl font-black tracking-tight mb-2 text-gray-900 dark:text-white"
        >
          歡迎回來
        </h2>
        <p class="text-sm text-gray-500 dark:text-gray-400">Kai Studio 個人管理系統</p>
      </div>

      <el-form
        ref="formRef"
        :model="loginForm"
        :rules="rules"
        class="space-y-6 app-auth-form"
        @submit.prevent="handleSubmit"
      >
        <div class="space-y-2">
          <label class="text-sm font-bold text-gray-700 dark:text-gray-300 ml-1">帳號</label>
          <el-form-item prop="username" class="mb-0!">
            <el-input
              v-model="loginForm.username"
              size="large"
              placeholder="請輸入帳號"
              autocomplete="username"
              class="custom-input app-form-input-auth app-form-input-focus-indigo"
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
              autocomplete="current-password"
              class="custom-input app-form-input-auth app-form-input-focus-indigo"
            >
              <template #prefix>
                <el-icon><i-ep-lock /></el-icon>
              </template>
            </el-input>
          </el-form-item>
        </div>

        <TurnstileField
          ref="turnstileFieldRef"
          v-model="turnstileToken"
          size="flexible"
          class="mt-2"
        />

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
            還沒有帳號？點此註冊
          </router-link>
        </div>

        <el-divider class="my-4!"> </el-divider>

        <el-button
          size="large"
          :loading="isLoading"
          class="w-full rounded-xl! h-12! font-bold! border-gray-300! hover:border-gray-400! text-gray-700! dark:text-gray-200! dark:border-gray-600! dark:hover:border-gray-500!"
          @click="handleGoogleLogin"
        >
          <template #default>
            <svg
              v-if="!isLoading"
              class="w-5 h-5 mr-2 flex-shrink-0"
              viewBox="0 0 24 24"
              xmlns="http://www.w3.org/2000/svg"
            >
              <path
                d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                fill="#4285F4"
              />
              <path
                d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                fill="#34A853"
              />
              <path
                d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z"
                fill="#FBBC05"
              />
              <path
                d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                fill="#EA4335"
              />
            </svg>
            使用 Google 登入
          </template>
        </el-button>
      </el-form>
    </BaseCard>
  </div>
</template>
