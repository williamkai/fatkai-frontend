<script setup lang="ts">
import { toTpeCalendarDateYmd } from '@/core/utils/date'
import CuteResponseSummary from '../components/CuteResponseSummary.vue'
import CuteStepCard from '../components/CuteStepCard.vue'
import FinalizedLocationSummary from '../components/FinalizedLocationSummary.vue'
import GuestLocationOption from '../components/GuestLocationOption.vue'
import TimeSlotPicker from '../components/TimeSlotPicker.vue'
import { CUTE_CARD_CLASS, TIME_PERIOD_LABEL } from '../constants'
import { useDateInviteGuestView } from '../composables/useDateInviteGuestView'
import {
  findCuteStep,
  hasCuteStep,
  mainCuteSteps,
  parseCuteStyleExtra,
} from '../utils/cuteStyleExtra'
import type { TimeSlot } from '../types'
import { consumeGuestToken } from '../utils/guestToken'

// token 來自 URL fragment（#tk=），讀完即清除；缺少 token 視同連結無效
const token = consumeGuestToken()

const {
  viewData,
  isLoading,
  isSubmitting,
  notFound,
  unavailableReason,
  loadFailed,
  fetchView,
  submitResponse,
  submitAttend,
  submitRsvp,
} = useDateInviteGuestView(token)

const selectedLocationId = ref<number | null>(null)
const selectedTimeSlots = ref<TimeSlot[]>([])
const guestMessage = ref('')
const cuteStep = ref(0)
// summary：已填寫過，先看總覽；wizard：對話式流程；quick_edit：略過對話，直接改地點/時段
const cuteMode = ref<'summary' | 'wizard' | 'quick_edit'>('wizard')

watch(
  viewData,
  (data) => {
    if (!data) return
    selectedLocationId.value = data.selected_location_id
    selectedTimeSlots.value = data.selected_time_slots
    guestMessage.value = data.message ?? ''
    cuteStep.value = 0
    cuteMode.value = data.selected_location_id !== null ? 'summary' : 'wizard'
  },
  { immediate: true },
)

const isFinalized = computed(() => !!viewData.value?.finalized_date)

// ── cute 風格：對話式分步流程；後端不驗證 style_extra，解析失敗就退回一般表單 ──
// step 是座標：主流程 0,1,2,...；step 0 的拒絕入口可跳進負數的挽留分支，答應固定跳回 step 1。
const cuteExtra = computed(() => parseCuteStyleExtra(viewData.value?.style_extra ?? null))
const cuteSteps = computed(() => cuteExtra.value?.steps ?? [])
const currentCuteStep = computed(() => findCuteStep(cuteSteps.value, cuteStep.value))
const cuteMainSteps = computed(() => mainCuteSteps(cuteSteps.value))
/** 目前在主流程裡的第幾個（用於進度點）；在挽留分支時為 null，不顯示進度 */
const cuteMainStepIndex = computed(() => {
  const index = cuteMainSteps.value.findIndex((s) => s.step === cuteStep.value)
  return index === -1 ? null : index
})
const isFormLikeView = computed(
  () =>
    viewData.value?.view === 'form' || (viewData.value?.view === 'withdrawn' && !isFinalized.value),
)
const isCuteForm = computed(() => !!cuteExtra.value && isFormLikeView.value)
const selectedLocation = computed(
  () => viewData.value?.locations.find((loc) => loc.id === selectedLocationId.value) ?? null,
)
/** 流程裡「選地點」步驟設定的補充問題；quick_edit 略過對話步驟時也要沿用同一個問題 */
const selectLocationNotePrompt = computed(
  () => cuteMainSteps.value.find((s) => s.action === 'select_location')?.note_prompt ?? null,
)
const canAdvanceCuteStep = computed(() => {
  const step = currentCuteStep.value
  if (!step) return false
  if (step.action === 'select_location') return selectedLocationId.value !== null
  if (step.action === 'select_time') return selectedTimeSlots.value.length > 0
  return true
})

function goNextCuteStep(): void {
  cuteStep.value += 1
}

function goPrevCuteStep(): void {
  cuteStep.value -= 1
}

/** step 0 按下拒絕；有設定挽留分支才進去，沒設定就直接送出真拒絕（向下相容） */
function handleDeclineAttempt(): void {
  if (hasCuteStep(cuteSteps.value, -1)) {
    cuteStep.value = -1
  } else {
    void handleDecline()
  }
}

