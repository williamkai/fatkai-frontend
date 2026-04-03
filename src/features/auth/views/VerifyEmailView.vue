<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { authAPI } from '../api'

const route = useRoute()
const router = useRouter()

const status = ref<'loading' | 'success' | 'error'>('loading')
const message = ref('正在驗證您的信箱，請稍候...')
const countdown = ref(5)
let timer: ReturnType<typeof setInterval> | null = null

const startCountdown = () => {
  timer = setInterval(() => {
    countdown.value--
    if (countdown.value <= 0) {
      clearInterval(timer!)
      router.push('/login')
    }
  }, 1000)
}

const verifyToken = async () => {
  const token = route.query.token as string

  if (!token) {
    status.value = 'error'
    message.value = '無效的驗證連結：缺少驗證碼'
    return
  }

  try {
    const res = await authAPI.verifyEmail({ token })
    if (res.result) {
      status.value = 'success'
      message.value = res.data?.message || '驗證成功，請至登入頁面登入'
      startCountdown()
    } else {
      status.value = 'error'
      message.value = res.message || '驗證失敗，連結可能已過期'
    }
  } catch (error) {
    status.value = 'error'
    // 將 error 斷言為我們預期的 axios 錯誤結構
    const err = error as { response?: { data?: { message?: string } } }
    message.value = err.response?.data?.message || '伺服器發生錯誤，請稍後再試'
  }
}

onMounted(() => {
  verifyToken()
})
</script>

<template>
  <div class="min-h-[60vh] flex items-center justify-center py-8">
    <BaseCard
      class="w-full max-w-md p-8! border-t-4 text-center transition-colors duration-500"
      :class="{
        'border-blue-500': status === 'loading',
        'border-emerald-500': status === 'success',
        'border-red-500': status === 'error',
      }"
    >
      <div v-if="status === 'loading'" class="flex flex-col items-center py-6">
        <div
          class="animate-spin h-12 w-12 border-4 border-blue-500 border-t-transparent rounded-full mb-4"
        />
        <h2 class="text-xl font-bold text-gray-800 dark:text-gray-200">驗證中</h2>
        <p class="text-sm text-gray-500 mt-2">{{ message }}</p>
      </div>

      <div v-else-if="status === 'success'" class="flex flex-col items-center py-6">
        <div
          class="w-16 h-16 bg-emerald-100 text-emerald-500 rounded-full flex items-center justify-center mb-4"
        >
          <el-icon class="text-3xl"><i-ep-check /></el-icon>
        </div>
        <h2 class="text-2xl font-black text-gray-900 dark:text-white mb-2">驗證成功！</h2>
        <p class="text-sm text-gray-600 dark:text-gray-400 mb-6">{{ message }}</p>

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
        <h2 class="text-2xl font-black text-gray-900 dark:text-white mb-2">驗證失敗</h2>
        <p class="text-sm text-red-500 mb-6 font-bold">{{ message }}</p>

        <div class="w-full space-y-3">
          <router-link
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
