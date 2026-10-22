<script setup lang="ts">
/** 推薦抽屜的內容：由 useFoodRecommendation 提供狀態；抽屜每次開啟重新掛載，搜尋歷史與已選清單不跨次保留 */
import type {
  BatchCreateDietLogData,
  DailyDietDashboard,
  MealType,
} from '@/features/diet-log/types'
import { AVAILABILITY_NOTICE, DISCLAIMER_NOTICE, RANGE_NUTRIENTS } from '../constants'
import { useFoodRecommendation } from '../composables/useFoodRecommendation'
import { useRecommendationBlockMarks } from '../composables/useRecommendationBlockMarks'
import type { RecommendationBundle } from '../types'
import { summarizeRanges } from '../utils/format'
import { groupPoolsByTemplate } from '../utils/pools'

const props = defineProps<{
  mealType: MealType
  mealLabel: string
  recordDate: string
  dashboard: DailyDietDashboard | null
  createBatchLog: (data: BatchCreateDietLogData) => Promise<boolean>
}>()

const emit = defineEmits<{
  (e: 'close'): void
  (e: 'saved'): void
}>()

const {
  result,
  request,
  isLoading,
  isSlowSearch,
  isRateLimited,
  rateLimitRemaining,
  isModuleDisabled,
  isOffline,
  rangeInputs,
  rangeErrors,
  depletedNutrients,
  setRangeMode,
  setRangeBound,
  templatePresets,
  selectedTemplateKeys,
  isTemplateLimitReached,
  toggleTemplate,
  savePreference,
  isSavingPreference,
  canSavePreference,
  filterSelection,
  allergenOptions,
  channelOptions,
  categoryOptions,
  vendorGroups,
  isVendorLimitReached,
  isChannelLimitReached,
  isCategoryLimitReached,
  toggleAllergen,
  toggleVendor,
  toggleChannel,
  toggleExcludedCategory,
  search,
  shuffle,
  goPrevious,
  goNext,
  canShuffle,
  canGoPrevious,
  canGoNext,
  historyPosition,
  selection,
  selectionSummary,
  toggleSelected,
  addBundleToSelection,
  removeSelected,
  setQuantity,
  commitSelection,
  isCommitting,
} = useFoodRecommendation({
  dashboard: computed(() => props.dashboard),
  mealType: computed(() => props.mealType),
  recordDate: computed(() => props.recordDate),
  createBatchLog: props.createBatchLog,
  onSaved: () => emit('saved'),
})

const {
  markedIds,
  blockedIds,
  isSubmitting: isBlocking,
  isOffline: isBlockOffline,
  toggleMark,
  clearMarks,
  submitMarks,
} = useRecommendationBlockMarks()

// 已選入選單的食物之後才被標記黑名單：從選單移除，避免仍被記錄進飲食紀錄
watch(blockedIds, (blocked) => {
  for (const entry of selection.value) {
    if (blocked.has(entry.card.food_id)) removeSelected(entry.card.food_id)
  }
})

/** 搭配中只要有一樣已加入黑名單，整組就不再顯示 */
const isBundleVisible = (bundle: RecommendationBundle): boolean =>
  bundle.items.every((item) => !blockedIds.value.has(item.food_id))

const { goToBlocklist: confirmGoToBlocklist } = useBlocklistNavigation(
  () => selection.value.length > 0 || markedIds.value.length > 0,
)

async function goToBlocklist(): Promise<void> {
  if (await confirmGoToBlocklist()) emit('close')
}

const selectedIds = computed(() => new Set(selection.value.map((entry) => entry.card.food_id)))
const hasRangeError = computed(() => Object.keys(rangeErrors.value).length > 0)
const templatePools = computed(() => groupPoolsByTemplate(result.value?.pools ?? []))
const rangeSummary = computed(
  () => summarizeRanges(rangeInputs.value, RANGE_NUTRIENTS) || '尚未設定範圍',
)

const isSettingsOpen = ref(true)
const isSelectionOpen = ref(false)