/** 挽留分支裡再按一次拒絕；到了 is_final_decline 或已無更負的 step 就真的送出 */
function handleDeclineGuardDecline(): void {
  const current = currentCuteStep.value
  if (!current) return
  const nextStep = current.step - 1
  if (current.is_final_decline || !hasCuteStep(cuteSteps.value, nextStep)) {
    void handleDecline()
  } else {
    cuteStep.value = nextStep
  }
}

/** 挽留分支裡答應繼續看下去；step 0 已經看過了，固定回到 step 1 */
function handleDeclineGuardAccept(): void {
  cuteStep.value = 1
}

function restartCuteWizard(): void {
  cuteStep.value = 0
  cuteMode.value = 'wizard'
}

function startCuteQuickEdit(): void {
  cuteMode.value = 'quick_edit'
}

function cancelCuteQuickEdit(): void {
  cuteMode.value = 'summary'
}

async function handleSubmitAttend(): Promise<void> {
  await submitAttend({
    locationId: selectedLocationId.value,
    timeSlots: selectedTimeSlots.value,
    message: guestMessage.value.trim() || null,
  })
}

async function handleDecline(): Promise<void> {
  await submitResponse({ attending: false, message: guestMessage.value.trim() || null })
}
</script>

<template>
  <div class="max-w-xl mx-auto space-y-6 pb-10 relative min-h-100">
    <BaseLoading :active="isLoading" />

    <BaseEmptyState
      v-if="notFound"
      title="邀請連結無效或已過期"
      description="這個連結可能已被撤銷，或因活動結束超過 30 天而過期，請跟邀請你的人確認"
    />

    <BaseEmptyState
      v-else-if="unavailableReason === 'host_disabled'"
      title="這份邀請暫時無法使用"
      description="主辦人帳號已停用，請跟邀請你的人確認"
      action-label="重新載入"
      @action="fetchView"
    />

    <BaseEmptyState
      v-else-if="unavailableReason === 'maintenance'"
      title="功能維護中"
      description="邀請功能暫時無法使用，請稍後再試"
      action-label="重新載入"
      @action="fetchView"
    />

    <BaseEmptyState
      v-else-if="loadFailed && !viewData && !isLoading"
      title="載入失敗"
      description="暫時無法取得邀請內容，請檢查網路後重試"
      action-label="重新載入"
      @action="fetchView"
    />

    <template v-else-if="viewData">
      <BasePageHeader
        :title="viewData.title || '約會邀請'"
        icon="/images/date/date.png"
        layout="center"
        theme="indigo"
      />

      <!-- 定案前：cute 風格對話式表單 -->
      <BaseCard v-if="isCuteForm">
        <p v-if="viewData.view === 'withdrawn'" class="text-sm text-orange-500 mb-3">
          你之前已表示不方便，改變心意的話可以重新填寫：
        </p>

        <!-- 已填寫過：先看總覽，選擇重新跑一次流程或直接編輯 -->
        <CuteResponseSummary
          v-if="cuteMode === 'summary'"
          :location="selectedLocation"
          :time-slots="selectedTimeSlots"
          :message="guestMessage || null"
          :is-submitting="isSubmitting"
          @restart="restartCuteWizard"
          @edit="startCuteQuickEdit"
          @decline="handleDecline"
        />

        <!-- 直接編輯地點/時段，略過對話步驟 -->
        <div v-else-if="cuteMode === 'quick_edit'" :class="CUTE_CARD_CLASS">
          <h4 class="font-bold mb-2 text-pink-700 dark:text-pink-200">選擇地點</h4>
          <el-radio-group
            :model-value="selectedLocationId ?? undefined"
            class="flex flex-col gap-2 w-full mb-4"
            @update:model-value="(v) => (selectedLocationId = (v as number | undefined) ?? null)"
          >
            <el-radio
              v-for="loc in viewData.locations"
              :key="loc.id"
              :value="loc.id"
              border
              class="w-full! mr-0! h-auto! items-start! py-2"
            >
              <GuestLocationOption :option="loc" />
            </el-radio>
          </el-radio-group>

          <template v-if="selectLocationNotePrompt">
            <h4 class="font-bold mb-2 text-pink-700 dark:text-pink-200">
              {{ selectLocationNotePrompt }}
            </h4>
            <el-input
              v-model="guestMessage"
              type="textarea"
              :rows="2"
              maxlength="500"
              placeholder="想跟我們說的話（選填）"
              class="mb-4"
            />
          </template>

          <h4 class="font-bold mb-2 text-pink-700 dark:text-pink-200">
            選擇可以的日期與時段（可複選）
          </h4>
          <TimeSlotPicker
            v-model="selectedTimeSlots"
            :available-start-at="viewData.available_start_at || ''"
            :available-end-at="viewData.available_end_at || ''"
          />

          <div class="flex justify-end gap-3 mt-6">
            <el-button :disabled="isSubmitting" @click="cancelCuteQuickEdit">取消</el-button>
            <el-button type="primary" :loading="isSubmitting" @click="handleSubmitAttend">
              儲存
            </el-button>
          </div>
        </div>

        <!-- 對話式分步流程（含拒絕挽留分支，step < 0） -->
        <CuteStepCard
          v-else-if="currentCuteStep"
          :step="currentCuteStep"
          :step-index="cuteMainStepIndex"
          :total-steps="cuteMainSteps.length"
        >
          <el-radio-group
            v-if="currentCuteStep.action === 'select_location'"
            :model-value="selectedLocationId ?? undefined"
            class="flex flex-col gap-2 w-full"
            @update:model-value="(v) => (selectedLocationId = (v as number | undefined) ?? null)"
          >
            <el-radio
              v-for="loc in viewData.locations"
              :key="loc.id"
              :value="loc.id"
              border
              class="w-full! mr-0! h-auto! items-start! py-2"
            >
              <GuestLocationOption :option="loc" />
            </el-radio>
          </el-radio-group>

          <TimeSlotPicker
            v-else-if="currentCuteStep.action === 'select_time'"
            v-model="selectedTimeSlots"
            :available-start-at="viewData.available_start_at || ''"
            :available-end-at="viewData.available_end_at || ''"
          />

          <template
            v-if="currentCuteStep.action === 'select_location' && currentCuteStep.note_prompt"
          >
            <p class="text-sm font-bold text-pink-700 dark:text-pink-200 mt-3 mb-1">
              {{ currentCuteStep.note_prompt }}
            </p>
            <el-input
              v-model="guestMessage"
              type="textarea"
              :rows="2"
              maxlength="500"
              placeholder="想跟我們說的話（選填）"
            />
          </template>

          <!-- 拒絕挽留分支：只有答應／再拒絕一次兩個選項 -->
          <div v-if="currentCuteStep.step < 0" class="flex flex-col gap-2 mt-5">
            <el-button type="primary" @click="handleDeclineGuardAccept">
              {{ currentCuteStep.accept_label || '好吧，那就再看看' }}
            </el-button>
            <el-button link :disabled="isSubmitting" @click="handleDeclineGuardDecline">
              {{ currentCuteStep.decline_label || '忍痛拒絕' }}
            </el-button>
          </div>

          <!-- 主流程 -->
          <div v-else class="flex items-center justify-between mt-5">
            <el-button
              v-if="currentCuteStep.step > 0"
              link
              :disabled="isSubmitting"
              @click="goPrevCuteStep"
            >
              上一步
            </el-button>
            <span v-else />
            <div class="flex gap-2">
              <el-button
                v-if="currentCuteStep.step === 0"
                link
                :disabled="isSubmitting"
                @click="handleDeclineAttempt"
              >
                忍痛拒絕
              </el-button>
              <el-button
                v-if="currentCuteStep.action !== 'end'"
                type="primary"
                :disabled="!canAdvanceCuteStep"
                @click="goNextCuteStep"
              >
                下一步
              </el-button>
              <el-button v-else type="primary" :loading="isSubmitting" @click="handleSubmitAttend">
                送出
              </el-button>
            </div>
          </div>
        </CuteStepCard>
      </BaseCard>

      <!-- 定案前：一般表單 -->
      <BaseCard
        v-else-if="viewData.view === 'form' || (viewData.view === 'withdrawn' && !isFinalized)"
      >
        <p v-if="viewData.view === 'withdrawn'" class="text-sm text-orange-500 mb-3">
          你之前已表示不方便，改變心意的話可以重新填寫：
        </p>
        <p class="text-sm text-gray-500 mb-4">
          可選時間區間：{{ toTpeCalendarDateYmd(viewData.available_start_at || '') }} ~
          {{ toTpeCalendarDateYmd(viewData.available_end_at || '') }}
        </p>

        <h4 class="font-bold mb-2">選擇地點</h4>
        <el-radio-group
          :model-value="selectedLocationId ?? undefined"
          class="flex flex-col gap-2 w-full mb-4"
          @update:model-value="(v) => (selectedLocationId = (v as number | undefined) ?? null)"
        >
          <el-radio
            v-for="loc in viewData.locations"
            :key="loc.id"
            :value="loc.id"
            border
            class="w-full! mr-0! h-auto! items-start! py-2"
          >
            <GuestLocationOption :option="loc" />
          </el-radio>
        </el-radio-group>

        <h4 class="font-bold mb-2">選擇可以的日期與時段（可複選）</h4>
        <TimeSlotPicker
          v-model="selectedTimeSlots"
          :available-start-at="viewData.available_start_at || ''"
          :available-end-at="viewData.available_end_at || ''"
        />

        <h4 class="font-bold mb-2 mt-4">留言／建議（選填）</h4>
        <el-input v-model="guestMessage" type="textarea" :rows="2" maxlength="500" />

        <div class="flex justify-end gap-3 mt-6">
          <el-button :disabled="isSubmitting" @click="handleDecline">這次不方便</el-button>
          <el-button type="primary" :loading="isSubmitting" @click="handleSubmitAttend"
            >送出</el-button
          >
        </div>
      </BaseCard>

      <!-- 已定案，等這位訪客回應要不要來 -->
      <BaseCard v-else-if="viewData.view === 'finalized_rsvp'">
        <h4 class="font-bold mb-2">已經定案囉！</h4>
        <p class="text-lg font-bold text-indigo-600">
          {{ viewData.finalized_date }}
          {{ viewData.finalized_period ? TIME_PERIOD_LABEL[viewData.finalized_period] : '' }}
        </p>
        <FinalizedLocationSummary :location="viewData.finalized_location" />
        <p class="text-sm text-gray-500 mt-4">這跟你原本選的不太一樣，要不要來？</p>
        <div class="flex justify-end gap-3 mt-4">
          <el-button :disabled="isSubmitting" @click="submitRsvp({ attending: false })"
            >不去了</el-button
          >
          <el-button
            type="primary"
            :loading="isSubmitting"
            @click="submitRsvp({ attending: true })"
          >
            我要去
          </el-button>
        </div>
      </BaseCard>

      <!-- 已確認出席 -->
      <BaseCard v-else-if="viewData.view === 'finalized_confirmed'">
        <h4 class="font-bold mb-2 text-green-600">到時候見啦！</h4>
        <p class="text-lg font-bold text-indigo-600">
          {{ viewData.finalized_date }}
          {{ viewData.finalized_period ? TIME_PERIOD_LABEL[viewData.finalized_period] : '' }}
        </p>
        <FinalizedLocationSummary :location="viewData.finalized_location" />
        <div class="flex justify-end mt-4">
          <el-button :loading="isSubmitting" @click="submitRsvp({ attending: false })">
            啊，我不能去了
          </el-button>
        </div>
      </BaseCard>

      <!-- 定案後撤回 -->
      <BaseCard v-else-if="viewData.view === 'withdrawn' && isFinalized">
        <h4 class="font-bold mb-2 text-orange-500">你已表示不參加</h4>
        <p class="text-sm text-gray-500">改變心意的話還可以重新確認：</p>
        <div class="flex justify-end mt-4">
          <el-button
            type="primary"
            :loading="isSubmitting"
            @click="submitRsvp({ attending: true })"
          >
            我要去
          </el-button>
        </div>
      </BaseCard>

      <!-- 過期 -->
      <BaseEmptyState
        v-else-if="viewData.view === 'expired'"
        title="邀請已過期"
        description="這個邀請的回覆時間已經結束了"
      />

      <!-- 歷史紀錄（唯讀） -->
      <BaseCard v-else-if="viewData.view === 'trip_recap'">
        <h4 class="font-bold mb-2">行程紀錄</h4>
        <p class="text-lg font-bold text-indigo-600">
          {{ viewData.finalized_date }}
          {{ viewData.finalized_period ? TIME_PERIOD_LABEL[viewData.finalized_period] : '' }}
        </p>
        <FinalizedLocationSummary :location="viewData.finalized_location" />
      </BaseCard>
    </template>
  </div>
</template>
