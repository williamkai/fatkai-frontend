<script setup lang="ts">
import type { FormInstance } from 'element-plus'
import { createRegistrationRules } from '../utils/registrationRules'
import TurnstileField from '../components/TurnstileField.vue'

const { isLoading, registerForm, turnstileToken, submitRegister } = useRegistrationFlow()

const formRef = ref<FormInstance>()
const turnstileFieldRef = ref<InstanceType<typeof TurnstileField> | null>(null)

const rules = createRegistrationRules()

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
        <p class="mt-2 text-xs text-gray-400 dark:text-gray-500">
          送出後我們會寄驗證信到你的信箱，點擊信中連結後再設定登入密碼。
        </p>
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
              :maxlength="50"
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
              :maxlength="100"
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
