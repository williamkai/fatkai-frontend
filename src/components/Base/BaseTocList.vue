<script setup lang="ts">
/**
 * 目錄樹狀 UI：與 `useAppToc` 搭配，顯示摺疊與目前章節高亮；
 * 目前章節變動時，把該項目捲到外層可捲動容器的中間。
 */
import type { TocNode } from '@/composables/useAppToc'

const props = withDefaults(
  defineProps<{
    processedToc: TocNode[]
    collapsedNodes: Set<number>
    activeIndex: number
    isVisible: (id: number) => boolean
    isMobile?: boolean
  }>(),
  { isMobile: false },
)

const emit = defineEmits<{
  (e: 'jump', item: TocNode): void
  (e: 'toggle', id: number): void
}>()

const listRef = ref<HTMLElement | null>(null)

/** 往上找第一個可垂直捲動的祖先（目錄外層的側欄／抽屜容器） */
function findScrollContainer(el: HTMLElement): HTMLElement | null {
  let node = el.parentElement
  while (node) {
    const { overflowY } = getComputedStyle(node)
    if (overflowY === 'auto' || overflowY === 'scroll') return node
    node = node.parentElement
  }
  return null
}

watch(
  () => props.activeIndex,
  async () => {
    await nextTick()
    const activeEl = listRef.value?.querySelector<HTMLElement>('.active-toc-item')
    if (!activeEl) return
    const container = findScrollContainer(activeEl)
    if (!container) return
    const targetTop = activeEl.offsetTop - container.clientHeight / 2 + 20
    container.scrollTo({ top: Math.max(0, targetTop), behavior: 'smooth' })
  },
)
</script>

<template>
  <div v-if="processedToc.length > 0">
    <ul ref="listRef" :class="[isMobile ? 'space-y-2' : 'space-y-1.5', 'text-sm']">
      <template v-for="item in processedToc" :key="item.id">
        <li
          v-show="isVisible(item.id)"
          :style="{ paddingLeft: `${(item.level - 1) * 12}px` }"
          class="flex items-center gap-1 py-1 group"
          :class="{ 'active-toc-item': activeIndex === item.id }"
        >
          <div class="w-4 h-4 flex items-center justify-center shrink-0">
            <button
              v-if="item.hasChildren"
              type="button"
              :aria-label="`摺疊或展開${item.text}`"
              :aria-expanded="!collapsedNodes.has(item.id)"
              @click="emit('toggle', item.id)"
              class="text-gray-400 hover:text-indigo-500 transition-transform"
              :class="{ '-rotate-90': collapsedNodes.has(item.id) }"
            >
              <el-icon :size="12"><i-ep-arrow-down /></el-icon>
            </button>
            <div v-else class="w-1 h-1 rounded-full bg-gray-300 dark:bg-zinc-700 ml-1"></div>
          </div>

          <button
            type="button"
            @click="emit('jump', item)"
            class="block cursor-pointer truncate text-left transition-all"
            :class="[
              isMobile ? 'max-w-32.5' : 'max-w-37.5',
              activeIndex === item.id
                ? 'text-indigo-600 dark:text-indigo-400 font-bold scale-105 origin-left'
                : 'text-gray-600 dark:text-gray-400 hover:text-indigo-500 dark:hover:text-indigo-400',
            ]"
            :title="item.text"
          >
            {{ item.text }}
          </button>
        </li>
      </template>
    </ul>
  </div>
  <div
    v-else
    class="text-xs text-gray-400 text-center py-6 border border-dashed border-gray-200 dark:border-zinc-700 rounded-xl"
  >
    尚無目錄結構
  </div>
</template>