// 結果依搭配方式（1 樣、2 樣、3 樣）分頁，一次只看一種，避免整頁拉很長
const templateTabs = computed(() =>
  request.value.templates.map((template, templateIndex) => ({
    templateIndex,
    label: `${template.slots.length} 樣`,
    bundleCount: (result.value?.bundles ?? []).filter(
      (b) => b.template_index === templateIndex && isBundleVisible(b),
    ).length,
  })),
)
const activeTemplateIndex = ref(0)
watch(result, (value) => {
  const firstWithBundles = templateTabs.value.find((tab) => tab.bundleCount > 0)
  activeTemplateIndex.value = firstWithBundles?.templateIndex ?? 0
  if (!value) activeTemplateIndex.value = 0
})
const activeBundles = computed(() =>
  (result.value?.bundles ?? []).filter(
    (b) => b.template_index === activeTemplateIndex.value && isBundleVisible(b),
  ),
)
const activeSlots = computed(() =>
  (templatePools.value.find((g) => g.templateIndex === activeTemplateIndex.value)?.slots ?? []).map(
    (pool) => ({
      ...pool,
      items: pool.items.filter((card) => !blockedIds.value.has(card.food_id)),
    }),
  ),
)

async function onSearch(): Promise<void> {
  await search()
  if (result.value) isSettingsOpen.value = false
}

async function onCommit(): Promise<void> {
  if (await commitSelection()) emit('close')
}
</script>

