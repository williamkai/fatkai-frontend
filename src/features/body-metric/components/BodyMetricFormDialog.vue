<script setup lang="ts">
import { useResponsiveDatePickerPlacement } from '@/composables/useResponsiveDatePickerPlacement'
import { BODY_METRIC_INPUT } from '@/config/inputPrecision'
import type { ProfileSnapshotRecord } from '@/offline/storage/db'
import { formatDateLocal } from '@/core/utils/date'

import { ActivityLevel } from '@/features/body-metric/types'
import { calculateOfflineBmr } from '../offline/bmrCalculator'
import type { BodyMetricItem, CreateBodyMetricData, UpdateBodyMetricData } from '../types'

const { pickerPlacement, pickerPopperOptions } = useResponsiveDatePickerPlacement()

const props = withDefaults(
  defineProps<{
    modelValue: boolean
    editData?: BodyMetricItem | null
    defaultDate?: string
    loading?: boolean
    /** 瀏覽器實際連線狀態，僅供提示文字判斷用 */
    isOnline?: boolean
    /** 使用者是否開啟「體態紀錄」同步開關，僅供提示文字判斷用 */
    isSyncEnabled?: boolean
    profileSnapshot?: ProfileSnapshotRecord | null
    /** LOCF：selectedDate（含）以前最新一筆，新增模式用來自動帶入身高／活動量／體重，減少每次手填 */
    latestItem?: BodyMetricItem | null
    /** 這次建立/編輯真正會不會走線上 API（見 useBodyMetricSync.ts）；一般瀏覽器分頁一律為 true，
     *  不能只看 isOnline/isSyncEnabled——那兩個在一般分頁下即使為 false 也不影響實際寫入路徑 */
    shouldUseOnlinePath?: boolean
    /** 正在編輯的這筆從沒推送成功過（沒有伺服器 id），不管線上線下都只能先存本機 */
    isNeverSynced?: boolean
  }>(),
  {
    loading: false,
    isOnline: true,
    isSyncEnabled: true,
    profileSnapshot: null,
    latestItem: null,
    shouldUseOnlinePath: true,
    isNeverSynced: false,
  },
)

/** 真的會走本機草稿路徑時（非線上路徑，或這筆從沒同步過）：height/activity_level 改必填，
 *  並顯示本機即時計算的 BMR/TDEE 預覽 */
const isOfflinePath = computed(() => !props.shouldUseOnlinePath || props.isNeverSynced)

/** 紀錄日期只有「新增」或「這筆從沒推送成功過」（伺服器上根本沒有對應資源，不受
 *  「建立後不可變更」限制）可以改；已經同步過的既有紀錄一律唯讀，日期變更需走刪除重建。 */
const canEditDate = computed(() => !props.editData || props.isNeverSynced)

const emit = defineEmits<{
  (e: 'update:modelValue', value: boolean): void
  (e: 'submit', value: CreateBodyMetricData | UpdateBodyMetricData): void
}>()

const initForm = (data?: BodyMetricItem | null) => {
  if (data) {
    // 編輯模式
    form.record_date = data.record_date
    form.weight = data.weight
    form.height = data.height ?? null
    form.body_fat = data.body_fat ?? null
    form.activity_level = data.activity_level ?? undefined
  } else {
    // 新增模式 → 用父層日期（沒有才 fallback 今天），其餘欄位帶入最新一筆（LOCF）供直接調整，
    // 減少每次都要重填身高／活動量；沒有歷史資料（第一次填寫）才會是空值。
    form.record_date = props.defaultDate || formatDateLocal()
    form.weight = props.latestItem?.weight ?? 0
    form.height = props.latestItem?.height ?? null
    form.body_fat = props.latestItem?.body_fat ?? null
    form.activity_level = props.latestItem?.activity_level ?? undefined
  }
}
const form = reactive<CreateBodyMetricData>({
  record_date: '',
  weight: 0,
  height: null,
  body_fat: null,
  activity_level: undefined,
})

