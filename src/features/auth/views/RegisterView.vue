<script setup lang="ts">
import type { FormInstance, FormRules } from 'element-plus'
import TurnstileField from '../components/TurnstileField.vue'

const { isLoading, registerForm, turnstileToken, submitRegister } = useRegistrationFlow()

const formRef = ref<FormInstance>()
const turnstileFieldRef = ref<InstanceType<typeof TurnstileField> | null>(null)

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
      validator: (_rule, value, callback) => {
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

const handleSubmit = (): void => {
  void submitRegister(formRef.value, () => turnstileFieldRef.value?.reset())
}
</script>

<template>
  <div class="min-h-[60vh] flex items-center justify-center px-4 py-6">
    <BaseCard class="w-full max-w-md p-6! sm:p-8! border-t-4 border-emerald-500">
      <div class="mb-6 sm:mb-8 text-center">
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
        class="space-y-4 sm:space-y-5 app-auth-form"
        @submit.prevent="handleSubmit"
      >
        <div class="space-y-2">
          <label
            for="register-username"
            class="text-sm font-bold text-gray-700 dark:text-gray-300 ml-1"
            >帳號</label
          >
          <el-form-item prop="username" class="mb-0!">
            <el-input
              id="register-username"
              v-model="registerForm.username"
              name="username"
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
          <label
            for="register-email"
            class="text-sm font-bold text-gray-700 dark:text-gray-300 ml-1"
            >電子信箱</label
          >
          <el-form-item prop="email" class="mb-0!">
            <el-input
              id="register-email"
              v-model="registerForm.email"
              name="email"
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
          <label
            for="register-password"
            class="text-sm font-bold text-gray-700 dark:text-gray-300 ml-1"
            >密碼</label
          >
          <el-form-item prop="password" class="mb-0!">
            <el-input
              id="register-password"
              v-model="registerForm.password"
              name="password"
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
          <label
            for="register-confirm-password"
            class="text-sm font-bold text-gray-700 dark:text-gray-300 ml-1"
            >確認密碼</label
          >
          <el-form-item prop="confirmPassword" class="mb-0!">
            <el-input
              id="register-confirm-password"
              v-model="registerForm.confirmPassword"
              name="confirmPassword"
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
          class="w-full rounded-xl! text-lg! font-bold! h-12! mt-4 sm:mt-6 bg-emerald-500! border-emerald-500! hover:bg-emerald-600!"
        >
          {{ isLoading ? '處理中...' : '註冊帳號' }}
        </el-button>
        <div class="text-center mt-3 sm:mt-4">
          <router-link
            to="/resend-verification"
            class="text-sm font-bold text-gray-600 hover:text-gray-700 dark:text-gray-400 transition-colors"
          >
            重寄驗證郵件
          </router-link>
        </div>

        <div class="text-center mt-2 sm:mt-4">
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
