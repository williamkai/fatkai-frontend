<script setup lang="ts">
interface Props {
  keyword: string
  placeholder?: string
  viewMode?: 'grid' | 'list'
  showViewMode?: boolean
}

withDefaults(defineProps<Props>(), {
  placeholder: '搜尋...',
  viewMode: 'list',
  showViewMode: true,
})

const emit = defineEmits<{
  (e: 'update:keyword', val: string): void
  (e: 'update:viewMode', val: 'grid' | 'list'): void
  (e: 'search'): void
}>()

const handleClear = (): void => {
  emit('update:keyword', '')
  emit('search')
}

defineOptions({ inheritAttrs: false })
</script>

<template>
  <div v-bind="$attrs">
    <div
      class="bg-white dark:bg-zinc-800 p-2 rounded-2xl shadow-sm border border-gray-100 dark:border-zinc-700 flex flex-col md:flex-row gap-3 items-start md:items-center transition-colors"
    >
      <div class="flex-1 w-full md:w-auto min-w-0">
        <div
          class="flex items-center bg-gray-50 dark:bg-zinc-900/50 rounded-xl border border-gray-200 dark:border-zinc-700 px-1.5 py-1.5 transition-all focus-within:ring-2 focus-within:ring-indigo-500/20 focus-within:border-indigo-500"
        >
          <button
            type="button"
            aria-label="搜尋"
            @click="emit('search')"
            class="w-8 h-8 flex items-center justify-center rounded-lg text-gray-400 hover:text-indigo-600 hover:bg-white dark:hover:bg-zinc-800 transition-all active:scale-90 flex-none"
          >
            <el-icon class="text-lg"><i-ep-search /></el-icon>
          </button>

          <input
            :value="keyword"
            type="text"
            aria-label="搜尋關鍵字"
            :placeholder="placeholder"
            class="flex-1 bg-transparent border-none outline-none text-sm text-gray-700 dark:text-gray-200 placeholder-gray-400 min-w-0 px-2"
            @input="emit('update:keyword', ($event.target as HTMLInputElement).value)"
            @keyup.enter="emit('search')"
          />

          <button
            v-if="keyword"
            type="button"
            aria-label="清除搜尋"
            @click="handleClear"
            class="flex-none p-1 rounded-full text-gray-400 hover:text-red-500 hover:bg-gray-200 dark:hover:bg-zinc-700 transition-all active:scale-90"
          >
            <el-icon class="text-xs"><i-ep-close /></el-icon>
          </button>

          <div
            v-if="$slots['search-append']"
            class="flex-none flex items-center pl-2 ml-1 border-l border-gray-300 dark:border-zinc-600"
          >
            <slot name="search-append" />
          </div>
        </div>
      </div>

      <div
        v-if="$slots.actions || showViewMode"
        class="flex items-center gap-3 w-full md:w-auto md:flex-none justify-end"
      >
        <slot name="actions" />
        <div
          v-if="showViewMode"
          class="flex bg-gray-100 dark:bg-zinc-900 p-1 rounded-lg border border-transparent dark:border-zinc-700"
        >
          <button
            type="button"
            aria-label="網格檢視"
            @click="emit('update:viewMode', 'grid')"
            :class="
              viewMode === 'grid'
                ? 'bg-white dark:bg-zinc-700 text-indigo-600 shadow-sm'
                : 'text-gray-400'
            "
            class="p-1.5 rounded-md transition-all"
          >
            <el-icon><i-ep-grid /></el-icon>
          </button>
          <button
            type="button"
            aria-label="列表檢視"
            @click="emit('update:viewMode', 'list')"
            :class="
              viewMode === 'list'
                ? 'bg-white dark:bg-zinc-700 text-indigo-600 shadow-sm'
                : 'text-gray-400'
            "
            class="p-1.5 rounded-md transition-all"
          >
            <el-icon><i-ep-list /></el-icon>
          </button>
        </div>
      </div>
    </div>
    <div v-if="$slots.bottom" class="mt-3"><slot name="bottom" /></div>
  </div>
</template>
