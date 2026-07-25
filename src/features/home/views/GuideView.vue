<script setup lang="ts">
import GuideHubPanel from '../components/GuideHubPanel.vue'

const {
  route,
  isMenuOpen,
  processedToc,
  collapsedNodes,
  activeIndex,
  isAllExpanded,
  toggleCollapse,
  toggleAllCollapse,
  isVisible,
  handleJump,
  scrollToTop,
  scrollToBottom,
  goHome,
} = useGuidePageFlow()
</script>

<template>
  <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
    <!-- lg 側欄與筆記詳情一致：sticky top-24 + app-sticky-sidebar-viewport（main.css --site-sticky-sidebar-top） -->
    <div class="flex flex-col gap-8 lg:flex-row">
      <main class="min-w-0 flex-1">
        <router-view v-slot="{ Component }">
          <transition name="fade" mode="out-in">
            <component :is="Component" />
          </transition>
        </router-view>
      </main>
      <aside class="hidden w-72 shrink-0 lg:block">
        <div class="sticky top-24">
          <div
            class="app-sticky-sidebar-viewport hidden min-h-0 flex-col bg-transparent p-2 lg:flex"
          >
            <div class="mb-0.5 shrink-0 border-b border-gray-100 pb-0.5 dark:border-zinc-800">
              <h3
                class="m-0 flex items-center justify-center text-lg font-bold tracking-widest text-gray-900 dark:text-white"
              >
                <el-icon class="mr-2"><i-ep-reading /></el-icon> 目錄
              </h3>
            </div>

            <div
              class="mb-0.5 flex shrink-0 items-center justify-center gap-2 border-b border-gray-100 pb-0.5 dark:border-zinc-800"
            >
              <button
                type="button"
                @click="scrollToTop"
                class="rounded-lg p-2 text-gray-400 transition-all hover:bg-indigo-50 hover:text-indigo-600 dark:hover:bg-zinc-800"
                title="回到頂部"
                aria-label="回到指南頂部"
              >
                <el-icon><i-ep-top /></el-icon>
              </button>
              <button
                type="button"
                @click="scrollToBottom"
                class="rounded-lg p-2 text-gray-400 transition-all hover:bg-indigo-50 hover:text-indigo-600 dark:hover:bg-zinc-800"
                title="滾到底部"
                aria-label="移至指南底部"
              >
                <el-icon><i-ep-bottom /></el-icon>
              </button>
              <button
                type="button"
                v-if="processedToc.length > 0"
                @click="toggleAllCollapse"
                class="rounded-lg p-2 text-gray-400 transition-all hover:bg-indigo-50 hover:text-indigo-600 dark:hover:bg-zinc-800"
                :title="isAllExpanded ? '全部收合' : '全部展開'"
                :aria-label="isAllExpanded ? '收合全部指南目錄' : '展開全部指南目錄'"
              >
                <el-icon><i-ep-fold v-if="isAllExpanded" /><i-ep-expand v-else /></el-icon>
              </button>
              <div class="mx-1 h-4 w-px bg-gray-200 dark:bg-zinc-700" aria-hidden="true"></div>
              <button
                type="button"
                @click="goHome"
                class="rounded-lg p-1 text-gray-400 transition-all hover:bg-indigo-50 hover:text-indigo-600 dark:hover:bg-zinc-800"
                title="回首頁"
                aria-label="回首頁"
              >
                <el-icon><i-ep-house /></el-icon>
              </button>
            </div>

            <div class="custom-scrollbar relative min-h-0 flex-1 overflow-y-auto pr-2">
              <BaseTocList
                :processed-toc="processedToc"
                :collapsed-nodes="collapsedNodes"
                :active-index="activeIndex"
                :is-visible="isVisible"
                :is-mobile="false"
                @jump="handleJump"
                @toggle="toggleCollapse"
              />
              <GuideHubPanel :current-path="route.path" />
            </div>
          </div>
        </div>
      </aside>
    </div>

    <div class="lg:hidden">
      <transition name="pop-up">
        <div
          id="guide-mobile-menu"
          v-show="isMenuOpen"
          aria-label="指南目錄"
          class="fixed bottom-24 right-4 z-40 w-64 h-80 max-h-[60vh] flex flex-col bg-white/60 dark:bg-[#1c1c1e]/60 backdrop-blur-md rounded-2xl shadow-[0_8px_30px_rgb(0,0,0,0.12)] border border-white/60 dark:border-white/10 overflow-hidden"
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
                @click="scrollToTop"
                class="p-1.5 text-gray-500 hover:text-indigo-600 hover:bg-indigo-50 dark:text-gray-400 dark:hover:bg-zinc-700 rounded-lg transition-all"
                title="回到頂部"
                aria-label="回到指南頂部"
              >
                <el-icon><i-ep-top /></el-icon>
              </button>
              <button
                type="button"
                @click="scrollToBottom"
                class="p-1.5 text-gray-500 hover:text-indigo-600 hover:bg-indigo-50 dark:text-gray-400 dark:hover:bg-zinc-700 rounded-lg transition-all"
                title="滾到底部"
                aria-label="移至指南底部"
              >
                <el-icon><i-ep-bottom /></el-icon>
              </button>
              <button
                type="button"
                v-if="processedToc.length > 0"
                @click="toggleAllCollapse"
                class="p-1.5 text-gray-500 hover:text-indigo-600 hover:bg-indigo-50 dark:text-gray-400 dark:hover:bg-zinc-700 rounded-lg transition-all"
                :title="isAllExpanded ? '全部收合' : '全部展開'"
                :aria-label="isAllExpanded ? '收合全部指南目錄' : '展開全部指南目錄'"
              >
                <el-icon><i-ep-fold v-if="isAllExpanded" /><i-ep-expand v-else /></el-icon>
              </button>
            </div>
            <div class="flex items-center gap-0.5">
              <button
                type="button"
                @click="goHome"
                class="group p-2 text-gray-500 hover:text-indigo-600 hover:bg-indigo-50 dark:text-gray-400 dark:hover:bg-zinc-700/50 rounded-xl transition-all duration-200 active:scale-90"
                title="回首頁"
                aria-label="回首頁"
              >
                <el-icon class="transition-transform group-hover:-translate-x-0.5"
                  ><i-ep-house
                /></el-icon>
              </button>
            </div>
          </div>

          <div class="custom-scrollbar relative min-h-0 flex-1 overflow-y-auto p-2">
            <BaseTocList
              :processed-toc="processedToc"
              :collapsed-nodes="collapsedNodes"
              :active-index="activeIndex"
              :is-visible="isVisible"
              :is-mobile="true"
              @jump="handleJump"
              @toggle="toggleCollapse"
            />
            <GuideHubPanel :current-path="route.path" />
          </div>
        </div>
      </transition>

      <button
        type="button"
        @click="isMenuOpen = !isMenuOpen"
        :aria-label="isMenuOpen ? '關閉指南目錄' : '開啟指南目錄'"
        :aria-expanded="isMenuOpen"
        aria-controls="guide-mobile-menu"
        class="app-fab-glass z-50 fixed bottom-6 right-6 h-12 w-12 rounded-full flex items-center justify-center shadow-lg bg-indigo-600 text-white hover:bg-indigo-700 dark:bg-indigo-500 dark:hover:bg-indigo-600"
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
  </div>
</template>

<style scoped>
.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.2s ease;
}
.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}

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