const activityLevelOptions: { label: string; value: ActivityLevel; desc: string }[] = [
  { label: '久坐族', value: ActivityLevel.SEDENTARY, desc: '幾乎不運動' },
  { label: '輕量活動', value: ActivityLevel.LIGHT, desc: '每週 1-3 天' },
  { label: '中度活動', value: ActivityLevel.MODERATE, desc: '每週 3-5 天' },
  { label: '高度活動', value: ActivityLevel.ACTIVE, desc: '每週 6-7 天' },
  { label: '非常活躍', value: ActivityLevel.VERY_ACTIVE, desc: '每天高強度' },
]

watch(
  () => ({
    editData: props.editData,
    visible: props.modelValue,
  }),
  ({ editData, visible }) => {
    if (visible) {
      initForm(editData)
    }
  },
  { immediate: true },
)

/** 離線路徑下身高／活動量仍缺值：沒有歷史資料可帶入時才會發生，需要使用者手動輸入 */
const needsManualMeasurements = computed(
  () => isOfflinePath.value && (form.height == null || !form.activity_level),
)

const offlinePreview = computed(() => {
  if (!isOfflinePath.value) return null
  return calculateOfflineBmr({
    weight: form.weight,
    height: form.height ?? null,
    activityLevel: form.activity_level ?? null,
    recordDate: form.record_date || formatDateLocal(),
    gender: props.profileSnapshot?.gender ?? null,
    birthday: props.profileSnapshot?.birthday ?? null,
    calorieOffset: props.profileSnapshot?.calorieOffset ?? null,
  })
})

const handleConfirm = () => {
  if (props.loading) return
  if (!form.weight) {
    ElMessage.warning('請輸入體重')
    return
  }
  if (form.height != null && form.height <= 0) {
    ElMessage.warning('身高須大於 0')
    return
  }
  if (isOfflinePath.value && (form.height == null || !form.activity_level)) {
    ElMessage.warning('目前不會即時同步，身高與活動量為必填')
    return
  }
  if (props.editData) {
    const { weight, height, body_fat, activity_level } = form
    emit(
      'submit',
      canEditDate.value
        ? { record_date: form.record_date, weight, height, body_fat, activity_level }
        : { weight, height, body_fat, activity_level },
    )
  } else {
    emit('submit', { ...form })
  }
}
</script>

