<script setup lang="ts">
import { AVAILABILITY_NOTICE, DISCLAIMER_NOTICE } from '../constants'
import { useFoodRecommendation } from '../composables/useFoodRecommendation'
import { groupPoolsByTemplate } from '../utils/pools'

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
} = useFoodRecommendation()

const selectedIds = computed(() => new Set(selection.value.map((entry) => entry.card.food_id)))

const hasRangeError = computed(() => Object.keys(rangeErrors.value).length > 0)

const templatePools = computed(() => groupPoolsByTemplate(result.value?.pools ?? []))

function templateLabel(templateIndex: number): string {
  const slotCount = request.value.templates[templateIndex]?.slots.length ?? 0
  return `搭配 ${templateIndex + 1} · ${slotCount} 樣`
}
</script>

<template>
  <div v-if="isModuleDisabled" class="space-y-6 pb-10">
    <BasePageHeader
      title="食物推薦"
      subtitle="找出接近你設定營養範圍的搭配"
      icon="/images/library/healthy-food.png"
      theme="indigo"
      layout="center"
    />
    <BaseEmptyState title="推薦功能暫時停用" description="請稍後再回來看看" />
  </div>

  <div v-else class="space-y-6 pb-10">
    <BasePageHeader
      title="食物推薦"
      subtitle="找出接近你設定營養範圍的搭配"
      icon="/images/library/healthy-food.png"
      theme="indigo"
      layout="center"
    />

    <el-alert
      v-if="isOffline"
      type="warning"
      title="目前離線，連線後才能搜尋推薦"
      :closable="false"
      show-icon
    />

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
      <p class="text-xs text-slate-500">
        {{
          isOffline
            ? '離線時無法儲存，連線後再試'
            : '記住目前的範圍模式、容許值與篩選；今天的剩餘量與數值不會被記錄'
        }}
      </p>
    </div>

    <div class="flex justify-center">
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
        @click="search"
      >
        {{ isRateLimited ? `請稍候 ${rateLimitRemaining} 秒` : '搜尋搭配' }}
      </el-button>
    </div>

    <p v-if="isRateLimited" class="text-center text-sm text-slate-500" aria-live="polite">
      請求太頻繁，請稍後再試
    </p>

    <div v-if="canShuffle" class="flex items-center justify-center gap-2">
      <el-button :disabled="isLoading || !canGoPrevious" @click="goPrevious">上一批</el-button>
      <span class="text-sm text-slate-500" aria-live="polite">
        第 {{ historyPosition.current }} / {{ historyPosition.total }} 批
      </span>
      <el-button :disabled="isLoading || !canGoNext" @click="goNext">下一批</el-button>
      <el-button
        type="primary"
        plain
        :loading="isLoading"
        :disabled="isLoading || isOffline || isRateLimited"
        @click="shuffle"
      >
        換一批
      </el-button>
    </div>

    <section v-if="isLoading" class="space-y-3" aria-busy="true" aria-label="搜尋中">
      <el-skeleton animated :rows="4" />
      <p v-if="isSlowSearch" class="text-center text-sm text-slate-500" aria-live="polite">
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

      <section class="space-y-3" aria-label="推薦搭配">
        <h2 class="text-lg font-bold text-slate-800">推薦搭配</h2>
        <BaseEmptyState
          v-if="result.bundles.length === 0"
          title="找不到完全符合的搭配"
          description="你可以從下方候選自己組合，或放寬範圍"
        />
        <div v-else class="grid gap-4 md:grid-cols-2">
          <RecommendationBundleCard
            v-for="(bundle, index) in result.bundles"
            :key="index"
            :bundle="bundle"
            :title="templateLabel(bundle.template_index)"
            @add-bundle="addBundleToSelection(bundle.items)"
          />
        </div>
      </section>

      <section class="space-y-4" aria-label="候選池">
        <h2 class="text-lg font-bold text-slate-800">候選池</h2>
        <div v-for="group in templatePools" :key="group.templateIndex" class="space-y-3">
          <h3 class="font-bold text-slate-700">{{ templateLabel(group.templateIndex) }}</h3>
          <div v-for="pool in group.slots" :key="pool.slot_index" class="space-y-2">
            <p class="text-sm font-bold text-slate-500">位置 {{ pool.slot_index + 1 }}</p>
            <div class="grid gap-3 md:grid-cols-2">
              <RecommendationFoodCardItem
                v-for="card in pool.items"
                :key="card.food_id"
                :card="card"
                selectable
                :selected="selectedIds.has(card.food_id)"
                @toggle="toggleSelected"
              />
            </div>
          </div>
        </div>
      </section>
    </template>

    <RecommendationSelection
      :items="selection"
      :summary="selectionSummary"
      @update:quantity="setQuantity"
      @remove="removeSelected"
    />

    <RecommendationSummaryBar :summary="selectionSummary" />

    <footer class="space-y-1 text-center text-xs text-slate-500">
      <p>{{ AVAILABILITY_NOTICE }}</p>
      <p>{{ DISCLAIMER_NOTICE }}</p>
    </footer>
  </div>
</template>
