<script setup lang="ts">
import { MEAL_TYPE, MEAL_TYPE_LABEL, type MealType } from '../types'

const {
  loading,
  dashboard,
  selectedDate,
  fetchDietData,
  updateLog,
  deleteLog,
  createBatchLog,
  pendingCount,
  isSyncing,
  syncNow,
} = useDietLog()

const {
  isManagerVisible,
  openAddDialog,
  foodList,
  queryParams,
  isLoading,
  totalItems,
  changePage,
  dietSearchKeywords,
  basket,
  isBasketFull,
  basketTotalCalories,
  basketComparison,
  isBasketExpanded,
  isSubmitting,
  showFormDialog,
  isFormSubmitting,
  onKeywordInput,
  handleClearKeyword,
  handleKeywordChipSelect,
  handleAddToBasket,
  removeFromBasket,
  updateBasketServing,
  handleBatchSave,
  openCreateDialog,
  canAttachFoodImage,
  submitFoodForm,
} = useDietLogManagerFlow({
  createBatchLog,
  recordDate: selectedDate,
  dashboard,
  onSuccess: fetchDietData,
})

const { canRecommend } = useFoodRecommendationEntry()
const isRecommendVisible = ref(false)
const recommendMealType = ref<MealType>(MEAL_TYPE.BREAKFAST)
const openRecommend = (mealType: MealType): void => {
  recommendMealType.value = mealType
  isRecommendVisible.value = true
}

const MEAL_ORDER: MealType[] = [
  MEAL_TYPE.BREAKFAST,
  MEAL_TYPE.LUNCH,
  MEAL_TYPE.DINNER,
  MEAL_TYPE.SNACK,
]

const mealGroups = computed(() => {
  const groupMap = new Map(dashboard.value?.meal_groups.map((g) => [g.meal_type, g]) ?? [])

  return MEAL_ORDER.map((mealType) => ({
    meal_type: mealType,
    meal_type_label: MEAL_TYPE_LABEL[mealType],
    total_calories: groupMap.get(mealType)?.total_calories ?? 0,
    logs: groupMap.get(mealType)?.logs ?? [],
  }))
})
const MEAL_UI: Record<MealType, { icon: string; color: string }> = {
  [MEAL_TYPE.BREAKFAST]: { icon: '/images/diet/breakfast-1.png', color: 'bg-orange-300' },
  [MEAL_TYPE.LUNCH]: { icon: '/images/diet/lunch-bento.png', color: 'bg-green-300' },
  [MEAL_TYPE.DINNER]: { icon: '/images/diet/steak.png', color: 'bg-indigo-300' },
  [MEAL_TYPE.SNACK]: { icon: '/images/diet/snack-3.png', color: 'bg-pink-300' },
}

const handleUpdate = async (id: number, servingCount: number) => {
  await updateLog(id, { serving_count: servingCount })
}
</script>

<template>
  <div class="max-w-4xl mx-auto space-y-6 pb-24">
    <BasePageHeader
      title="飲食紀錄"
      subtitle="WE ARE WHAT WE EAT"
      icon="/images/diet/bento.png"
      theme="blue"
      layout="center"
    />

    <div
      v-if="pendingCount > 0"
      class="flex items-center justify-between gap-2 rounded-xl border border-gray-200 bg-gray-50 px-4 py-2 text-xs text-gray-600 dark:border-zinc-700 dark:bg-zinc-900/50 dark:text-gray-300"
    >
      <span>待同步 {{ pendingCount }} 筆</span>
      <button
        type="button"
        :disabled="isSyncing"
        class="font-bold text-blue-600 dark:text-blue-400 disabled:text-gray-300 dark:disabled:text-zinc-600 disabled:cursor-not-allowed"
        @click="syncNow"
      >
        {{ isSyncing ? '同步中…' : '立即同步' }}
      </button>
    </div>

    <DietLogSummary v-model="selectedDate" :dashboard="dashboard" :loading="loading" />
    <DietLogChart :dashboard="dashboard" />
    <div class="relative min-h-50 space-y-6">
      <BaseLoading :active="loading" text="計算卡路里中..." theme="indigo" />

      <DietLogMealGroup
        v-for="group in mealGroups"
        :key="group.meal_type"
        :title="group.meal_type_label"
        :items="group.logs"
        :icon="MEAL_UI[group.meal_type].icon"
        :color="MEAL_UI[group.meal_type].color"
        :loading="loading"
        :can-recommend="canRecommend"
        @add="openAddDialog(group.meal_type as MealType)"
        @recommend="openRecommend(group.meal_type as MealType)"
        @delete="deleteLog"
        @update="handleUpdate"
      />
    </div>

    <FoodRecommendationDrawer
      v-if="canRecommend"
      v-model:visible="isRecommendVisible"
      :meal-type="recommendMealType"
      :meal-label="MEAL_TYPE_LABEL[recommendMealType]"
      :record-date="selectedDate"
      :dashboard="dashboard"
      :create-batch-log="createBatchLog"
      @saved="fetchDietData"
    />

    <DietLogManager
      v-model:visible="isManagerVisible"
      v-model:is-basket-expanded="isBasketExpanded"
      v-model:show-form-dialog="showFormDialog"
      :food-list="foodList"
      :query-params="queryParams"
      :is-loading="isLoading"
      :total-items="totalItems"
      :diet-search-keywords="dietSearchKeywords"
      :basket="basket"
      :is-basket-full="isBasketFull"
      :basket-total-calories="basketTotalCalories"
      :basket-comparison="basketComparison"
      :is-submitting="isSubmitting"
      :is-form-submitting="isFormSubmitting"
      :can-attach-food-image="canAttachFoodImage"
      @keyword-input="onKeywordInput"
      @clear-keyword="handleClearKeyword"
      @keyword-chip-select="handleKeywordChipSelect"
      @change-page="changePage"
      @add-to-basket="handleAddToBasket"
      @remove-from-basket="removeFromBasket"
      @update-basket-serving="updateBasketServing"
      @batch-save="handleBatchSave"
      @open-create="openCreateDialog"
      @submit-food="submitFoodForm"
    />
  </div>
</template>
