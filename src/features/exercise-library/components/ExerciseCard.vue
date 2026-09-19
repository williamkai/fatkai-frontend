<script setup lang="ts">
import { isIconImageUrlString } from '@/core/utils/iconDisplay'
import { resolveApiUrl } from '@/core/utils/url'
import {
  resolveExercisePartGradient,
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
 *  跟 FoodCard.vue 的 hasCustomImage 同一套邏輯。 */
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

const gradientClass = computed(() => resolveExercisePartGradient(props.exercise.part))
const isPrivate = computed(() => !props.exercise.is_public)

const authStore = useAuthStore()
const canDelete = computed(() => {
  if (props.localDeletable !== undefined) return props.localDeletable
  if (authStore.isAdmin) return true
  const myId = authStore.user?.id
  const creatorId = props.exercise.creator_id
  return myId != null && creatorId != null && creatorId === myId
})
</script>

<template>
  <BaseCard no-padding class="flex flex-col h-full group relative">
    <!-- 圖片區：中型置中圖（128px），部位漸層當底色延續識別風格 -->
    <div :class="`bg-linear-to-br ${gradientClass} relative flex items-center justify-center py-6`">
      <div
        class="w-32 h-32 bg-white dark:bg-zinc-800 rounded-2xl shadow-md flex items-center justify-center text-4xl overflow-hidden shrink-0 relative"
      >
        <el-image
          v-if="isIconImageUrl"
          :src="displayIcon"
          :preview-src-list="[displayIcon]"
          preview-teleported
          fit="cover"
          alt=""
          class="h-full w-full"
        />
        <span v-else>{{ displayIcon }}</span>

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
          <!-- 已有圖片：角落小按鈕，不擋住點擊放大既有圖片的區域；桌面比照編輯/刪除，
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

      <div class="absolute top-3 left-3 right-3 flex items-start gap-2">
        <span
          class="bg-white/20 backdrop-blur-md text-white px-2 py-0.5 rounded text-[10px] font-bold tracking-wider shadow-sm"
        >
          {{ exercise.part || '全身' }}
        </span>

        <span
          v-if="isPrivate"
          class="bg-black/20 backdrop-blur-md text-white px-2 py-0.5 rounded text-[10px] font-bold flex items-center gap-1 shadow-sm ml-auto"
        >
          <el-icon><i-ep-lock /></el-icon>
        </span>
      </div>
    </div>

    <div class="p-5 flex-1 flex flex-col">
      <div class="mb-3">
        <h3
          class="font-bold text-gray-900 dark:text-gray-100 text-lg leading-tight line-clamp-1"
          :title="exercise.name"
        >
          {{ exercise.name }}
        </h3>
        <p class="text-xs text-gray-400 font-medium mt-1">
          {{ exercise.exercise_type || '自由重量' }}
        </p>
      </div>

      <div class="mt-auto">
        <div
          v-if="exercise.description"
          class="text-xs text-gray-500 dark:text-gray-400 bg-gray-50 dark:bg-zinc-900/50 p-2.5 rounded-xl line-clamp-2 min-h-11 leading-relaxed border border-gray-50 dark:border-zinc-800"
        >
          {{ exercise.description }}
        </div>
        <div v-else class="text-xs text-gray-300 italic p-2.5 min-h-11 flex items-center">
          暫無筆記...
        </div>
      </div>
    </div>

    <BaseCardActions
      class="top-3 right-3"
      :show-delete="canDelete"
      @edit="emit('edit', exercise)"
      @delete="emit('delete', exercise.id)"
    />
  </BaseCard>
</template>
