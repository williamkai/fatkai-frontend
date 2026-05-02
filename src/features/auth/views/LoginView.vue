<script setup lang="ts">
import type { FormInstance, FormRules } from 'element-plus'
import TurnstileField from '../components/TurnstileField.vue'
import type { LoginData } from '../types'

const route = useRoute()
const router = useRouter()
const authStore = useAuthStore()
const { login, isLoading } = useAuth()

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
      router.push('/home')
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
        <h2 class="text-2xl sm:text-3xl font-black tracking-tight mb-2 text-gray-900 dark:text-white">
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
      </el-form>
    </BaseCard>
  </div>
</template>
