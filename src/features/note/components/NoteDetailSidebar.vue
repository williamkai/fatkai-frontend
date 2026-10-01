<script setup lang="ts">
const props = withDefaults(
  defineProps<{
    toc: BaseTocItem[]
    // 讓父元件可以自訂滾動監聽的目標，預設為筆記的 Vditor 標題
    selector?: string
    // 控制是否顯示特定按鈕 (例如筆記需要編輯/刪除，指南不需要)
    showEditActions?: boolean
  }>(),
  {
    selector:
      '.vditor-reset h1, .vditor-reset h2, .vditor-reset h3, .vditor-reset h4, .vditor-reset h5, .vditor-reset h6',
    showEditActions: true, // 預設相容舊筆記行為
  },
)

const emit = defineEmits<{
  (e: 'jump', item: TocNode): void // ★ 重要變更：改為拋出整個 item
  (e: 'goback'): void
  (e: 'edit'): void
  (e: 'delete'): void
}>()

const isMenuOpen = ref(false)

// 使用共用的 useAppToc，並將 props.selector 傳入
const {
  processedToc,
  collapsedNodes,
  activeIndex,
  isAllExpanded,
  toggleCollapse,
  toggleAllCollapse,
  isVisible,
} = useAppToc(() => props.toc, {
  selector: props.selector,
  offsetTop: 150,
})

// ★ 重要變更：接收整個 item 並往上拋
const handleJump = (item: TocNode): void => {
  emit('jump', item)
  // 手機的目錄面板選完章節就關閉，否則面板會一直蓋在內文上；桌機的目錄不受 isMenuOpen 影響
  isMenuOpen.value = false
}

const scrollToTop = (): void => {
  window.scrollTo({ top: 0, behavior: 'smooth' })
}

const scrollToBottom = (): void => {
  window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' })
}
</script>

