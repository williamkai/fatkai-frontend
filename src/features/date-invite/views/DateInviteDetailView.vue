<script setup lang="ts">
import GuestStatusTag from '../components/GuestStatusTag.vue'
import DateInviteEditDialog from '../components/DateInviteEditDialog.vue'
import {
  DATE_INVITE_STATUS_LABEL,
  DATE_INVITE_STYLE_LABEL,
  TIME_PERIOD_LABEL,
  TIME_PERIOD_OPTIONS,
} from '../constants'
import { useDateInviteDetail } from '../composables/useDateInviteDetail'
import type { DateInviteTimePeriod, Guest, UpdateInviteData } from '../types'

const route = useRoute()
const router = useRouter()
const inviteId = Number(route.params.id)

function goHome(): void {
  void router.push({ name: 'DateInviteHome' })
}

const { invite, isLoading, isSaving, addGuest, removeGuest, updateInvite, finalizeInvite } =
  useDateInviteDetail(inviteId)
const editDialogVisible = ref(false)

async function handleUpdateInvite(data: UpdateInviteData): Promise<void> {
  const updated = await updateInvite(data)
  if (updated) editDialogVisible.value = false
}

function guestLink(token: string): string {
  return `${window.location.origin}/date-invites/guest/${token}`
}

async function copyGuestLink(token: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(guestLink(token))
    ElMessage.success('連結已複製')
  } catch {
    ElMessage.error('複製失敗，請手動複製')
  }
}

function guestLabel(guest: Guest): string {
  return guest.guest_label || `受邀者 #${guest.id}`
}

function locationName(locationId: number | null | undefined): string {
  if (!locationId || !invite.value) return '未選擇'
  const found = invite.value.locations.find((item) => item.id === locationId)
  return found?.location.name ?? '未知地點'
}

async function handleAddGuest(): Promise<void> {
  try {
    const { value } = await ElMessageBox.prompt(
      '備註是哪位朋友（選填，訪客看不到）',
      '新增受邀者',
      {
        confirmButtonText: '新增',
        cancelButtonText: '取消',
        inputPlaceholder: '例如：小美',
      },
    )
    await addGuest({ guest_label: value || null })
  } catch {
    // 使用者取消，不用處理
  }
}

// ── 定案表單 ──────────────────────────────────────────
const finalizeForm = reactive<{
  locationId: number | null
  date: string | null
  period: DateInviteTimePeriod | null
}>({ locationId: null, date: null, period: null })

function disabledFinalizeDate(date: Date): boolean {
  if (!invite.value) return true
  const start = new Date(invite.value.available_start_at)
  start.setHours(0, 0, 0, 0)
  const end = new Date(invite.value.available_end_at)
  end.setHours(23, 59, 59, 999)
  return date < start || date > end
}

async function handleFinalize(): Promise<void> {
  if (!finalizeForm.locationId || !finalizeForm.date || !finalizeForm.period) {
    ElMessage.error('請選擇地點、日期與時段')
    return
  }
  await finalizeInvite({
    location_id: finalizeForm.locationId,
    finalized_date: finalizeForm.date,
    finalized_period: finalizeForm.period,
  })
}
</script>

