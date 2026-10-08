<script setup lang="ts">
import { isIconImageUrlString } from '@/core/utils/iconDisplay'
import { resolveApiUrl } from '@/core/utils/url'

import { foodSourceText } from '../utils/foodDisplay'
import type { FoodItem } from '../types'

const DEFAULT_FOOD_ICON = '/images/library/healthy-food.png'

const props = withDefaults(
  defineProps<{
    food: FoodItem
    /** 離線模式下由外層算好「這筆能不能在本機直接刪除」，蓋過下方線上模式的 canDelete 判斷；
     *  線上模式不傳，維持既有的 creator/admin 判斷 */
    localDeletable?: boolean
    /** 是否顯示「上傳代表圖片」的操作；由外層依模組權限計算（見 useFoodImageUpload
     *  呼叫端）。與 isIconImageUrl 無關——預設圖示本身就是一張圖片，要用 food.image_url
     *  是否有值判斷「有沒有自訂圖片」，不能用 isIconImageUrl 判斷 */
    canUploadImage?: boolean
    /** 是否有圖片上傳正在進行中（全域鎖，不分哪一筆）；true 時 disable 按鈕並提示，
     *  避免使用者重複點擊觸發第二次選檔卻被 composable 內部靜默擋下、毫無視覺回饋 */
    isUploadingImage?: boolean
    /** 目前這一筆是不是正在上傳中的那一筆；true 時把上傳圖示換成轉圈動畫，比照 Admin
     *  後臺上傳中的視覺回饋，避免手機上選完圖片後畫面完全沒反應、無從判斷是否卡住 */
    isUploadingThisImage?: boolean
    /** 過敏原代碼 → 中文標籤，由頁面取自 /v1/options/ */
    allergenLabels?: Record<string, string>
  }>(),
  {
    // Vue 對 optional boolean prop 完全沒傳時預設會 coerce 成 false，不是 undefined；
    // 這裡要保留三態語意（undefined = 走線上 canDelete 判斷），必須明確給 undefined 當預設值。
    localDeletable: undefined,
    canUploadImage: false,
    isUploadingImage: false,
    isUploadingThisImage: false,
    allergenLabels: () => ({}),
  },
)

const sourceText = computed(() => foodSourceText(props.food))
const displayIcon = computed(() => {
  return props.food.image_url ? resolveApiUrl(props.food.image_url) : DEFAULT_FOOD_ICON
})
const isIconImageUrl = computed(() => isIconImageUrlString(displayIcon.value))
const hasCustomImage = computed(() => !!props.food.image_url)

const emit = defineEmits<{
  (e: 'edit', item: FoodItem): void
  (e: 'delete', id: number): void
  (e: 'upload-image', file: File): void
}>()

const canDelete = useCatalogCanDelete(
  () => props.localDeletable,
  () => props.food.creator_id,
  () => props.food.is_public && props.food.parent_id === null,
)

const caloriesColor = (cal: number) => {
  if (cal > 500) return 'text-red-500'
  if (cal > 300) return 'text-orange-500'
  return 'text-green-500'
}
</script>

<template>
  <BaseListItem>
    <template #prefix>
      <div
        class="w-12 h-12 rounded-lg bg-indigo-50 dark:bg-indigo-900/20 flex items-center justify-center text-lg overflow-hidden shrink-0 relative"
      >
        <el-image
          v-if="isIconImageUrl"
          :src="displayIcon"
          :preview-src-list="[displayIcon]"
          preview-teleported
          fit="cover"
          alt=""
          class="h-full w-full"
        >
          <!-- 外部圖片載入失敗（換路徑、防盜連結、離線）時退回預設圖示 -->
          <template #error>
            <img :src="DEFAULT_FOOD_ICON" alt="" class="h-full w-full object-cover" />
          </template>
        </el-image>
        <span v-else>{{ displayIcon }}</span>

        <BaseImageUploadTrigger
          v-if="canUploadImage"
          variant="thumb"
          :has-image="hasCustomImage"
          :disabled="isUploadingImage"
          :loading="isUploadingThisImage"
          @select="emit('upload-image', $event)"
        />
      </div>
    </template>

    <!-- 窄螢幕堆疊：名稱獨佔一行，熱量／P-C-F 各半寬換到第二行；sm 以上維持原本並排，
         比照 ExerciseListItem.vue 同一套 grid-cols-12 響應式慣例，避免全部擠在同一行 -->
    <div class="grid grid-cols-12 gap-2 sm:gap-4 sm:items-center">
      <div class="col-span-12 sm:col-span-6 min-w-0">
        <FoodNameBrandStack
          :name="food.name"
          :brand="sourceText || null"
          name-min-height-class="min-h-9"
        />
        <p class="text-xs text-gray-400 mt-0.5">
          {{ food.serving_amount }}{{ food.serving_unit }} / 份
        </p>
        <FoodMetaInfo :food="food" :allergen-labels="allergenLabels" class="mt-1" />
      </div>

      <div class="col-span-6 sm:col-span-2 sm:text-right">
        <p class="font-bold text-sm" :class="caloriesColor(food.calories)">
          {{ food.calories }}
          <span class="text-xs text-gray-400 font-normal ml-0.5">kcal</span>
        </p>
      </div>

      <div class="col-span-6 sm:col-span-4">
        <p class="text-xs text-gray-500 dark:text-gray-400 flex gap-2 tabular-nums sm:justify-end">
          <span>P {{ food.protein }}g</span>
          <span>C {{ food.carbohydrates }}g</span>
          <span>F {{ food.fat }}g</span>
        </p>
      </div>
    </div>

    <template #suffix>
      <!-- 桌面比照 BaseListActions（編輯/刪除）：預設淡出、group-hover 才顯示，手機維持常駐可點 -->
      <div
        class="flex items-center gap-1 transition-opacity duration-200 opacity-100 md:opacity-0 md:group-hover:opacity-100"
      >
        <BaseImageUploadTrigger
          v-if="canUploadImage"
          variant="action"
          :has-image="hasCustomImage"
          :disabled="isUploadingImage"
          :loading="isUploadingThisImage"
          @select="emit('upload-image', $event)"
        />
        <BaseListActions
          :show-delete="canDelete"
          @edit="emit('edit', food)"
          @delete="emit('delete', food.id)"
        />
      </div>
    </template>
  </BaseListItem>
</template>
