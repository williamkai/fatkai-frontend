<script setup lang="ts">
defineProps<{
  /** 教練 Module 的申請狀態；null 代表尚未載入 */
  status: string | null
  isApplying: boolean
}>()

const emit = defineEmits<{
  (e: 'apply'): void
}>()
</script>

<template>
  <BaseCard data-test="coach-apply-card">
    <div class="space-y-3 text-center">
      <p class="font-bold dark:text-white">成為教練</p>
      <p class="text-sm text-gray-600 dark:text-gray-300">
        開通「教練工具模組」後，就能邀請學員、安排課表並查看學員的訓練紀錄。
      </p>
      <p v-if="status === 'pending'" class="text-sm text-orange-500">
        申請審核中，核准後重新整理頁面即可使用。
      </p>
      <p v-else-if="status === 'rejected'" class="text-sm text-red-500">
        先前的申請未通過，可重新申請。
      </p>
      <el-button
        v-if="status !== 'pending'"
        type="primary"
        round
        data-test="coach-apply"
        :loading="isApplying"
        :disabled="status === null"
        @click="emit('apply')"
      >
        申請教練工具模組
      </el-button>
    </div>
  </BaseCard>
</template>