<template>
  <div class="app-sticky-sidebar-viewport hidden lg:flex flex-col bg-transparent p-2">
    <div class="pb-0.5 mb-0.5 border-b border-gray-100 dark:border-zinc-800 shrink-0">
      <h3
        class="font-bold text-gray-900 dark:text-white flex items-center justify-center m-0 text-lg tracking-widest"
      >
        <el-icon class="mr-2"><i-ep-reading /></el-icon> 目錄
      </h3>
    </div>

    <div
      class="flex items-center justify-center gap-2 pb-0.5 mb-0.5 border-b border-gray-100 dark:border-zinc-800 shrink-0"
    >
      <button
        type="button"
        aria-label="回到頂部"
        @click="scrollToTop"
        class="p-2 text-gray-400 hover:text-indigo-600 hover:bg-indigo-50 dark:hover:bg-zinc-800 rounded-lg transition-all"
        title="回到頂部"
      >
        <el-icon><i-ep-top /></el-icon>
      </button>
      <button
        type="button"
        aria-label="滾到底部"
        @click="scrollToBottom"
        class="p-2 text-gray-400 hover:text-indigo-600 hover:bg-indigo-50 dark:hover:bg-zinc-800 rounded-lg transition-all"
        title="滾到底部"
      >
        <el-icon><i-ep-bottom /></el-icon>
      </button>
      <button
        v-if="processedToc.length > 0"
        type="button"
        :aria-label="isAllExpanded ? '全部收合' : '全部展開'"
        @click="toggleAllCollapse"
        class="p-2 text-gray-400 hover:text-indigo-600 hover:bg-indigo-50 dark:hover:bg-zinc-800 rounded-lg transition-all"
        :title="isAllExpanded ? '全部收合' : '全部展開'"
      >
        <el-icon><i-ep-fold v-if="isAllExpanded" /><i-ep-expand v-else /></el-icon>
      </button>

      <div class="w-px h-4 bg-gray-200 dark:bg-zinc-700 mx-1"></div>

      <button
        type="button"
        aria-label="回上一頁"
        @click="emit('goback')"
        class="p-1 text-gray-400 hover:text-indigo-600 hover:bg-indigo-50 dark:hover:bg-zinc-800 rounded-lg transition-all"
        title="回上一頁"
      >
        <el-icon><i-ep-back /></el-icon>
      </button>

      <template v-if="showEditActions">
        <button
          type="button"
          aria-label="編輯筆記"
          @click="emit('edit')"
          class="p-1 text-gray-400 hover:text-indigo-600 hover:bg-indigo-50 dark:hover:bg-zinc-800 rounded-lg transition-all"
          title="編輯"
        >
          <el-icon><i-ep-edit /></el-icon>
        </button>
        <button
          type="button"
          aria-label="刪除筆記"
          @click="emit('delete')"
          class="p-1 text-gray-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-all"
          title="刪除"
        >
          <el-icon><i-ep-delete /></el-icon>
        </button>
      </template>
    </div>

    <div class="px-2 py-2 border-b border-gray-100 dark:border-zinc-800 shrink-0">
      <NoteFontSizeControl compact />
    </div>

    <div class="overflow-y-auto custom-scrollbar pr-2 flex-1 relative">
      <BaseTocList
        :processed-toc="processedToc"
        :collapsed-nodes="collapsedNodes"
        :active-index="activeIndex"
        :is-visible="isVisible"
        :is-mobile="false"
        @jump="handleJump"
        @toggle="toggleCollapse"
      />
    </div>
  </div>

  <div class="lg:hidden">
    <transition name="pop-up">
      <div
        v-show="isMenuOpen"
        class="app-fab-panel-glass fixed right-4 w-54 h-80 max-h-[60vh] flex flex-col bg-white/20 dark:bg-[#1c1c1e]/20 backdrop-blur-sm rounded-2xl shadow-[0_8px_30px_rgb(0,0,0,0.12)] border border-white/60 dark:border-white/10 overflow-hidden"
      >
        <div
          class="p-3 pb-0.5 mb-0.5 border-b border-gray-200/50 dark:border-zinc-700/50 shrink-0 bg-white/40 dark:bg-zinc-900/40"
        >
          <div class="flex items-center justify-center">
            <span class="font-bold text-sm text-gray-900 dark:text-white flex items-center">
              <el-icon class="mr-1.5"><i-ep-reading /></el-icon> 目錄
            </span>
          </div>
        </div>

        <div
          class="px-3 pb-0.5 mb-0.5 border-b border-gray-200/50 dark:border-zinc-700/50 shrink-0 flex items-center justify-between"
        >
          <div class="flex items-center gap-0.5">
            <button
              type="button"
              aria-label="回到頂部"
              @click="scrollToTop"
              class="p-1.5 text-gray-500 hover:text-indigo-600 hover:bg-indigo-50 dark:text-gray-400 dark:hover:bg-zinc-700 rounded-lg transition-all"
              title="回到頂部"
            >
              <el-icon><i-ep-top /></el-icon>
            </button>
            <button
              type="button"
              aria-label="滾到底部"
              @click="scrollToBottom"
              class="p-1.5 text-gray-500 hover:text-indigo-600 hover:bg-indigo-50 dark:text-gray-400 dark:hover:bg-zinc-700 rounded-lg transition-all"
              title="滾到底部"
            >
              <el-icon><i-ep-bottom /></el-icon>
            </button>
            <button
              v-if="processedToc.length > 0"
              type="button"
              :aria-label="isAllExpanded ? '全部收合' : '全部展開'"
              @click="toggleAllCollapse"
              class="p-1.5 text-gray-500 hover:text-indigo-600 hover:bg-indigo-50 dark:text-gray-400 dark:hover:bg-zinc-700 rounded-lg transition-all"
              :title="isAllExpanded ? '全部收合' : '全部展開'"
            >
              <el-icon><i-ep-fold v-if="isAllExpanded" /><i-ep-expand v-else /></el-icon>
            </button>
          </div>

          <div class="flex items-center gap-0.5">
            <button
              type="button"
              aria-label="返回上一頁"
              @click="emit('goback')"
              class="group p-2 text-gray-500 hover:text-indigo-600 hover:bg-indigo-50 dark:text-gray-400 dark:hover:bg-zinc-700/50 rounded-xl transition-all duration-200 active:scale-90"
              title="返回上一頁"
            >
              <el-icon class="transition-transform group-hover:-translate-x-0.5">
                <i-ep-back />
              </el-icon>
            </button>

            <template v-if="showEditActions">
              <button
                type="button"
                aria-label="編輯筆記"
                @click="emit('edit')"
                class="p-1.5 text-gray-500 hover:text-indigo-600 hover:bg-indigo-50 dark:text-gray-400 dark:hover:bg-zinc-700 rounded-lg transition-all"
                title="編輯"
              >
                <el-icon class="transition-transform group-hover:-translate-x-0.5"
                  ><i-ep-edit
                /></el-icon>
              </button>
              <button
                type="button"
                aria-label="刪除筆記"
                @click="emit('delete')"
                class="p-1.5 text-gray-500 hover:text-red-500 hover:bg-red-50 dark:text-gray-400 dark:hover:bg-red-900/30 rounded-lg transition-all"
                title="刪除"
              >
                <el-icon><i-ep-delete /></el-icon>
              </button>
            </template>
          </div>
        </div>

        <div class="px-3 py-2 border-b border-gray-200/50 dark:border-zinc-700/50 shrink-0">
          <NoteFontSizeControl compact />
        </div>

        <div class="p-2 overflow-y-auto custom-scrollbar flex-1 relative">
          <BaseTocList
            :processed-toc="processedToc"
            :collapsed-nodes="collapsedNodes"
            :active-index="activeIndex"
            :is-visible="isVisible"
            :is-mobile="true"
            @jump="handleJump"
            @toggle="toggleCollapse"
          />
        </div>
      </div>
    </transition>

    <button
      type="button"
      :aria-label="isMenuOpen ? '關閉筆記目錄' : '開啟筆記目錄'"
      :aria-expanded="isMenuOpen"
      @click="isMenuOpen = !isMenuOpen"
      class="app-fab-glass"
    >
      <el-icon
        :size="24"
        class="transition-transform duration-300"
        :class="isMenuOpen ? 'rotate-180 scale-110' : 'rotate-0'"
      >
        <i-ep-close v-if="isMenuOpen" />
        <i-ep-menu v-else />
      </el-icon>
    </button>
  </div>
</template>

<style scoped>
/* 保持原樣式不變 */
.custom-scrollbar::-webkit-scrollbar {
  width: 4px;
}
.custom-scrollbar::-webkit-scrollbar-track {
  background: transparent;
}
.custom-scrollbar::-webkit-scrollbar-thumb {
  background-color: #cbd5e1;
  border-radius: 4px;
}
.dark .custom-scrollbar::-webkit-scrollbar-thumb {
  background-color: #475569;
}
.pop-up-enter-active,
.pop-up-leave-active {
  transition: all 0.35s cubic-bezier(0.34, 1.56, 0.64, 1);
  transform-origin: bottom right;
}
.pop-up-enter-from,
.pop-up-leave-to {
  opacity: 0;
  transform: scale(0.8) translateY(20px);
}
</style>