<template>
  <div class="space-y-6 pb-10 relative min-h-100">
    <BaseLoading :active="isLoading" />

    <template v-if="invite">
      <el-button link @click="goHome">
        <el-icon class="mr-1"><i-ep-arrow-left /></el-icon>
        返回約會邀請列表
      </el-button>

      <BasePageHeader :title="invite.title" icon="/images/date/date.png">
        <el-tag :type="invite.status === 'finalized' ? 'success' : 'warning'">
          {{ DATE_INVITE_STATUS_LABEL[invite.status] }}
        </el-tag>
        <el-tag type="info" class="ml-2">{{ DATE_INVITE_STYLE_LABEL[invite.style] }}</el-tag>
      </BasePageHeader>

      <BaseCard>
        <div class="flex items-center justify-between gap-3 mb-2">
          <h3 class="font-bold">基本資訊</h3>
          <el-button
            v-if="invite.status === 'open'"
            data-test="edit-invite"
            size="small"
            type="primary"
            plain
            @click="editDialogVisible = true"
          >
            編輯
          </el-button>
        </div>
        <p class="text-sm text-gray-500">
          可赴約區間：{{ invite.available_start_at.slice(0, 10) }} ~
          {{ invite.available_end_at.slice(0, 10) }}
        </p>
        <p class="text-sm text-gray-500">連結有效期限：{{ invite.expires_at.slice(0, 10) }}</p>
        <p v-if="invite.status === 'finalized'" class="text-sm font-bold text-green-600 mt-2">
          已定案：{{ invite.finalized_date }}
          {{ invite.finalized_period ? TIME_PERIOD_LABEL[invite.finalized_period] : '' }}
          @ {{ invite.locations.find((l) => l.is_finalized)?.location.name ?? '未選擇' }}
        </p>
      </BaseCard>

      <BaseCard>
        <h3 class="font-bold mb-3">候選地點</h3>
        <ul class="space-y-2">
          <li
            v-for="loc in invite.locations"
            :key="loc.id"
            class="flex items-start justify-between gap-2 border border-gray-100 dark:border-zinc-700 rounded-lg p-3"
            :class="{ 'border-green-400 bg-green-50 dark:bg-green-900/10': loc.is_finalized }"
          >
            <img
              v-if="loc.location.image_url"
              :src="loc.location.image_url"
              alt=""
              class="h-12 w-12 rounded-lg object-cover border border-gray-200 dark:border-zinc-700 shrink-0"
            />
            <div class="min-w-0 flex-1">
              <p class="font-bold break-words">
                {{ loc.location.name }}
                <el-tag v-if="loc.is_finalized" type="success" size="small" class="ml-2"
                  >定案</el-tag
                >
              </p>
              <p v-if="loc.location.address" class="text-xs text-gray-400 break-words">
                {{ loc.location.address }}
              </p>
              <a
                v-if="loc.location.map_url"
                :href="loc.location.map_url"
                target="_blank"
                rel="noopener noreferrer"
                class="inline-flex items-center gap-1 text-xs text-indigo-500 hover:underline mt-1"
              >
                <el-icon><i-ep-map-location /></el-icon>
                查看地圖
              </a>
              <p v-if="loc.custom_message" class="text-xs text-gray-500 mt-1 break-words">
                {{ loc.custom_message }}
              </p>
            </div>
          </li>
        </ul>
      </BaseCard>

      <BaseCard>
        <div class="flex items-center justify-between mb-3">
          <h3 class="font-bold">受邀者名單</h3>
          <el-button size="small" @click="handleAddGuest">新增受邀者</el-button>
        </div>
        <ul class="divide-y divide-gray-100 dark:divide-zinc-700">
          <li v-for="guest in invite.guests" :key="guest.id" class="py-3">
            <div class="flex items-center justify-between gap-2">
              <div>
                <p class="font-bold">
                  {{ guestLabel(guest) }}
                  <GuestStatusTag :status="guest.status" class="ml-2" />
                </p>
                <p v-if="guest.response" class="text-xs text-gray-500 mt-1">
                  選擇：{{ locationName(guest.response.selected_location_id) }} ／
                  <span v-if="guest.response.selected_time_slots?.length">
                    <span
                      v-for="slot in guest.response.selected_time_slots"
                      :key="slot.date + slot.period"
                    >
                      {{ slot.date }} {{ TIME_PERIOD_LABEL[slot.period] }}；
                    </span>
                  </span>
                  <span v-else>未選時段</span>
                </p>
              </div>
              <div class="flex gap-2 shrink-0">
                <el-button size="small" @click="copyGuestLink(guest.token)">複製連結</el-button>
                <el-button size="small" type="danger" plain @click="removeGuest(guest.id)"
                  >移除</el-button
                >
              </div>
            </div>
          </li>
        </ul>
        <p v-if="invite.guests.length === 0" class="text-sm text-gray-400">還沒有受邀者</p>
      </BaseCard>

      <BaseCard v-if="invite.status === 'open'">
        <h3 class="font-bold mb-3">定案</h3>
        <p class="text-xs text-gray-400 mb-3">綜合大家的回覆，決定最終地點與日期時段</p>
        <el-form label-position="top">
          <el-form-item label="地點">
            <el-radio-group
              :model-value="finalizeForm.locationId ?? undefined"
              @update:model-value="
                (v) => (finalizeForm.locationId = (v as number | undefined) ?? null)
              "
            >
              <el-radio-button v-for="loc in invite.locations" :key="loc.id" :value="loc.id">
                {{ loc.location.name }}
              </el-radio-button>
            </el-radio-group>
          </el-form-item>
          <el-form-item label="日期">
            <el-date-picker
              v-model="finalizeForm.date"
              type="date"
              format="YYYY-MM-DD"
              value-format="YYYY-MM-DD"
              :disabled-date="disabledFinalizeDate"
            />
          </el-form-item>
          <el-form-item label="時段">
            <el-radio-group
              :model-value="finalizeForm.period ?? undefined"
              @update:model-value="
                (v) => (finalizeForm.period = (v as DateInviteTimePeriod | undefined) ?? null)
              "
            >
              <el-radio-button
                v-for="opt in TIME_PERIOD_OPTIONS"
                :key="opt.value"
                :value="opt.value"
              >
                {{ opt.label }}
              </el-radio-button>
            </el-radio-group>
          </el-form-item>
          <el-button type="primary" :loading="isSaving" @click="handleFinalize">送出定案</el-button>
        </el-form>
      </BaseCard>

      <DateInviteEditDialog
        v-if="invite.status === 'open'"
        v-model="editDialogVisible"
        :invite="invite"
        :loading="isSaving"
        @submit="handleUpdateInvite"
      />
    </template>
  </div>
</template>