<template>
  <BaseFormDialog
    :model-value="modelValue"
    :title="editData ? '編輯體態紀錄' : '新增體態紀錄'"
    :loading="loading"
    :confirm-text="editData ? '更新' : '新增'"
    width="480px"
    @update:model-value="emit('update:modelValue', $event)"
    @confirm="handleConfirm"
  >
    <div class="space-y-5 py-1">
      <div
        v-if="isOfflinePath"
        class="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-800 dark:border-amber-800/50 dark:bg-amber-950/40 dark:text-amber-200"
      >
        <template v-if="isNeverSynced"
          >這筆資料尚未同步到伺服器，將先更新本機草稿，之後一併同步。</template
        >
        <template v-else-if="!isOnline">目前離線，將先存在本機，恢復連線後自動同步。</template>
        <template v-else-if="!isSyncEnabled"
          >已關閉「體態紀錄」同步開關，將先存在本機，重新開啟後自動同步。</template
        >
        <template v-else>目前連不上伺服器，將先存在本機，恢復連線後自動同步。</template>
        <template v-if="needsManualMeasurements">身高與活動量為必填。</template>
        <template v-else>已自動帶入最新一筆身高與活動量，如需調整請自行修改。</template>
      </div>

      <div class="app-form-field">
        <label class="app-form-field__label">紀錄日期</label>
        <div
          v-if="canEditDate"
          class="relative w-full h-10 bg-gray-50/50 dark:bg-zinc-900/30 rounded-xl border border-dashed border-gray-200 dark:border-zinc-700/50"
        >
          <div
            aria-hidden="true"
            class="absolute inset-0.5 bg-white dark:bg-zinc-800 rounded-[10px] ring-1 ring-gray-200 dark:ring-zinc-700 flex items-center justify-center px-2 gap-1.5 pointer-events-none"
          >
            <el-icon class="text-gray-400 shrink-0"><i-ep-calendar /></el-icon>
            <span
              class="text-xs font-bold text-gray-700 dark:text-gray-200 font-mono summary-date-picker-label"
              >{{ form.record_date || '選擇日期' }}</span
            >
          </div>
          <el-date-picker
            :model-value="form.record_date || undefined"
            aria-label="紀錄日期"
            type="date"
            format="YYYY-MM-DD"
            value-format="YYYY-MM-DD"
            :clearable="false"
            :editable="false"
            :placement="pickerPlacement"
            :teleported="true"
            :popper-options="pickerPopperOptions"
            class="summary-date-picker-trigger"
            @update:model-value="form.record_date = String($event ?? '')"
          />
        </div>
        <div v-else class="app-form-readonly">
          <span class="app-form-readonly__value">{{ form.record_date }}</span>
          <p class="app-form-readonly__hint">測量日建立後不可變更</p>
        </div>
      </div>

      <div class="grid grid-cols-2 gap-4">
        <div class="app-form-field">
          <label class="app-form-field__label"
            >體重 <span class="app-form-field__unit">kg</span></label
          >
          <el-input-number
            v-model="form.weight"
            aria-label="體重（公斤）"
            :min="0"
            v-bind="BODY_METRIC_INPUT.measure"
            class="w-full!"
            controls-position="right"
          />
        </div>
        <div class="app-form-field">
          <label class="app-form-field__label"
            >身高 <span class="app-form-field__unit">cm</span
            ><span v-if="isOfflinePath" class="text-red-500">*</span></label
          >
          <el-input-number
            v-model="form.height"
            aria-label="身高（公分）"
            :min="0.01"
            :value-on-clear="null"
            v-bind="BODY_METRIC_INPUT.measure"
            class="w-full!"
            controls-position="right"
          />
        </div>
      </div>

      <div class="grid grid-cols-2 gap-4">
        <div class="app-form-field">
          <label class="app-form-field__label"
            >體脂率 <span class="app-form-field__unit">%</span></label
          >
          <el-input-number
            v-model="form.body_fat"
            aria-label="體脂率（百分比）"
            :min="0"
            :max="80"
            :value-on-clear="null"
            v-bind="BODY_METRIC_INPUT.measure"
            class="w-full!"
            controls-position="right"
          />
        </div>
        <div class="app-form-field">
          <label class="app-form-field__label"
            >活動量<span v-if="isOfflinePath" class="text-red-500">*</span></label
          >
          <el-select
            v-model="form.activity_level"
            aria-label="活動量"
            placeholder="選擇活動量"
            class="w-full!"
          >
            <el-option
              v-for="item in activityLevelOptions"
              :key="item.value"
              :label="item.label"
              :value="item.value"
            >
              <div class="flex flex-col py-0.5">
                <span class="font-bold text-sm">{{ item.label }}</span>
                <span class="text-xs opacity-60">{{ item.desc }}</span>
              </div>
            </el-option>
          </el-select>
        </div>
      </div>

      <div
        v-if="isOfflinePath && offlinePreview?.bmr != null"
        class="text-xs text-emerald-700 dark:text-emerald-300 leading-relaxed bg-emerald-50 dark:bg-emerald-900/20 rounded-xl p-3 flex gap-4"
      >
        <span
          >本機預估 BMR：<strong>{{ offlinePreview.bmr }}</strong> kcal</span
        >
        <span
          >TDEE：<strong>{{ offlinePreview.tdee }}</strong> kcal</span
        >
      </div>
      <p
        v-else
        class="text-xs text-gray-400 dark:text-zinc-500 leading-relaxed bg-gray-50 dark:bg-zinc-800/60 rounded-xl p-3"
      >
        💡 BMR／TDEE
        依體重、身高、活動量，以及個人資料的性別與生日計算；體脂率僅供紀錄與趨勢，不影響代謝估算。
      </p>
    </div>

    <template #footer-center>
      {{ editData ? '編輯模式' : '新增模式' }}
    </template>
  </BaseFormDialog>
</template>
