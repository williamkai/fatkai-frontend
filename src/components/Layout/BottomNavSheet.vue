<script setup lang="ts">
import NavLink from './NavLink.vue'
import { FALLBACK_NAV_ICON } from '@/config/navigation/menuConfig'
import type { MenuLeafItem } from '@/config/navigation/types'

export interface BottomNavSheetAction {
  name: string
  handler: () => void
  tone?: 'default' | 'danger'
}

const props = defineProps<{
  visible: boolean
  title: string
  items: MenuLeafItem[]
  actions?: BottomNavSheetAction[]
}>()

const emit = defineEmits<{
  (e: 'close'): void
}>()

const sheetRef = ref<HTMLElement | null>(null)
let previousFocus: HTMLElement | null = null

watch(
  () => props.visible,
  async (visible): Promise<void> => {
    if (!visible) {
      previousFocus?.focus()
      previousFocus = null
      return
    }
    previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null
    await nextTick()
    sheetRef.value?.querySelector<HTMLElement>('a, button')?.focus()
    if (!sheetRef.value?.contains(document.activeElement)) sheetRef.value?.focus()
  },
  { immediate: true },
)

const handleEscape = (event: KeyboardEvent): void => {
  if (props.visible && event.key === 'Escape') {
    event.preventDefault()
    emit('close')
  }
}

onMounted(() => document.addEventListener('keydown', handleEscape))
onUnmounted(() => document.removeEventListener('keydown', handleEscape))

const handleAction = (action: BottomNavSheetAction): void => {
  emit('close')
  action.handler()
}
</script>

<template>
  <Teleport to="body">
    <div v-if="visible" class="app-z-nav-sheet relative lg:hidden">
      <!-- 遮罩只蓋到 BottomTabBar 上緣，不覆蓋整個視窗底部，
           讓底下的 tab 按鈕還能直接點擊切換到別的分類/頁面，不用先點一次關閉才能再點。 -->
      <div
        class="fixed inset-x-0 top-0 bg-black/40"
        style="bottom: calc(var(--site-bottom-nav-height) + env(safe-area-inset-bottom))"
        @click="emit('close')"
      />
      <div
        id="bottom-nav-sheet"
        ref="sheetRef"
        role="dialog"
        aria-modal="false"
        aria-labelledby="bottom-nav-sheet-title"
        tabindex="-1"
        class="fixed inset-x-0 mx-auto max-w-md rounded-t-3xl bg-white p-5 pb-6 shadow-2xl dark:bg-zinc-900"
        style="bottom: calc(var(--site-bottom-nav-height) + env(safe-area-inset-bottom))"
      >
        <div class="mx-auto mb-4 h-1.5 w-10 rounded-full bg-gray-200 dark:bg-zinc-700" />
        <h3
          id="bottom-nav-sheet-title"
          class="mb-3 px-1 text-sm font-bold text-gray-500 dark:text-zinc-400"
        >
          {{ title }}
        </h3>

        <div v-if="items.length > 0" class="grid grid-cols-3 gap-3">
          <NavLink
            v-for="item in items"
            :key="item.path"
            :to="item.path"
            :guide-type="item.guideType"
            class="flex aspect-square flex-col items-center justify-center gap-1.5 rounded-2xl bg-gray-50 p-2 text-center ring-1 ring-black/[0.04] transition-transform hover:-translate-y-0.5 dark:bg-zinc-800 dark:ring-white/[0.06]"
            @click="emit('close')"
          >
            <!-- 將原本的 component 替換為 img -->
            <img
              :src="item.icon ?? FALLBACK_NAV_ICON"
              alt=""
              class="h-6 w-6 object-contain"
              width="24"
              height="24"
            />
            <span class="text-xs font-bold text-gray-700 dark:text-gray-200">{{ item.name }}</span>
          </NavLink>
        </div>

        <div
          v-if="actions && actions.length > 0"
          class="mt-4 flex flex-col border-t border-gray-100 pt-2 dark:border-zinc-800"
        >
          <button
            v-for="action in actions"
            :key="action.name"
            type="button"
            class="rounded-xl p-3 text-left text-base font-bold hover:bg-gray-100 dark:hover:bg-zinc-800"
            :class="action.tone === 'danger' ? 'text-red-500' : 'text-gray-800 dark:text-gray-100'"
            @click="handleAction(action)"
          >
            {{ action.name }}
          </button>
        </div>
      </div>
    </div>
  </Teleport>
</template>
