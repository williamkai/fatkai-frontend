<script setup lang="ts">
/**
 * 首頁數據洞察卡片的小型導覽：截圖 + 說明分步驟輪播，左右箭頭／鍵盤 ←→／手機左右滑切換。
 * 開啟時依 insight.guideType 向後端取站方導覽文章；最後一步「看完整指南」優先轉跳第一篇文章，
 * 沒有文章或讀取失敗時退回前端寫死的 insight.guideRoute，兩者皆無則顯示撰寫中提示。
 * 截圖點擊放大沿用食物庫等處的 el-image 預覽；預覽開啟時暫停 ←→ 換步與 Esc 關閉彈窗，
 * 避免在預覽後方偷偷換步或一次關掉兩層。
 */
import { useMediaQuery } from '@/core/device/useMediaQuery'
import type { RouteLocationRaw } from 'vue-router'
import type { DataInsight } from '../data/insightTours'

const props = defineProps<{
  visible: boolean
  insight: DataInsight | null
}>()

const emit = defineEmits<{
  (e: 'update:visible', val: boolean): void
}>()

const SWIPE_THRESHOLD_PX = 40

const isMobile = useMediaQuery('(max-width: 639px)')
const currentIndex = ref(0)
const isPreviewOpen = ref(false)
const { guideNotes, isLoading: isGuideLoading, loadGuideNotes } = usePublicGuideNotes()

const dialogVisible = computed<boolean>({
  get: () => props.visible,
  set: (val) => emit('update:visible', val),
})

const steps = computed(() => props.insight?.steps ?? [])
const currentStep = computed(() => steps.value[currentIndex.value] ?? null)
const isFirst = computed(() => currentIndex.value === 0)
const isLast = computed(() => currentIndex.value >= steps.value.length - 1)

const guideTarget = computed<RouteLocationRaw | null>(() =>
  resolveGuideTarget(guideNotes.value, props.insight?.guideRoute ?? null),
)

const preloadImage = (index: number): void => {
  const src = steps.value[index]?.image
  if (src) new Image().src = src
}

const goTo = (index: number): void => {
  if (index < 0 || index >= steps.value.length) return
  currentIndex.value = index
  preloadImage(index + 1)
}
const goPrev = (): void => goTo(currentIndex.value - 1)
const goNext = (): void => goTo(currentIndex.value + 1)

watch(
  () => props.visible,
  (val) => {
    if (!val) return
    currentIndex.value = 0
    isPreviewOpen.value = false
    preloadImage(1)
    if (props.insight?.guideType) {
      // 失敗時最後一步已有備援呈現（寫死指南或「撰寫中」），開啟彈窗當下不另外打擾
      void loadGuideNotes(props.insight.guideType, { errorMessage: null })
    } else guideNotes.value = []
  },
)

const handleKeydown = (event: KeyboardEvent): void => {
  if (!props.visible || isPreviewOpen.value) return
  if (event.key === 'ArrowLeft') goPrev()
  else if (event.key === 'ArrowRight') goNext()
}

onMounted(() => window.addEventListener('keydown', handleKeydown))
onUnmounted(() => window.removeEventListener('keydown', handleKeydown))

let touchStartX: number | null = null
const handleTouchStart = (event: TouchEvent): void => {
  touchStartX = event.touches[0]?.clientX ?? null
}
const handleTouchEnd = (event: TouchEvent): void => {
  const endX = event.changedTouches[0]?.clientX
  if (touchStartX === null || endX === undefined) return
  const deltaX = endX - touchStartX
  touchStartX = null
  if (Math.abs(deltaX) < SWIPE_THRESHOLD_PX) return
  if (deltaX < 0) goNext()
  else goPrev()
}
</script>