<template>
  <div class="flex h-full flex-col bg-gray-50 dark:bg-zinc-950">
    <header
      class="flex h-14 flex-none items-center justify-between border-b border-gray-100 bg-white px-4 dark:border-zinc-800 dark:bg-zinc-900"
    >
      <button
        type="button"
        aria-label="關閉食物推薦"
        class="-ml-2 rounded-full p-2 transition-colors hover:bg-gray-100 dark:hover:bg-zinc-800"
        @click="emit('close')"
      >
        <el-icon class="text-xl text-gray-500"><i-ep-close /></el-icon>
      </button>
      <h2 class="text-lg font-bold dark:text-white">幫我推薦 · {{ mealLabel }}</h2>
      <button
        type="button"
        aria-label="管理推薦黑名單"
        class="-mr-2 rounded-full p-2 text-gray-500 transition-colors hover:bg-gray-100 dark:hover:bg-zinc-800"
        data-test="open-blocklist"
        @click="goToBlocklist"
      >
        <el-icon class="text-xl"><i-ep-hide /></el-icon>
      </button>
    </header>

    <BaseEmptyState
      v-if="isModuleDisabled"
      class="m-4"
      title="推薦功能暫時停用"
      description="請稍後再回來看看"
    />

    <template v-else>
      <div class="custom-scrollbar flex-1 space-y-4 overflow-y-auto px-4 py-4">
        <el-alert
          v-if="isOffline"
          type="warning"
          title="目前離線，連線後才能搜尋推薦"
          :closable="false"
          show-icon
        />

        <section
          class="rounded-2xl border border-slate-200 bg-white dark:border-zinc-800 dark:bg-zinc-900"
          aria-label="推薦條件"
        >
          <button
            type="button"
            class="flex w-full items-center justify-between gap-2 px-4 py-3 text-left"
            aria-controls="food-rec-settings"
            :aria-expanded="isSettingsOpen"
            @click="isSettingsOpen = !isSettingsOpen"
          >
            <span class="min-w-0">
              <span class="block text-sm font-bold text-slate-800 dark:text-gray-100">
                推薦條件
              </span>
              <span class="block truncate text-xs text-slate-500 dark:text-gray-400">{{
                rangeSummary
              }}</span>
            </span>
            <el-icon
              class="shrink-0 text-gray-400 transition-transform"
              :class="{ 'rotate-180': isSettingsOpen }"
            >
              <i-ep-arrow-down />
            </el-icon>
          </button>

          <div v-show="isSettingsOpen" id="food-rec-settings" class="space-y-6 px-4 pb-4">
            <RecommendationRangeEditor
              :inputs="rangeInputs"
              :errors="rangeErrors"
              :depleted="depletedNutrients"
              @update:mode="setRangeMode"
              @update:bound="setRangeBound"
            />

            <RecommendationTemplatePicker
              :presets="templatePresets"
              :selected-keys="selectedTemplateKeys"
              :limit-reached="isTemplateLimitReached"
              @toggle="toggleTemplate"
            />

            <RecommendationFilters
              :selection="filterSelection"
              :allergen-options="allergenOptions"
              :channel-options="channelOptions"
              :category-options="categoryOptions"
              :vendor-groups="vendorGroups"
              :vendor-limit-reached="isVendorLimitReached"
              :channel-limit-reached="isChannelLimitReached"
              :category-limit-reached="isCategoryLimitReached"
              @toggle-allergen="toggleAllergen"
              @toggle-vendor="toggleVendor"
              @toggle-channel="toggleChannel"
              @toggle-category="toggleExcludedCategory"
            />

            <div class="flex flex-col items-center gap-1">
              <el-button
                plain
                :loading="isSavingPreference"
                :disabled="!canSavePreference"
                @click="savePreference"
              >
                儲存為我的預設
              </el-button>
              <p class="text-center text-xs text-slate-500 dark:text-gray-400">
                {{
                  isOffline
                    ? '離線時無法儲存，連線後再試'
                    : '記住目前的範圍模式、容許值與篩選；今天的剩餘量與數值不會被記錄'
                }}
              </p>
            </div>
          </div>
        </section>

        <div class="flex flex-wrap items-center justify-center gap-2">
          <el-button
            type="primary"
            :loading="isLoading"
            :disabled="
              isLoading ||
              isOffline ||
              isRateLimited ||
              hasRangeError ||
              selectedTemplateKeys.length === 0
            "
            @click="onSearch"
          >
            {{ isRateLimited ? `請稍候 ${rateLimitRemaining} 秒` : '搜尋搭配' }}
          </el-button>
          <template v-if="canShuffle">
            <el-button :disabled="isLoading || !canGoPrevious" @click="goPrevious"
              >上一批</el-button
            >
            <span class="text-sm text-slate-500 dark:text-gray-400" aria-live="polite">
              {{ historyPosition.current }} / {{ historyPosition.total }}
            </span>
            <el-button :disabled="isLoading || !canGoNext" @click="goNext">下一批</el-button>
            <el-button
              type="primary"
              plain
              :disabled="isLoading || isOffline || isRateLimited"
              @click="shuffle"
            >
              換一批
            </el-button>
          </template>
        </div>

        <p
          v-if="isRateLimited"
          class="text-center text-sm text-slate-500 dark:text-gray-400"
          aria-live="polite"
        >
          請求太頻繁，請稍後再試
        </p>

        <section v-if="isLoading" class="space-y-3" aria-busy="true" aria-label="搜尋中">
          <el-skeleton animated :rows="4" />
          <p
            v-if="isSlowSearch"
            class="text-center text-sm text-slate-500 dark:text-gray-400"
            aria-live="polite"
          >
            搜尋條件較多，請稍候
          </p>
        </section>

        <template v-else-if="result">
          <section v-if="result.warnings.length > 0" class="space-y-2" aria-label="提示">
            <el-alert
              v-for="(warning, index) in result.warnings"
              :key="index"
              type="info"
              :title="warning"
              :closable="false"
              show-icon
            />
          </section>

          <div
            v-if="templateTabs.length > 1"
            class="flex gap-2 overflow-x-auto"
            role="tablist"
            aria-label="搭配方式"
          >
            <button
              v-for="tab in templateTabs"
              :key="tab.templateIndex"
              type="button"
              role="tab"
              :aria-selected="tab.templateIndex === activeTemplateIndex"
              :data-test="`template-tab-${tab.templateIndex}`"
              class="whitespace-nowrap rounded-full border px-4 py-1.5 text-sm font-bold transition-all active:scale-95"
              :class="
                tab.templateIndex === activeTemplateIndex
                  ? 'border-indigo-600 bg-indigo-600 text-white shadow-lg shadow-indigo-500/30'
                  : 'border-gray-200 bg-white text-gray-500 hover:border-indigo-300 dark:border-zinc-700 dark:bg-zinc-800 dark:text-gray-400'
              "
              @click="activeTemplateIndex = tab.templateIndex"
            >
              {{ tab.label }}
              <span class="ml-1 text-xs opacity-80">{{ tab.bundleCount }}</span>
            </button>
          </div>

          <section class="space-y-3" aria-label="推薦搭配">
            <h3 class="text-base font-bold text-slate-800 dark:text-gray-100">推薦搭配</h3>
            <BaseEmptyState
              v-if="activeBundles.length === 0"
              title="找不到完全符合的搭配"
              description="你可以從下方候選自己組合，或放寬範圍"
            />
            <div v-else class="space-y-3">
              <RecommendationBundleCard
                v-for="(bundle, index) in activeBundles"
                :key="index"
                :bundle="bundle"
                :title="`組合 ${index + 1}`"
                :marked-ids="markedIds"
                @add-bundle="addBundleToSelection(bundle.items)"
                @toggle-block="toggleMark"
              />
            </div>
          </section>

          <section class="space-y-4" aria-label="候選池">
            <h3 class="text-base font-bold text-slate-800 dark:text-gray-100">候選池</h3>
            <div v-for="pool in activeSlots" :key="pool.slot_index" class="space-y-2">
              <p
                v-if="activeSlots.length > 1"
                class="text-sm font-bold text-slate-500 dark:text-gray-400"
              >
                位置 {{ pool.slot_index + 1 }}
              </p>
              <div class="space-y-3">
                <RecommendationFoodCardItem
                  v-for="card in pool.items"
                  :key="card.food_id"
                  :card="card"
                  selectable
                  :selected="selectedIds.has(card.food_id)"
                  blockable
                  :marked="markedIds.includes(card.food_id)"
                  @toggle="toggleSelected"
                  @toggle-block="toggleMark"
                />
              </div>
            </div>
          </section>
        </template>

        <footer class="space-y-1 pt-2 text-center text-xs text-slate-500 dark:text-gray-400">
          <p>{{ AVAILABILITY_NOTICE }}</p>
          <p>{{ DISCLAIMER_NOTICE }}</p>
        </footer>
      </div>

      <div
        v-if="markedIds.length > 0"
        class="flex flex-none flex-wrap items-center justify-between gap-2 border-t border-rose-100 bg-rose-50 px-4 py-2 dark:border-rose-900/50 dark:bg-rose-950/30"
        role="status"
        data-test="block-bar"
      >
        <span class="text-sm font-bold text-rose-700 dark:text-rose-300">
          已標記 {{ markedIds.length }} 樣不再推薦
        </span>
        <span class="flex items-center gap-2">
          <el-button size="small" :disabled="isBlocking" @click="clearMarks">取消標記</el-button>
          <el-button
            size="small"
            type="danger"
            :loading="isBlocking"
            :disabled="isBlockOffline"
            @click="submitMarks"
          >
            {{ isBlockOffline ? '離線無法加入' : '加入黑名單' }}
          </el-button>
        </span>
      </div>

      <div
        class="z-30 flex-none overflow-hidden rounded-t-3xl border-t bg-white shadow-[0_-4px_20px_rgba(0,0,0,0.1)] dark:border-zinc-800 dark:bg-zinc-900"
      >
        <button
          type="button"
          class="flex w-full items-center justify-between bg-gray-50/50 px-6 py-3 dark:bg-zinc-800/50"
          aria-controls="food-rec-selection"
          :aria-expanded="isSelectionOpen"
          @click="isSelectionOpen = !isSelectionOpen"
        >
          <span class="flex items-center gap-2 text-sm font-bold text-gray-600 dark:text-gray-300">
            已選 {{ selection.length }} 樣
            <el-icon
              class="text-gray-400 transition-transform"
              :class="{ 'rotate-180': !isSelectionOpen }"
            >
              <i-ep-arrow-down />
            </el-icon>
          </span>
        </button>

        <div
          v-show="isSelectionOpen"
          id="food-rec-selection"
          class="max-h-[35vh] overflow-y-auto p-4"
        >
          <RecommendationSelection
            :items="selection"
            :summary="selectionSummary"
            @update:quantity="setQuantity"
            @remove="removeSelected"
          />
        </div>

        <div class="space-y-3 p-4 pb-6">
          <RecommendationSummaryBar :summary="selectionSummary" />
          <button
            type="button"
            :disabled="selection.length === 0 || isCommitting"
            class="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 py-3.5 font-bold text-white shadow-lg shadow-indigo-500/30 transition-all hover:bg-indigo-700 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
            @click="onCommit"
          >
            {{ isCommitting ? '紀錄中...' : `確認記錄到${mealLabel}` }}
          </button>
        </div>
      </div>
    </template>
  </div>
</template>
