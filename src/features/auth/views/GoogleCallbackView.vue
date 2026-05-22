<script setup lang="ts">
const route = useRoute()
const router = useRouter()
const authStore = useAuthStore()
const { googleCallback } = useAuth()

const statusMessage = ref('正在完成 Google 登入…')
const isError = ref(false)
let redirectTimer: ReturnType<typeof setTimeout> | null = null

const scheduleLoginRedirect = () => {
  if (redirectTimer) clearTimeout(redirectTimer)
  redirectTimer = setTimeout(() => {
    void router.replace('/login')
  }, 2000)
}

onMounted(async () => {
  const code = route.query.code as string | undefined
  const state = route.query.state as string | undefined
  const savedState = sessionStorage.getItem('google_oauth_state')

  if (!code || !state) {
    isError.value = true
    statusMessage.value = '缺少必要參數，請重新嘗試登入'
    scheduleLoginRedirect()
    return
  }

  if (!savedState || state !== savedState) {
    isError.value = true
    statusMessage.value = 'OAuth state 驗證失敗，請重新嘗試登入'
    sessionStorage.removeItem('google_oauth_state')
    scheduleLoginRedirect()
    return
  }

  sessionStorage.removeItem('google_oauth_state')

  const data = await googleCallback(code, state)
  if (data) {
    authStore.loginSuccess(data)
    const hasGender = Boolean(data.user.gender?.trim())
    void router.push(hasGender ? '/home' : { name: 'OnboardingIntro' })
  } else {
    isError.value = true
    statusMessage.value = 'Google 登入失敗，請重新嘗試'
    scheduleLoginRedirect()
  }
})

onBeforeUnmount(() => {
  if (redirectTimer) clearTimeout(redirectTimer)
})
</script>

<template>
  <div class="min-h-[60vh] flex flex-col items-center justify-center gap-6">
    <div v-if="!isError" class="flex flex-col items-center gap-4 text-gray-600 dark:text-gray-300">
      <el-icon class="text-5xl animate-spin text-indigo-500">
        <i-ep-loading />
      </el-icon>
      <p class="text-base font-medium">{{ statusMessage }}</p>
    </div>

    <div v-else class="flex flex-col items-center gap-4 text-red-500">
      <el-icon class="text-5xl">
        <i-ep-circle-close />
      </el-icon>
      <p class="text-base font-medium">{{ statusMessage }}</p>
      <p class="text-sm text-gray-400 dark:text-gray-500">即將返回登入頁…</p>
    </div>
  </div>
</template>