<template>
  <el-dialog
    v-model="dialogVisible"
    :fullscreen="isMobile"
    width="720px"
    align-center
    append-to-body
    :close-on-press-escape="!isPreviewOpen"
    class="app-custom-dialog insight-tour-dialog"
    :title="insight?.title ?? ''"
  >
    <div v-if="insight && currentStep" class="flex flex-1 min-h-0 flex-col gap-4">
      <div
        class="relative flex flex-1 min-h-0 flex-col sm:block sm:flex-none"
        @touchstart.passive="handleTouchStart"
        @touchend.passive="handleTouchEnd"
      >
        <div
          class="relative flex-1 min-h-0 sm:flex-none sm:aspect-16/10 w-full overflow-hidden rounded-2xl border border-gray-100 dark:border-zinc-700 bg-gray-50 dark:bg-zinc-900 flex items-center justify-center"
        >
          <Transition name="tour-fade" mode="out-in">
            <el-image
              v-if="currentStep.image"
              :key="currentStep.image"
              :src="currentStep.image"
              :alt="currentStep.title"
              :preview-src-list="[currentStep.image]"
              preview-teleported
              hide-on-click-modal
              fit="contain"
              class="h-full w-full cursor-zoom-in"
              @show="isPreviewOpen = true"
              @close="isPreviewOpen = false"
            />
            <div
              v-else
              :key="`placeholder-${currentIndex}`"
              class="flex flex-col items-center gap-3 text-gray-400 dark:text-gray-500"
            >
              <img :src="insight.icon" alt="" class="w-14 h-14 object-contain opacity-60" />
              <span class="text-sm font-bold">截圖準備中</span>
            </div>
          </Transition>
          <span
            v-if="currentStep.image"
            class="pointer-events-none absolute right-2 bottom-2 inline-flex items-center gap-1 rounded-full bg-black/55 px-2.5 py-1 text-xs font-bold text-white"
            aria-hidden="true"
          >
            <el-icon><i-ep-zoom-in /></el-icon>
            點圖放大
          </span>
        </div>

        <!-- Desktop side arrows -->
        <button
          v-if="!isFirst"
          type="button"
          class="absolute top-1/2 -translate-y-1/2 h-10 w-10 items-center justify-center rounded-full bg-white text-gray-700 shadow-lg hover:text-indigo-600 dark:bg-zinc-800 dark:text-gray-200 dark:hover:text-indigo-400 transition-colors hidden sm:flex -left-5"
          aria-label="上一步"
          @click="goPrev"
        >
          <el-icon><i-ep-arrow-left /></el-icon>
        </button>
        <button
          v-if="!isLast"
          type="button"
          class="absolute top-1/2 -translate-y-1/2 h-10 w-10 items-center justify-center rounded-full bg-white text-gray-700 shadow-lg hover:text-indigo-600 dark:bg-zinc-800 dark:text-gray-200 dark:hover:text-indigo-400 transition-colors hidden sm:flex -right-5"
          aria-label="下一步"
          @click="goNext"
        >
          <el-icon><i-ep-arrow-right /></el-icon>
        </button>
      </div>

      <div class="min-h-18 space-y-1.5" aria-live="polite">
        <h3 class="text-lg font-extrabold text-gray-950 dark:text-white">
          {{ currentStep.title }}
        </h3>
        <p class="text-sm leading-relaxed text-gray-600 dark:text-gray-400">
          {{ currentStep.description }}
        </p>
      </div>

      <div class="flex items-center justify-between gap-3">
        <!-- Mobile prev (keeps layout stable with invisible placeholder) -->
        <button
          type="button"
          class="inline-flex h-11 w-11 items-center justify-center rounded-full border border-gray-200 text-gray-700 dark:border-zinc-700 dark:text-gray-200 sm:hidden"
          :class="{ invisible: isFirst }"
          aria-label="上一步"
          @click="goPrev"
        >
          <el-icon><i-ep-arrow-left /></el-icon>
        </button>

        <div class="flex items-center gap-2" role="tablist" aria-label="導覽步驟">
          <button
            v-for="(step, index) in steps"
            :key="step.title"
            type="button"
            role="tab"
            :aria-selected="index === currentIndex"
            :aria-label="`第 ${index + 1} 步：${step.title}`"
            class="h-2 rounded-full transition-all duration-300"
            :class="
              index === currentIndex
                ? 'w-6 bg-indigo-600 dark:bg-indigo-400'
                : 'w-2 bg-gray-300 hover:bg-gray-400 dark:bg-zinc-600 dark:hover:bg-zinc-500'
            "
            @click="goTo(index)"
          />
          <span class="ml-2 text-xs font-bold tabular-nums text-gray-400">
            {{ currentIndex + 1 }} / {{ steps.length }}
          </span>
        </div>

        <div class="flex items-center justify-end sm:min-w-32">
          <template v-if="isLast">
            <span
              v-if="isGuideLoading"
              class="text-xs font-bold text-gray-400 dark:text-gray-500"
              role="status"
            >
              讀取指南中…
            </span>
            <RouterLink
              v-else-if="guideTarget"
              :to="guideTarget"
              class="inline-flex items-center gap-1 rounded-full bg-indigo-600 px-4 py-2 text-sm font-bold text-white hover:bg-indigo-700 transition-colors"
              @click="dialogVisible = false"
            >
              看完整指南 →
            </RouterLink>
            <span v-else class="text-xs font-bold text-gray-400 dark:text-gray-500">
              完整指南撰寫中
            </span>
          </template>
          <button
            v-else
            type="button"
            class="inline-flex h-11 w-11 items-center justify-center rounded-full border border-gray-200 text-gray-700 dark:border-zinc-700 dark:text-gray-200 sm:hidden"
            aria-label="下一步"
            @click="goNext"
          >
            <el-icon><i-ep-arrow-right /></el-icon>
          </button>
        </div>
      </div>
    </div>
  </el-dialog>
</template>

<style scoped>
.tour-fade-enter-active,
.tour-fade-leave-active {
  transition: opacity 0.18s ease;
}
.tour-fade-enter-from,
.tour-fade-leave-to {
  opacity: 0;
}
</style>

<style>
/* 手機 fullscreen：body 撐滿剩餘高度，圖片框吃掉多餘空間，說明與導覽按鈕貼底；
   dialog append-to-body，scoped 樣式碰不到，因此用非 scoped 並以專屬 class 限定範圍 */
.insight-tour-dialog.is-fullscreen {
  display: flex;
  flex-direction: column;
  padding-bottom: calc(var(--el-dialog-padding-primary, 16px) + env(safe-area-inset-bottom));
}
.insight-tour-dialog.is-fullscreen .el-dialog__body {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
}
</style>
