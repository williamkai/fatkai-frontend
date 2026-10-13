<script setup lang="ts">
import type { FormInstance } from 'element-plus'
import { createSetPasswordRules } from '../utils/registrationRules'

const { status, message, isSubmitting, countdown, form, submit } = useCompleteRegistration()

const formRef = ref<FormInstance>()
const rules = createSetPasswordRules(() => form.password)

const handleSubmit = (): void => {
  void submit(formRef.value)
}
</script>

<template>
  <div class="min-h-[60vh] flex items-center justify-center px-4 py-6">
    <BaseCard
      class="w-full max-w-md p-6! sm:p-8! border-t-4 text-center transition-colors duration-500"
      :class="{
        'border-blue-500': status === 'form',
        'border-emerald-500': status === 'success',
        'border-red-500': status === 'invalid-link' || status === 'rejected',
      }"
    >
      <div v-if="status === 'form'" class="text-left">
        <div class="mb-6 text-center">
          <h2 class="text-2xl font-black text-gray-900 dark:text-white mb-2">設定登入密碼</h2>
          <p class="text-sm text-gray-500 dark:text-gray-400">
            信箱驗證完成後，請設定你的登入密碼來開通帳號。
          </p>
        </div>

        <el-form
          ref="formRef"
          :model="form"
          :rules="rules"
          class="space-y-4 app-auth-form"
          @submit.prevent="handleSubmit"
        >
          <div class="space-y-2">
            <label
              for="complete-password"
              class="text-sm font-bold text-gray-700 dark:text-gray-300 ml-1"
              >密碼</label
            >
            <el-form-item prop="password" class="mb-0!">
              <el-input
                id="complete-password"
                v-model="form.password"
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
              for="complete-confirm-password"
              class="text-sm font-bold text-gray-700 dark:text-gray-300 ml-1"
              >確認密碼</label
            >
            <el-form-item prop="confirmPassword" class="mb-0!">
              <el-input
                id="complete-confirm-password"
                v-model="form.confirmPassword"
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

          <p v-if="message" data-test="submit-error" class="text-sm text-red-500 font-bold">
            {{ message }}
          </p>

          <el-button
            type="primary"
            size="large"
            native-type="submit"
            :loading="isSubmitting"
            class="w-full rounded-xl! text-lg! font-bold! h-12! mt-2 bg-emerald-500! border-emerald-500! hover:bg-emerald-600!"
          >
            {{ isSubmitting ? '處理中...' : '完成註冊' }}
          </el-button>
        </el-form>
      </div>

      <div v-else-if="status === 'success'" class="flex flex-col items-center py-6">
        <div
          class="w-16 h-16 bg-emerald-100 text-emerald-500 rounded-full flex items-center justify-center mb-4"
        >
          <el-icon class="text-3xl"><i-ep-check /></el-icon>
        </div>
        <h2 class="text-2xl font-black text-gray-900 dark:text-white mb-2">註冊完成！</h2>
        <p class="text-sm text-gray-600 dark:text-gray-400 mb-6">
          密碼已設定，請用剛才的帳號與密碼登入。
        </p>

        <router-link
          to="/login"
          class="w-full block py-3 px-4 bg-emerald-500 text-white font-bold rounded-xl hover:bg-emerald-600 transition-colors"
        >
          立即前往登入 ({{ countdown }}s)
        </router-link>
      </div>

      <div v-else class="flex flex-col items-center py-6">
        <div
          class="w-16 h-16 bg-red-100 text-red-500 rounded-full flex items-center justify-center mb-4"
        >
          <el-icon class="text-3xl"><i-ep-close /></el-icon>
        </div>
        <h2 class="text-2xl font-black text-gray-900 dark:text-white mb-2">
          {{ status === 'rejected' ? '無法完成註冊' : '驗證連結無效' }}
        </h2>
        <p class="text-sm text-red-500 mb-6 font-bold">{{ message }}</p>

        <div class="w-full space-y-3">
          <router-link
            v-if="status === 'invalid-link'"
            to="/resend-verification"
            class="w-full block py-3 px-4 bg-gray-800 text-white font-bold rounded-xl hover:bg-gray-900 dark:bg-gray-100 dark:text-gray-900 dark:hover:bg-white transition-colors"
          >
            重新發送驗證信
          </router-link>
          <router-link
            to="/login"
            class="w-full block py-3 px-4 bg-gray-100 text-gray-600 font-bold rounded-xl hover:bg-gray-200 dark:bg-zinc-800 dark:text-gray-300 dark:hover:bg-zinc-700 transition-colors"
          >
            返回登入頁
          </router-link>
        </div>
      </div>
    </BaseCard>
  </div>
</template>
