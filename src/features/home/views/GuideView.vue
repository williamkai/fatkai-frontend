<script setup lang="ts">
import { useRoute, useRouter } from 'vue-router'
import GuideHubPanel from '../components/GuideHubPanel.vue'
import { getGuideScrollToc } from '../data/guideModules'

const router = useRouter()
const route = useRoute()
const isMenuOpen = ref(false)

/** 進入指南版面時捲動位置（首次掛載或從站內他頁進入） */
const scrollGuideEntry = async () => {
  await nextTick()
  if (route.hash) {
    const el = document.querySelector(route.hash)
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' })
      history.replaceState(null, '', route.hash)
      return
    }
  }
  window.scrollTo({ top: 0, left: 0, behavior: 'instant' })
}

onMounted(() => {
  void scrollGuideEntry()
})

// 1. 本頁捲動目錄（與 main 內 h1/h2/h3 順序一致；篇別切換在側欄 GuideHubPanel）
const {
  processedToc,
  collapsedNodes,
  activeIndex,
  isAllExpanded,
  toggleCollapse,
  toggleAllCollapse,
  isVisible,
} = useAppToc(() => getGuideScrollToc(route.path), {
  selector: 'main h1, main h2, main h3',
  /** 與筆記詳情 NoteDetailSidebar 一致（sticky top-24 情境） */
  offsetTop: 150,
})

// 換篇別（path 變更）：捲回頂端；若有 hash 則捲到錨點
watch(
  () => route.path,
  async () => {
    activeIndex.value = -1
    await scrollGuideEntry()
    requestAnimationFrame(() => {
      window.dispatchEvent(new Event('scroll'))
    })
  },
)

// 2. 處理跨頁與同頁錨點跳轉的混合邏輯
const handleJump = async (item: TocNode) => {
  if (item.path) {
    if (route.path !== item.path) {
      // 跨頁跳轉
      await router.push({ path: item.path, hash: item.hash })
    } else if (item.hash) {
      // 同頁錨點滾動
      const target = document.querySelector(item.hash)
      if (target) {
        target.scrollIntoView({ behavior: 'smooth' })
        // 更新網址但不觸發重新渲染
        history.replaceState(null, '', item.hash)
      }
    } else {
      // 點擊同頁父層標題，回到最上方
      window.scrollTo({ top: 0, behavior: 'smooth' })
    }
  }
  // 註解掉下方這行，手機版點擊目錄後視窗就會保持開啟
  // if (isMenuOpen.value) isMenuOpen.value = false
}

const scrollToTop = () => window.scrollTo({ top: 0, behavior: 'smooth' })
const scrollToBottom = () =>
  window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' })
</script>

<template>
  <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 relative">
    <!-- 桌面目錄與筆記詳情相同：sticky top-24 + app-sticky-sidebar-viewport（見 main.css --site-sticky-sidebar-top） -->
    <div class="flex flex-col gap-8 lg:flex-row">
      <main class="min-w-0 flex-1">
        <router-view v-slot="{ Component }">
          <transition name="fade" mode="out-in">
            <component :is="Component" />
          </transition>
        </router-view>
      </main>
      <aside class="hidden w-72 shrink-0 lg:block">
        <!-- 與 NoteDetailView 側欄成對：top-24 與 .app-sticky-sidebar-viewport／--site-sticky-sidebar-top 扣減一致 -->
        <div class="sticky top-24 space-y-6">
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
                @click="scrollToTop"
                class="rounded-lg p-2 text-gray-400 transition-all hover:bg-indigo-50 hover:text-indigo-600 dark:hover:bg-zinc-800"
                title="回到頂部"
              >
                <el-icon><i-ep-top /></el-icon>
              </button>
              <button
                @click="scrollToBottom"
                class="rounded-lg p-2 text-gray-400 transition-all hover:bg-indigo-50 hover:text-indigo-600 dark:hover:bg-zinc-800"
                title="滾到底部"
              >
                <el-icon><i-ep-bottom /></el-icon>
              </button>
              <button
                v-if="processedToc.length > 0"
                @click="toggleAllCollapse"
                class="rounded-lg p-2 text-gray-400 transition-all hover:bg-indigo-50 hover:text-indigo-600 dark:hover:bg-zinc-800"
                :title="isAllExpanded ? '全部收合' : '全部展開'"
              >
                <el-icon><i-ep-fold v-if="isAllExpanded" /><i-ep-expand v-else /></el-icon>
              </button>
              <div class="mx-1 h-4 w-px bg-gray-200 dark:bg-zinc-700"></div>
              <button
                @click="router.push('/')"
                class="rounded-lg p-1 text-gray-400 transition-all hover:bg-indigo-50 hover:text-indigo-600 dark:hover:bg-zinc-800"
                title="回首頁"
              >
                <el-icon><i-ep-house /></el-icon>
              </button>
            </div>

            <div class="custom-scrollbar relative min-h-0 flex-1 overflow-y-auto pr-2">
              <AppTocList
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
          v-show="isMenuOpen"
          class="fixed bottom-24 right-4 z-40 w-54 h-80 max-h-[60vh] flex flex-col bg-white/60 dark:bg-[#1c1c1e]/60 backdrop-blur-md rounded-2xl shadow-[0_8px_30px_rgb(0,0,0,0.12)] border border-white/60 dark:border-white/10 overflow-hidden"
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
                @click="router.push('/')"
                class="group p-2 text-gray-500 hover:text-indigo-600 hover:bg-indigo-50 dark:text-gray-400 dark:hover:bg-zinc-700/50 rounded-xl transition-all duration-200 active:scale-90"
                title="回首頁"
              >
                <el-icon class="transition-transform group-hover:-translate-x-0.5"
                  ><i-ep-house
                /></el-icon>
              </button>
            </div>
          </div>

          <div class="custom-scrollbar relative min-h-0 flex-1 overflow-y-auto p-2">
            <AppTocList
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
        @click="isMenuOpen = !isMenuOpen"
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
