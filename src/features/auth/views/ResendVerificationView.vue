<script setup lang="ts">
import type { FormInstance, FormRules } from 'element-plus'
import TurnstileField from '../components/TurnstileField.vue'

const { resendVerification, isLoading } = useAuth()
const formRef = ref<FormInstance>()

const turnstileToken = ref('')
const turnstileFieldRef = ref<InstanceType<typeof TurnstileField> | null>(null)

const form = reactive({ email: '' })
const rules = reactive<FormRules>({
  email: [
    { required: true, message: '請輸入電子信箱', trigger: 'blur' },
    { type: 'email', message: '請輸入有效的 Email 格式', trigger: ['blur', 'change'] },
  ],
})

const isSent = ref(false)

const handleSubmit = async () => {
  if (isLoading.value || !formRef.value) return

  await formRef.value.validate(async (valid) => {
    if (!valid) return

    if (!turnstileToken.value) {
      ElMessage.warning('請先完成人機驗證')
      return
    }

    const success = await resendVerification({
      email: form.email,
      turnstile_token: turnstileToken.value,
    })
    if (success) {
      isSent.value = true
    } else {
      turnstileFieldRef.value?.reset()
    }
  })
}
</script>

<template>
  <div class="min-h-[60vh] flex items-center justify-center py-8">
    <BaseCard class="w-full max-w-md p-8! border-t-4 border-amber-500">
      <div class="mb-8 text-center">
        <h2 class="text-3xl font-black tracking-tight mb-2 text-gray-900 dark:text-white">
          重發驗證信
        </h2>
        <p class="text-sm text-gray-500 dark:text-gray-400">請輸入您註冊時使用的電子信箱</p>
      </div>

      <div v-if="isSent" class="text-center space-y-6">
        <div
          class="p-4 bg-amber-50 dark:bg-amber-900/20 text-amber-600 dark:text-amber-400 rounded-xl text-sm font-bold"
        >
          如果該信箱已註冊且尚未驗證，我們已經發送了一封新的驗證信給您。請檢查您的收件匣與垃圾郵件夾。
        </div>
        <router-link
          to="/login"
          class="w-full block py-3 px-4 bg-amber-500 text-white font-bold rounded-xl hover:bg-amber-600 transition-colors"
        >
          返回登入頁
        </router-link>
      </div>

      <el-form
        v-else
        ref="formRef"
        :model="form"
        :rules="rules"
        class="space-y-6 app-auth-form"
        @submit.prevent="handleSubmit"
      >
        <div class="space-y-2">
          <label class="text-sm font-bold text-gray-700 dark:text-gray-300 ml-1">電子信箱</label>
          <el-form-item prop="email" class="mb-0!">
            <el-input
              v-model="form.email"
              size="large"
              placeholder="example@email.com"
              class="custom-input app-form-input-auth app-form-input-focus-amber"
            >
              <template #prefix
                ><el-icon><i-ep-message /></el-icon
              ></template>
            </el-input>
          </el-form-item>
        </div>

        <TurnstileField
          ref="turnstileFieldRef"
          v-model="turnstileToken"
          size="compact"
          class="mt-2"
        />

        <el-button
          type="primary"
          size="large"
          native-type="submit"
          :loading="isLoading"
          class="w-full rounded-xl! text-lg! font-bold! h-12! mt-4 bg-amber-500! border-amber-500! hover:bg-amber-600!"
        >
          {{ isLoading ? '發送中...' : '送出' }}
        </el-button>

        <div class="text-center mt-4">
          <router-link
            to="/register"
            class="text-sm font-bold text-gray-500 hover:text-gray-700 dark:text-gray-400 transition-colors"
          >
            尚未註冊？立即建立帳號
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
