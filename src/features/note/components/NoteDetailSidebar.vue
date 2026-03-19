<script setup lang="ts">
const props = defineProps<{
  toc: { level: number; text: string }[]
}>()

const emit = defineEmits<{
  (e: 'jump', index: number): void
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
</script>

<template>
  <div class="hidden lg:flex flex-col bg-transparent p-2 max-h-[calc(100vh-8rem)]">
    <div
      class="flex items-center justify-between pb-3 mb-3 border-b border-gray-100 dark:border-zinc-800 shrink-0"
    >
      <h3 class="font-bold text-gray-900 dark:text-white flex items-center m-0">
        <el-icon class="mr-2"><i-ep-reading /></el-icon> 目錄
      </h3>
      <div class="flex items-center gap-1">
        <button
          v-if="processedToc.length > 0"
          @click="toggleAllCollapse"
          class="p-2 text-gray-400 hover:text-indigo-600 hover:bg-indigo-50 dark:hover:bg-zinc-800 rounded-lg transition-all"
          :title="isAllExpanded ? '全部收合' : '全部展開'"
        >
          <el-icon><i-ep-fold v-if="isAllExpanded" /><i-ep-expand v-else /></el-icon>
        </button>
        <button
          @click="emit('edit')"
          class="p-2 text-gray-400 hover:text-indigo-600 hover:bg-indigo-50 dark:hover:bg-zinc-800 rounded-lg transition-all"
          title="編輯"
        >
          <el-icon><i-ep-edit /></el-icon>
        </button>
        <button
          @click="emit('delete')"
          class="p-2 text-gray-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-all"
          title="刪除"
        >
          <el-icon><i-ep-delete /></el-icon>
        </button>
      </div>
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
        class="fixed bottom-4 right-4 z-50 w-64 h-[280px] max-h-[60vh] flex flex-col bg-white/40 dark:bg-[#1c1c1e]/60 backdrop-blur-2xl rounded-2xl shadow-[0_8px_30px_rgb(0,0,0,0.12)] border border-white/60 dark:border-white/10 overflow-hidden"
      >
        <div
          class="flex items-center justify-between p-3.5 border-b border-gray-200/50 dark:border-zinc-700/50 shrink-0 bg-white/40 dark:bg-zinc-900/40"
        >
          <span class="font-bold text-sm text-gray-900 dark:text-white flex items-center">
            <el-icon class="mr-1.5"><i-ep-reading /></el-icon> 目錄
          </span>
          <div class="flex items-center gap-0.5">
            <button
              v-if="processedToc.length > 0"
              @click="toggleAllCollapse"
              class="p-1.5 text-gray-500 hover:text-indigo-600 hover:bg-indigo-50 dark:text-gray-400 dark:hover:bg-zinc-700 rounded-lg transition-all"
              :title="isAllExpanded ? '全部收合' : '全部展開'"
            >
              <el-icon><i-ep-fold v-if="isAllExpanded" /><i-ep-expand v-else /></el-icon>
            </button>
            <button
              @click="emit('edit')"
              class="p-1.5 text-gray-500 hover:text-indigo-600 hover:bg-indigo-50 dark:text-gray-400 dark:hover:bg-zinc-700 rounded-lg transition-all"
            >
              <el-icon><i-ep-edit /></el-icon>
            </button>
            <button
              @click="emit('delete')"
              class="p-1.5 text-gray-500 hover:text-red-500 hover:bg-red-50 dark:text-gray-400 dark:hover:bg-red-900/30 rounded-lg transition-all"
            >
              <el-icon><i-ep-delete /></el-icon>
            </button>
            <div class="w-px h-3 bg-gray-300 dark:bg-zinc-600 mx-1.5"></div>
            <button
              @click="isMenuOpen = false"
              class="p-1.5 text-gray-400 hover:text-gray-700 hover:bg-gray-100 dark:hover:text-gray-200 dark:hover:bg-zinc-700 rounded-lg transition-all"
            >
              <el-icon :size="16"><i-ep-close /></el-icon>
            </button>
          </div>
        </div>

        <div class="p-3 overflow-y-auto custom-scrollbar flex-1 relative">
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
      class="fixed bottom-6 right-4 z-40 w-14 h-14 bg-indigo-600/90 backdrop-blur-sm text-white rounded-full shadow-lg shadow-indigo-500/30 flex items-center justify-center hover:bg-indigo-700 active:scale-95 transition-all duration-300"
      :class="
        isMenuOpen
          ? 'rotate-90 scale-90 opacity-0 pointer-events-none'
          : 'rotate-0 scale-100 opacity-100'
      "
    >
      <el-icon :size="24"><i-ep-menu /></el-icon>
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
