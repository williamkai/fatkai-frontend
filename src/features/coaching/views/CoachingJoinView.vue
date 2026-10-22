<script setup lang="ts">
import { useCoachingJoin } from '../composables/useCoachingJoin'
import { consumeJoinToken } from '@/core/utils/joinToken'

// token 來自 URL fragment（#tk=），讀完即清除並暫存於 sessionStorage；缺少 token 視同連結無效
const token = consumeJoinToken()

const router = useRouter()
const authStore = useAuthStore()

const {
  preview,
  accepted,
  isLoading,
  isAccepting,
  notFound,
  isOwnInvitation,
  loadFailed,
  fetchPreview,
  accept,
} = useCoachingJoin(token)

const agreed = ref(false)

onMounted(() => {
  // 未登入時只引導登入；登入後 redirectAfterAuthLogin 會依暫存 token 導回此頁
  if (authStore.isLoggedIn) void fetchPreview()
})

const coachName = computed(() => preview.value?.coach.nickname || '這位教練')

const goLogin = (): void => {
  void router.push('/login')
}
const goWorkoutLog = (): void => {
  void router.push('/workout-log')
}
const goCoaching = (): void => {
  void router.push('/coaching')
}
</script>

<template>
  <div class="max-w-xl mx-auto space-y-6 pb-10 px-4 pt-6 relative min-h-100">
    <BaseLoading :active="isLoading" />

    <BasePageHeader
      title="教練邀請"
      subtitle="COACHING INVITATION"
      icon="/images/workout-log/WorkoutLog.png"
      theme="orange"
      layout="center"
    />

    <BaseEmptyState
      v-if="token === null || notFound"
      title="邀請連結無效"
      description="這個連結可能已被撤銷、過期或已被使用，請跟邀請你的教練重新索取"
    />

    <BaseEmptyState
      v-else-if="isOwnInvitation"
      title="這是你自己發出的邀請"
      description="邀請連結要交給學員，由學員登入後接受；你無法接受自己發出的邀請"
      action-label="回到我的教練"
      @action="goCoaching"
    />

    <BaseCard v-else-if="!authStore.isLoggedIn">
      <div class="space-y-4 text-center">
        <p class="text-sm text-gray-600 dark:text-gray-300">
          請先登入或註冊，登入後會回到這裡繼續處理邀請。
        </p>
        <el-button type="primary" round data-test="join-login" @click="goLogin">前往登入</el-button>
      </div>
    </BaseCard>

    <BaseEmptyState
      v-else-if="loadFailed && !preview && !isLoading"
      title="載入失敗"
      description="暫時無法取得邀請內容，請檢查網路後重試"
      action-label="重新載入"
      @action="fetchPreview"
    />

    <BaseCard v-else-if="accepted">
      <div class="space-y-4 text-center">
        <p class="font-bold text-lg dark:text-white">已成為 {{ coachName }} 的學員</p>
        <p class="text-sm text-gray-600 dark:text-gray-300">
          教練安排課表後，可在訓練頁用「教練課表」匯入。
        </p>
        <div class="flex justify-center gap-3">
          <el-button type="primary" round data-test="join-workout" @click="goWorkoutLog">
            前往訓練頁
          </el-button>
          <el-button round data-test="join-coaching" @click="goCoaching">我的教練</el-button>
        </div>
      </div>
    </BaseCard>

    <BaseCard v-else-if="preview">
      <div class="space-y-5">
        <p class="text-center text-base dark:text-white">
          <span class="font-bold">{{ coachName }}</span> 邀請你成為學員
        </p>

        <div>
          <p class="text-sm font-bold mb-2 dark:text-white">接受前請確認：</p>
          <ul class="list-disc pl-5 space-y-1.5 text-sm text-gray-600 dark:text-gray-300">
            <li v-for="item in preview.consent_items" :key="item">{{ item }}</li>
          </ul>
        </div>

        <div class="flex justify-center">
          <el-checkbox v-model="agreed" data-test="join-agree">我已閱讀並同意以上內容</el-checkbox>
        </div>

        <el-button
          type="primary"
          round
          class="w-full"
          data-test="join-accept"
          :disabled="!agreed"
          :loading="isAccepting"
          @click="accept"
        >
          接受邀請
        </el-button>
      </div>
    </BaseCard>
  </div>
</template>
