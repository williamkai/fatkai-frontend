<script setup lang="ts">
const props = defineProps<{
  toc: { level: number; text: string }[]
}>()
const emit = defineEmits<{
  (e: 'jump', index: number): void
  (e: 'goback'): void
  (e: 'edit'): void
  (e: 'delete'): void
}>()

const isMenuOpen = ref(false)

const {
  processedToc,
  collapsedNodes,
  activeIndex,
  isAllExpanded,
  toggleCollapse,
  toggleAllCollapse,
  isVisible,
} = useNoteToc(() => props.toc)
const handleJump = (index: number) => {
  emit('jump', index)
}
const scrollToTop = () => {
  window.scrollTo({ top: 0, behavior: 'smooth' })
}

const scrollToBottom = () => {
  window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' })
}
</script>

<template>
  <div class="hidden lg:flex flex-col bg-transparent p-2 max-h-[calc(100vh-8rem)]">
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
        @click="scrollToTop"
        class="p-2 text-gray-400 hover:text-indigo-600 hover:bg-indigo-50 dark:hover:bg-zinc-800 rounded-lg transition-all"
        title="回到頂部"
      >
        <el-icon><i-ep-top /></el-icon>
      </button>
      <button
        @click="scrollToBottom"
        class="p-2 text-gray-400 hover:text-indigo-600 hover:bg-indigo-50 dark:hover:bg-zinc-800 rounded-lg transition-all"
        title="滾到底部"
      >
        <el-icon><i-ep-bottom /></el-icon>
      </button>
      <button
        v-if="processedToc.length > 0"
        @click="toggleAllCollapse"
        class="p-2 text-gray-400 hover:text-indigo-600 hover:bg-indigo-50 dark:hover:bg-zinc-800 rounded-lg transition-all"
        :title="isAllExpanded ? '全部收合' : '全部展開'"
      >
        <el-icon><i-ep-fold v-if="isAllExpanded" /><i-ep-expand v-else /></el-icon>
      </button>

      <div class="w-px h-4 bg-gray-200 dark:bg-zinc-700 mx-1"></div>

      <button
        @click="emit('goback')"
        class="p-1 text-gray-400 hover:text-indigo-600 hover:bg-indigo-50 dark:hover:bg-zinc-800 rounded-lg transition-all"
        title="回上一頁"
      >
        <el-icon><i-ep-back /></el-icon>
      </button>

      <button
        @click="emit('edit')"
        class="p-1 text-gray-400 hover:text-indigo-600 hover:bg-indigo-50 dark:hover:bg-zinc-800 rounded-lg transition-all"
        title="編輯"
      >
        <el-icon><i-ep-edit /></el-icon>
      </button>
      <button
        @click="emit('delete')"
        class="p-1 text-gray-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-all"
        title="刪除"
      >
        <el-icon><i-ep-delete /></el-icon>
      </button>
    </div>

    <div class="overflow-y-auto custom-scrollbar pr-2 flex-1 relative">
      <NoteDetailTocList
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
        class="fixed bottom-24 right-4 z-40 w-54 h-[320px] max-h-[60vh] flex flex-col bg-white/20 dark:bg-[#1c1c1e]/20 backdrop-blur-sm rounded-2xl shadow-[0_8px_30px_rgb(0,0,0,0.12)] border border-white/60 dark:border-white/10 overflow-hidden"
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
              @click="scrollToTop"
              class="p-1.5 text-gray-500 hover:text-indigo-600 hover:bg-indigo-50 dark:text-gray-400 dark:hover:bg-zinc-700 rounded-lg transition-all"
              title="回到頂部"
            >
              <el-icon><i-ep-top /></el-icon>
            </button>
            <button
              @click="scrollToBottom"
              class="p-1.5 text-gray-500 hover:text-indigo-600 hover:bg-indigo-50 dark:text-gray-400 dark:hover:bg-zinc-700 rounded-lg transition-all"
              title="滾到底部"
            >
              <el-icon><i-ep-bottom /></el-icon>
            </button>
            <button
              v-if="processedToc.length > 0"
              @click="toggleAllCollapse"
              class="p-1.5 text-gray-500 hover:text-indigo-600 hover:bg-indigo-50 dark:text-gray-400 dark:hover:bg-zinc-700 rounded-lg transition-all"
              :title="isAllExpanded ? '全部收合' : '全部展開'"
            >
              <el-icon><i-ep-fold v-if="isAllExpanded" /><i-ep-expand v-else /></el-icon>
            </button>
          </div>

          <div class="flex items-center gap-0.5">
            <button
              @click="emit('goback')"
              class="group p-2 text-gray-500 hover:text-indigo-600 hover:bg-indigo-50 dark:text-gray-400 dark:hover:bg-zinc-700/50 rounded-xl transition-all duration-200 active:scale-90"
              title="返回上一頁"
            >
              <el-icon class="transition-transform group-hover:-translate-x-0.5">
                <i-ep-back />
              </el-icon>
            </button>
            <button
              @click="emit('edit')"
              class="p-1.5 text-gray-500 hover:text-indigo-600 hover:bg-indigo-50 dark:text-gray-400 dark:hover:bg-zinc-700 rounded-lg transition-all"
              title="編輯"
            >
              <el-icon class="transition-transform group-hover:-translate-x-0.5"
                ><i-ep-edit
              /></el-icon>
            </button>
            <button
              @click="emit('delete')"
              class="p-1.5 text-gray-500 hover:text-red-500 hover:bg-red-50 dark:text-gray-400 dark:hover:bg-red-900/30 rounded-lg transition-all"
              title="刪除"
            >
              <el-icon><i-ep-delete /></el-icon>
            </button>
          </div>
        </div>

        <div class="p-2 overflow-y-auto custom-scrollbar flex-1 relative">
          <NoteDetailTocList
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
      @click="isMenuOpen = !isMenuOpen"
      class="fixed bottom-6 right-4 z-50 w-14 h-14 flex items-center justify-center rounded-full active:scale-95 transition-all duration-300 bg-white/20 dark:bg-zinc-900/20 backdrop-blur-md border border-white/40 dark:border-white/10 shadow-[0_8px_30px_rgba(0,0,0,0.15)] text-gray-700 dark:text-gray-200 hover:bg-white/30 dark:hover:bg-zinc-900/30 hover:shadow-[0_10px_40px_rgba(0,0,0,0.2)]"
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
