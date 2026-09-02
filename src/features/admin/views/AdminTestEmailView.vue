<script setup lang="ts">
import { useAdminTestEmail } from '../composables/useAdminTestEmail'

const { isSending, lastResult, sendTestEmail } = useAdminTestEmail()

const toEmail = ref('')

const handleSubmit = (): void => {
  void sendTestEmail(toEmail.value)
}
</script>

<template>
  <div class="space-y-6">
    <BasePageHeader
      title="測試信件"
      subtitle="換網域或調整寄件設定後，快速確認 Resend 是否還能正常寄信"
      icon="📮"
      theme="blue"
      layout="center"
    />

    <BaseCard class="max-w-lg mx-auto">
      <el-form label-position="top" @submit.prevent="handleSubmit">
        <el-form-item label="收件信箱">
          <el-input
            v-model="toEmail"
            type="email"
            placeholder="輸入你要收信驗證的信箱"
            :disabled="isSending"
            @keyup.enter="handleSubmit"
          />
        </el-form-item>

        <el-button
          type="primary"
          class="w-full"
          :loading="isSending"
          @click="handleSubmit"
        >
          {{ isSending ? '寄送中...' : '寄送測試信' }}
        </el-button>
      </el-form>

      <div
        v-if="lastResult"
        class="mt-6 rounded-xl border border-green-200 bg-green-50 p-4 text-sm dark:border-green-900/40 dark:bg-green-900/10"
      >
        <p class="font-bold text-green-700 dark:text-green-400">✅ 已成功寄出</p>
        <dl class="mt-2 space-y-1 text-gray-600 dark:text-zinc-300">
          <div class="flex justify-between gap-4">
            <dt class="shrink-0 text-gray-400 dark:text-zinc-500">收件人</dt>
            <dd class="break-all text-right">{{ lastResult.to_email }}</dd>
          </div>
          <div class="flex justify-between gap-4">
            <dt class="shrink-0 text-gray-400 dark:text-zinc-500">寄件人</dt>
            <dd class="break-all text-right">{{ lastResult.from_email }}</dd>
          </div>
          <div class="flex justify-between gap-4">
            <dt class="shrink-0 text-gray-400 dark:text-zinc-500">寄送時間</dt>
            <dd class="text-right">{{ lastResult.sent_at }}</dd>
          </div>
          <div class="flex justify-between gap-4">
            <dt class="shrink-0 text-gray-400 dark:text-zinc-500">Resend 訊息 ID</dt>
            <dd class="break-all text-right font-mono text-xs">
              {{ lastResult.provider_message_id }}
            </dd>
          </div>
        </dl>
        <p class="mt-3 text-xs text-gray-400 dark:text-zinc-500">
          若信箱一直收不到，可拿此訊息 ID 到 Resend Dashboard 查對應寄送紀錄。
        </p>
      </div>
    </BaseCard>
  </div>
</template>
