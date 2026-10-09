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

const displayIcon = computed(() => {
  return props.food.image_url ? resolveApiUrl(props.food.image_url) : DEFAULT_FOOD_ICON
})

const isIconImageUrl = computed(() => isIconImageUrlString(displayIcon.value))
const hasCustomImage = computed(() => !!props.food.image_url)

const emit = defineEmits<{
  (e: 'edit', food: FoodItem): void
  (e: 'delete', id: number): void
  (e: 'upload-image', file: File): void
}>()

const sourceText = computed(() => foodSourceText(props.food))
const isPrivate = computed(() => !props.food.is_public)
const canDelete = useCatalogCanDelete(
  () => props.localDeletable,
  () => props.food.creator_id,
  () => props.food.is_public && props.food.parent_id === null,
)

/**
 * 長條圖寬度：依「蛋白／碳水／脂肪貢獻的熱量」佔三者熱量總和的比例（P、C 各 4 kcal/g，F 9 kcal/g）。
 * 僅供 UI 呈現，與後端儲存無關；若三者皆為 0 則不顯示填充。
 */
const macroCalorieBarWidth = computed(() => {
  const p = Math.max(0, props.food.protein) * 4
  const c = Math.max(0, props.food.carbohydrates) * 4
  const f = Math.max(0, props.food.fat) * 9
  const total = p + c + f
  if (total <= 0) {
    return { protein: 0, carbs: 0, fat: 0 }
  }
  return {
    protein: (p / total) * 100,
    carbs: (c / total) * 100,
    fat: (f / total) * 100,
  }
})
</script>

<template>
  <BaseCard no-padding class="flex flex-col h-full group relative">
    <!-- 圖片區：底色襯底，圖片固定尺寸置中留白，不隨卡片寬度拉伸 -->
    <div class="bg-gray-50 dark:bg-zinc-900/40 relative flex items-center justify-center py-5">
      <div class="w-22 h-22 rounded-xl overflow-hidden shrink-0 shadow-sm relative">
        <el-image
          v-if="isIconImageUrl"
          :src="displayIcon"
          :preview-src-list="[displayIcon]"
          preview-teleported
          fit="cover"
          alt=""
          class="w-full h-full"
        >
          <!-- 外部圖片（如全家）可能換路徑、被防盜連結或離線時載入失敗：退回預設圖示，不報錯 -->
          <template #error>
            <img :src="DEFAULT_FOOD_ICON" alt="" class="w-full h-full object-cover" />
          </template>
        </el-image>
        <div v-else class="w-full h-full flex items-center justify-center text-4xl">
          {{ displayIcon }}
        </div>

        <BaseImageUploadTrigger
          v-if="canUploadImage"
          variant="card"
          :has-image="hasCustomImage"
          :disabled="isUploadingImage"
          :loading="isUploadingThisImage"
          @select="emit('upload-image', $event)"
        />
      </div>

      <!-- private 標籤放在區塊左上角 -->
      <div class="absolute top-2 left-1 flex items-start gap-2">
        <span
          v-if="isPrivate"
          class="bg-white/80 dark:bg-black/40 backdrop-blur-md text-gray-600 dark:text-gray-200 px-2 py-0.5 rounded text-[10px] font-bold flex items-center gap-1 shadow-sm"
        >
          <el-icon><i-ep-lock /></el-icon>
        </span>
      </div>
    </div>

    <!-- 分隔：用底色差異自然形成分界，不額外畫線 -->
    <div class="p-5 flex-1 flex flex-col">
      <div class="mb-3">
        <FoodNameDisplay
          :name="food.name"
          tag-class="font-bold text-gray-900 dark:text-gray-100 text-lg leading-tight"
        />
        <!-- 來源（廠商｜品牌）直接用後端的 source_label，第二行淡色小字 -->
        <p
          v-if="sourceText"
          class="text-xs text-gray-400 font-medium mt-1 truncate"
          :title="sourceText"
        >
          {{ sourceText }}
        </p>
        <p class="text-xs text-gray-400 font-medium mt-1 truncate">
          一份：{{ food.serving_amount }}{{ food.serving_unit }}
        </p>
        <FoodMetaInfo :food="food" :allergen-labels="allergenLabels" class="mt-2" />
      </div>

      <div class="flex items-end gap-1 mb-4">
        <span class="text-3xl font-black text-gray-800 dark:text-white">
          {{ food.calories }}
        </span>
        <span class="text-xs text-gray-400 font-bold mb-1.5">kcal</span>
        <div class="flex-1 h-px bg-gray-100 dark:bg-zinc-700 mb-2 ml-2"></div>
      </div>

      <div class="space-y-2 mt-auto">
        <div>
          <div class="flex justify-between text-[10px] text-gray-500 mb-0.5">
            <span class="font-bold">Protein</span>
            <span class="font-bold text-gray-700 dark:text-gray-300">{{ food.protein }}g</span>
          </div>
          <div class="h-1.5 w-full bg-gray-100 dark:bg-zinc-700 rounded-full overflow-hidden">
            <div
              class="h-full bg-red-400 rounded-full min-w-0 transition-[width] duration-300 ease-out"
              :style="{ width: `${macroCalorieBarWidth.protein}%` }"
            ></div>
          </div>
        </div>

        <div class="grid grid-cols-2 gap-3">
          <div>
            <div class="flex justify-between text-[10px] text-gray-500 mb-0.5">
              <span>Carbs</span>
              <span class="font-bold text-gray-700 dark:text-gray-300"
                >{{ food.carbohydrates }}g</span
              >
            </div>
            <div class="h-1.5 w-full bg-gray-100 dark:bg-zinc-700 rounded-full overflow-hidden">
              <div
                class="h-full bg-blue-400 rounded-full min-w-0 transition-[width] duration-300 ease-out"
                :style="{ width: `${macroCalorieBarWidth.carbs}%` }"
              ></div>
            </div>
          </div>
          <div>
            <div class="flex justify-between text-[10px] text-gray-500 mb-0.5">
              <span>Fat</span>
              <span class="font-bold text-gray-700 dark:text-gray-300">{{ food.fat }}g</span>
            </div>
            <div class="h-1.5 w-full bg-gray-100 dark:bg-zinc-700 rounded-full overflow-hidden">
              <div
                class="h-full bg-yellow-400 rounded-full min-w-0 transition-[width] duration-300 ease-out"
                :style="{ width: `${macroCalorieBarWidth.fat}%` }"
              ></div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <BaseCardActions
      class="top-3 right-3"
      :show-delete="canDelete"
      @edit="emit('edit', food)"
      @delete="emit('delete', food.id)"
    />
  </BaseCard>
</template>
