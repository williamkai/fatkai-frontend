<script setup lang="ts">
import { isIconImageUrlString } from '@/core/utils/iconDisplay'
import { resolveApiUrl } from '@/core/utils/url'
import {
  resolveExercisePartDotColor,
  resolveExercisePartIcon,
} from '../constants/exercisePartIcons'
import type { ExerciseItem } from '../types'

const props = withDefaults(
  defineProps<{
    exercise: ExerciseItem
    /** 未傳則依 exercise.part 自動對應圖示 */
    icon?: string
    /** 離線模式下由外層算好「這筆能不能在本機直接刪除」，蓋過下方線上模式的 canDelete 判斷；
     *  線上模式不傳，維持既有的 creator/admin 判斷 */
    localDeletable?: boolean
    /** 是否顯示「上傳代表圖片」的圖片遮罩；由外層依模組權限計算（見 useExerciseImageUpload
     *  呼叫端），挑選動作用的 ExerciseSelectorDrawer 不傳，維持關閉 */
    canUploadImage?: boolean
    /** 是否有圖片上傳正在進行中（全域鎖，不分哪一筆）；true 時 disable 按鈕並提示，
     *  避免使用者重複點擊觸發第二次選檔卻被 composable 內部靜默擋下、毫無視覺回饋 */
    isUploadingImage?: boolean
    /** 目前這一筆是不是正在上傳中的那一筆；true 時把上傳圖示換成轉圈動畫，比照 Admin
     *  後臺上傳中的視覺回饋，避免手機上選完圖片後畫面完全沒反應、無從判斷是否卡住 */
    isUploadingThisImage?: boolean
  }>(),
  {
    // Vue 對 optional boolean prop 完全沒傳時預設會 coerce 成 false，不是 undefined；
    // 這裡要保留三態語意（undefined = 走線上 canDelete 判斷），必須明確給 undefined 當預設值。
    localDeletable: undefined,
    canUploadImage: false,
    isUploadingImage: false,
    isUploadingThisImage: false,
  },
)

const displayIcon = computed(() => {
  if (props.exercise.image_url) {
    return resolveApiUrl(props.exercise.image_url)
  }

  return props.icon ?? resolveExercisePartIcon(props.exercise.part)
})

const isIconImageUrl = computed(() => isIconImageUrlString(displayIcon.value))
/** 「有沒有自訂圖片」不能用 isIconImageUrl 判斷：resolveExercisePartIcon 對已知部位一律回傳
 *  PNG 圖片路徑（不是 emoji），isIconImageUrl 幾乎恆為 true。要用 image_url 是否有值判斷，
 *  跟 FoodListItem.vue 的 hasCustomImage 同一套邏輯。 */
const hasCustomImage = computed(() => !!props.exercise.image_url)

const emit = defineEmits<{
  (e: 'edit', item: ExerciseItem): void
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
const canDelete = computed(() => {
  if (props.localDeletable !== undefined) return props.localDeletable
  if (authStore.isAdmin) return true
  const myId = authStore.user?.id
  const creatorId = props.exercise.creator_id
  return myId != null && creatorId != null && creatorId === myId
})

const partColorClass = computed(() => resolveExercisePartDotColor(props.exercise.part))
</script>

<template>
  <BaseListItem>
    <template #prefix>
      <div
        class="w-10 h-10 rounded-full bg-orange-50 dark:bg-orange-900/20 flex items-center justify-center text-lg relative overflow-hidden shrink-0"
      >
        <el-image
          v-if="isIconImageUrl"
          :src="displayIcon"
          :preview-src-list="[displayIcon]"
          preview-teleported
          fit="contain"
          alt=""
          class="h-full w-full p-0.5"
        />
        <span v-else>{{ displayIcon }}</span>
        <div
          :class="`absolute -bottom-1 -right-1 w-3 h-3 rounded-full border-2 border-white dark:border-zinc-800 ${partColorClass}`"
        ></div>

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
          <!-- 還沒有自訂圖片（顯示部位圖示）：整塊可點擊上傳，引導設定第一張圖；上傳中強制顯示
               遮罩＋轉圈圖示，不能只靠 hover 才顯示，手機沒有 hover 狀態會完全看不出在跑 -->
          <button
            v-if="!hasCustomImage"
            type="button"
            aria-label="上傳代表圖片"
            title="上傳代表圖片"
            :disabled="isUploadingImage"
            @click.stop="triggerUpload"
            class="absolute inset-0 flex items-center justify-center rounded-full transition-all disabled:cursor-not-allowed"
            :class="
              isUploadingThisImage
                ? 'bg-black/40 text-white'
                : 'bg-black/0 hover:bg-black/40 text-transparent hover:text-white'
            "
          >
            <el-icon v-if="isUploadingThisImage" class="text-xs is-loading"
              ><i-ep-loading
            /></el-icon>
            <el-icon v-else class="text-xs"><i-ep-upload /></el-icon>
          </button>
        </template>
      </div>
    </template>

    <div class="grid grid-cols-12 gap-4 items-center">
      <div class="col-span-12 sm:col-span-5">
        <div class="flex items-center gap-2">
          <h3 class="font-bold text-gray-900 dark:text-gray-100 truncate">
            {{ exercise.name }}
          </h3>
          <el-icon v-if="!exercise.is_public" class="text-amber-500 text-xs">
            <i-ep-lock />
          </el-icon>
        </div>
        <p class="text-xs text-gray-400">{{ exercise.exercise_type || '未分類器材' }}</p>
      </div>

      <div class="col-span-6 sm:col-span-3">
        <span
          class="inline-block px-2 py-0.5 rounded text-[10px] font-bold bg-gray-100 dark:bg-zinc-700 text-gray-500 dark:text-gray-300"
        >
          {{ exercise.part || '全身' }}
        </span>
      </div>

      <div class="col-span-6 sm:col-span-4 text-xs text-gray-400 truncate">
        {{ exercise.description || '無描述' }}
      </div>
    </div>

    <template #suffix>
      <!-- 桌面比照 BaseListActions（編輯/刪除）：預設淡出、group-hover 才顯示，手機維持常駐可點 -->
      <div
        class="flex items-center gap-1 transition-opacity duration-200 opacity-100 md:opacity-0 md:group-hover:opacity-100"
      >
        <!-- 一律顯示，不受有無圖片影響：有圖時是獨立按鈕（不疊在小頭像上擋住點擊放大），
             沒圖時跟頭像本身的可點擊上傳並存，兩種入口都能用，版位也不會因為有沒有圖而跳動 -->
        <button
          v-if="canUploadImage"
          type="button"
          :aria-label="hasCustomImage ? '更換代表圖片' : '上傳代表圖片'"
          :title="hasCustomImage ? '更換代表圖片' : '上傳代表圖片'"
          :disabled="isUploadingImage"
          @click.stop="triggerUpload"
          class="p-2 text-gray-400 hover:text-indigo-600 hover:bg-indigo-50 dark:hover:bg-zinc-700 rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <el-icon v-if="isUploadingThisImage" :size="16" class="is-loading"
            ><i-ep-loading
          /></el-icon>
          <el-icon v-else :size="16"><i-ep-upload /></el-icon>
        </button>
        <BaseListActions
          :show-delete="canDelete"
          @edit="emit('edit', exercise)"
          @delete="emit('delete', exercise.id)"
        />
      </div>
    </template>
  </BaseListItem>
</template>
