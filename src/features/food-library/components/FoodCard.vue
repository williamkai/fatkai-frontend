<script setup lang="ts">
import { isIconImageUrlString } from '@/core/utils/iconDisplay'
import { resolveApiUrl } from '@/core/utils/url'

import type { FoodItem } from '../types'

const props = withDefaults(
  defineProps<{
    food: FoodItem
    /** emoji 或圖片 URL（http(s)、/ 開頭 public、副檔名） */
    icon?: string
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
  }>(),
  {
    icon: '/images/library/healthy-food.png',
    // Vue 對 optional boolean prop 完全沒傳時預設會 coerce 成 false，不是 undefined；
    // 這裡要保留三態語意（undefined = 走線上 canDelete 判斷），必須明確給 undefined 當預設值。
    localDeletable: undefined,
    canUploadImage: false,
    isUploadingImage: false,
    isUploadingThisImage: false,
  },
)

const displayIcon = computed(() => {
  return props.food.image_url ? resolveApiUrl(props.food.image_url) : props.icon
})

const isIconImageUrl = computed(() => isIconImageUrlString(displayIcon.value))
const hasCustomImage = computed(() => !!props.food.image_url)

const emit = defineEmits<{
  (e: 'edit', food: FoodItem): void
  (e: 'delete', id: number): void
  (e: 'upload-image', file: File): void
}>()

const fileInputRef = ref<HTMLInputElement | null>(null)
const triggerUpload = (): void => {
  fileInputRef.value?.click()
}
const onFileChange = (event: Event): void => {
  const target = event.target as HTMLInputElement
  const file = target.files?.[0]
  if (file) emit('upload-image', file)
  target.value = ''
}

const authStore = useAuthStore()
const isPrivate = computed(() => !props.food.is_public)
const canDelete = computed(() => {
  if (props.localDeletable !== undefined) return props.localDeletable
  if (authStore.isAdmin) return true
  const myId = authStore.user?.id
  const creatorId = props.food.creator_id
  return myId != null && creatorId != null && creatorId === myId
})

const gradientClass = computed(() => {
  const colors = [
    'from-orange-400 to-pink-500',
    'from-blue-400 to-indigo-500',
    'from-emerald-400 to-teal-500',
    'from-purple-400 to-fuchsia-500',
  ]
  return colors[props.food.id % colors.length]
})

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
        />
        <div
          v-else
          :class="`w-full h-full bg-linear-to-r ${gradientClass} flex items-center justify-center text-4xl`"
        >
          {{ displayIcon }}
        </div>

        <template v-if="canUploadImage">
          <!-- sr-only, not `hidden`：display:none 的 file input 在 iOS 已安裝 PWA（standalone）模式下
               選完照片後常常不會觸發 change，sr-only 讓元素留在 render tree 裡才會穩定觸發 -->
          <input
            ref="fileInputRef"
            type="file"
            accept="image/*"
            class="sr-only"
            @change="onFileChange"
            @click.stop
          />
          <!-- 還沒有自訂圖片（顯示預設圖示）：整塊可點擊上傳，引導設定第一張圖；上傳中強制顯示
               遮罩＋轉圈圖示，不能只靠 hover 才顯示，手機沒有 hover 狀態會完全看不出在跑 -->
          <button
            v-if="!hasCustomImage"
            type="button"
            aria-label="上傳代表圖片"
            title="上傳代表圖片"
            :disabled="isUploadingImage"
            @click.stop="triggerUpload"
            class="absolute inset-0 flex items-center justify-center transition-all disabled:cursor-not-allowed"
            :class="
              isUploadingThisImage
                ? 'bg-black/40 text-white'
                : 'bg-black/0 hover:bg-black/40 text-transparent hover:text-white'
            "
          >
            <el-icon v-if="isUploadingThisImage" class="text-2xl is-loading"
              ><i-ep-loading
            /></el-icon>
            <el-icon v-else class="text-2xl"><i-ep-upload /></el-icon>
          </button>
          <!-- 已有自訂圖片：角落小按鈕，不擋住點擊放大既有圖片的區域；桌面比照編輯/刪除，
               預設淡出、group-hover 才顯示，手機維持常駐可點；上傳中強制常駐顯示 -->
          <button
            v-else
            type="button"
            aria-label="更換代表圖片"
            title="更換代表圖片"
            :disabled="isUploadingImage"
            @click.stop="triggerUpload"
            class="absolute bottom-1 right-1 z-10 p-1.5 bg-white/90 dark:bg-zinc-800/90 text-gray-600 dark:text-gray-300 rounded-full shadow-sm hover:shadow-md hover:text-indigo-600 dark:hover:text-indigo-400 border border-gray-100 dark:border-zinc-700 transition-all active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed"
            :class="
              isUploadingThisImage
                ? 'opacity-100'
                : 'opacity-100 md:opacity-0 md:group-hover:opacity-100'
            "
          >
            <el-icon v-if="isUploadingThisImage" class="text-sm is-loading"
              ><i-ep-loading
            /></el-icon>
            <el-icon v-else class="text-sm"><i-ep-upload /></el-icon>
          </button>
        </template>
      </div>

      <!-- brand / private 標籤放在區塊右上角 -->
      <div class="absolute top-2 left-1 flex items-start gap-2">
        <span
          v-if="food.brand"
          class="bg-white/80 dark:bg-black/40 backdrop-blur-md text-gray-600 dark:text-gray-200 px-2 py-0.5 rounded text-[10px] font-bold tracking-wider shadow-sm truncate max-w-30"
        >
          {{ food.brand }}
        </span>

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
        <p class="text-xs text-gray-400 font-medium mt-1 truncate">
          一份：{{ food.serving_amount }}{{ food.serving_unit }}
        </p>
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
