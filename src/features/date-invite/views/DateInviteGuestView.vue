<script setup lang="ts">
import FinalizedLocationSummary from '../components/FinalizedLocationSummary.vue'
import TimeSlotPicker from '../components/TimeSlotPicker.vue'
import { TIME_PERIOD_LABEL } from '../constants'
import { useDateInviteGuestView } from '../composables/useDateInviteGuestView'
import type { TimeSlot } from '../types'

const route = useRoute()
const token = String(route.params.token)

const { viewData, isLoading, isSubmitting, notFound, submitResponse, submitRsvp } =
  useDateInviteGuestView(token)

const selectedLocationId = ref<number | null>(null)
const selectedTimeSlots = ref<TimeSlot[]>([])

watch(
  viewData,
  (data) => {
    if (!data) return
    selectedLocationId.value = data.selected_location_id
    selectedTimeSlots.value = data.selected_time_slots
  },
  { immediate: true },
)

const isFinalized = computed(() => !!viewData.value?.finalized_date)

async function handleSubmitAttend(): Promise<void> {
  if (!selectedLocationId.value || selectedTimeSlots.value.length === 0) {
    ElMessage.error('請選擇地點與至少一個時段')
    return
  }
  await submitResponse({
    attending: true,
    selected_location_id: selectedLocationId.value,
    selected_time_slots: selectedTimeSlots.value,
  })
}

async function handleDecline(): Promise<void> {
  await submitResponse({ attending: false })
}
</script>

<template>
  <div class="max-w-xl mx-auto space-y-6 pb-10 relative min-h-100">
    <BaseLoading :active="isLoading" />

    <BaseEmptyState
      v-if="notFound"
      title="邀請連結無效"
      description="這個連結可能已經被撤銷，請跟邀請你的人確認"
    />

    <template v-else-if="viewData">
      <BasePageHeader
        :title="viewData.title || '約會邀請'"
        icon="/images/date/date.png"
        layout="center"
      />

      <!-- 定案前：填寫表單 -->
      <BaseCard v-if="viewData.view === 'form' || (viewData.view === 'withdrawn' && !isFinalized)">
        <p v-if="viewData.view === 'withdrawn'" class="text-sm text-orange-500 mb-3">
          你之前已表示不方便，改變心意的話可以重新填寫：
        </p>
        <p class="text-sm text-gray-500 mb-4">
          可選時間區間：{{ viewData.available_start_at?.slice(0, 10) }} ~
          {{ viewData.available_end_at?.slice(0, 10) }}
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
            class="w-full! mr-0! h-auto! py-2"
          >
            <div class="flex items-start gap-3">
              <img
                v-if="loc.location.image_url"
                :src="loc.location.image_url"
                alt=""
                class="h-14 w-14 rounded-lg object-cover border border-gray-200 dark:border-zinc-700 shrink-0"
              />
              <div>
                <p class="font-bold">{{ loc.location.name }}</p>
                <p v-if="loc.location.address" class="text-xs text-gray-400">
                  {{ loc.location.address }}
                </p>
                <p v-if="loc.custom_message" class="text-xs text-gray-500 mt-1">
                  {{ loc.custom_message }}
                </p>
              </div>
            </div>
          </el-radio>
        </el-radio-group>

        <h4 class="font-bold mb-2">選擇可以的日期與時段（可複選）</h4>
        <TimeSlotPicker
          v-model="selectedTimeSlots"
          :available-start-at="viewData.available_start_at || ''"
          :available-end-at="viewData.available_end_at || ''"
        />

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
        <h4 class="font-bold mb-2 text-green-600">你已確認出席</h4>
        <p class="text-lg font-bold text-indigo-600">
          {{ viewData.finalized_date }}
          {{ viewData.finalized_period ? TIME_PERIOD_LABEL[viewData.finalized_period] : '' }}
        </p>
        <FinalizedLocationSummary :location="viewData.finalized_location" />
        <div class="flex justify-end mt-4">
          <el-button :loading="isSubmitting" @click="submitRsvp({ attending: false })">
            我後來不方便了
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
