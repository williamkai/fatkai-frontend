<script setup lang="ts">
import { formatDateLocal, toTpeCalendarDateYmd, todayTpeYmd } from '@/core/utils/date'
import GuestStatusTag from '../components/GuestStatusTag.vue'
import DateInviteEditDialog from '../components/DateInviteEditDialog.vue'
import FinalizedLocationImageDialog from '../components/FinalizedLocationImageDialog.vue'
import InviteLocationsCard from '../components/InviteLocationsCard.vue'
import {
  DATE_INVITE_STATUS_LABEL,
  DATE_INVITE_STYLE_LABEL,
  TIME_PERIOD_LABEL,
  TIME_PERIOD_OPTIONS,
} from '../constants'
import { useDateInviteDetail } from '../composables/useDateInviteDetail'
import { useDateInviteEditor } from '../composables/useDateInviteEditor'
import type {
  DateInviteTimePeriod,
  Guest,
  UpdateFinalizedLocationData,
  UpdateInviteData,
} from '../types'
import { canRemoveGuest } from '../utils/guestRules'

const route = useRoute()
const router = useRouter()
const inviteId = Number(route.params.id)

function goHome(): void {
  void router.push({ name: 'DateInviteHome' })
}

const {
  invite,
  isLoading,
  isSaving,
  loadFailed,
  fetchInvite,
  addGuest,
  removeGuest,
  updateInvite,
  updateInviteLocations,
  addInviteLocation,
  removeInviteLocation,
  submitFinalize,
  updateFinalizedLocationImage,
  copyGuestLink,
} = useDateInviteDetail(inviteId)
// 候選地點的「新增」用同一支地點庫清單（跟建立任務時的下拉選項共用邏輯）
const { locationOptions } = useDateInviteEditor()
const editDialogVisible = ref(false)
const imageDialogVisible = ref(false)
const finalizedLocation = computed(
  () => invite.value?.locations.find((item) => item.is_finalized)?.location ?? null,
)

async function handleUpdateInvite(data: UpdateInviteData): Promise<void> {
  const updated = await updateInvite(data)
  if (updated) editDialogVisible.value = false
}

async function handleUpdateFinalizedImage(data: UpdateFinalizedLocationData): Promise<void> {
  if (await updateFinalizedLocationImage(data)) imageDialogVisible.value = false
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
  const startYmd = toTpeCalendarDateYmd(invite.value.available_start_at)
  const endYmd = toTpeCalendarDateYmd(invite.value.available_end_at)
  const selectedYmd = formatDateLocal(date)
  // 後端：定案日不可早於（台北）今天
  return (
    !startYmd ||
    !endYmd ||
    selectedYmd < startYmd ||
    selectedYmd > endYmd ||
    selectedYmd < todayTpeYmd()
  )
}

async function handleFinalize(): Promise<void> {
  await submitFinalize({
    locationId: finalizeForm.locationId,
    date: finalizeForm.date,
    period: finalizeForm.period,
  })
}
</script>

<template>
  <div class="space-y-6 pb-10 relative min-h-100">
    <BaseLoading :active="isLoading" />

    <template v-if="!invite && loadFailed && !isLoading">
      <el-button link @click="goHome">
        <el-icon class="mr-1"><i-ep-arrow-left /></el-icon>
        返回約會邀請列表
      </el-button>
      <BaseEmptyState
        title="載入失敗"
        description="無法取得這個邀請的內容，請檢查網路後重試"
        action-label="重新載入"
        @action="fetchInvite"
      />
    </template>

    <template v-else-if="invite">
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
          可赴約區間：{{ toTpeCalendarDateYmd(invite.available_start_at) }} ~
          {{ toTpeCalendarDateYmd(invite.available_end_at) }}
        </p>
        <p class="text-sm text-gray-500">
          連結有效期限：{{ toTpeCalendarDateYmd(invite.expires_at) }}
        </p>
        <p v-if="invite.status === 'finalized'" class="text-sm font-bold text-green-600 mt-2">
          已定案：{{ invite.finalized_date }}
          {{ invite.finalized_period ? TIME_PERIOD_LABEL[invite.finalized_period] : '' }}
          @ {{ finalizedLocation?.name ?? '未選擇' }}
        </p>
        <!-- 圖片連結失效時修正定案快照；不動地點庫，只影響這份邀請與訪客頁 -->
        <div v-if="invite.status === 'finalized' && finalizedLocation" class="mt-3">
          <img
            v-if="finalizedLocation.image_url"
            :src="finalizedLocation.image_url"
            alt=""
            referrerpolicy="no-referrer"
            class="h-14 w-14 rounded-lg object-cover border border-gray-200 dark:border-zinc-700 mb-2"
          />
          <el-button
            data-test="edit-finalized-image"
            size="small"
            type="primary"
            plain
            @click="imageDialogVisible = true"
          >
            修改定案地點圖片
          </el-button>
        </div>
      </BaseCard>

      <InviteLocationsCard
        :locations="invite.locations"
        :location-options="locationOptions"
        :editable="invite.status === 'open'"
        :is-saving="isSaving"
        :on-save="updateInviteLocations"
        :on-add="addInviteLocation"
        :on-remove="removeInviteLocation"
      />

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
                <p
                  v-if="guest.response?.message"
                  class="text-xs text-gray-500 mt-1 whitespace-pre-line"
                >
                  留言：{{ guest.response.message }}
                </p>
              </div>
              <div class="flex gap-2 shrink-0">
                <el-button size="small" @click="copyGuestLink(guest.token)">複製連結</el-button>
                <el-button
                  size="small"
                  type="danger"
                  plain
                  :disabled="!canRemoveGuest(invite.status, guest.status)"
                  :title="
                    canRemoveGuest(invite.status, guest.status)
                      ? undefined
                      : '定案後不可移除已回覆或已確認的受邀者'
                  "
                  @click="removeGuest(guest.id)"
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

      <FinalizedLocationImageDialog
        v-if="invite.status === 'finalized'"
        v-model="imageDialogVisible"
        :location="finalizedLocation"
        :loading="isSaving"
        @submit="handleUpdateFinalizedImage"
      />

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
