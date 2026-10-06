<script setup lang="ts">
withDefaults(
  defineProps<{
    index: number
    name: string
    part: string | null
    setCount: number
    unavailable?: boolean
  }>(),
  { unavailable: false },
)
</script>

<template>
  <div
    class="grid grid-cols-[4rem_minmax(0,1fr)_4rem] items-center gap-2 border-b border-gray-100 bg-gray-50/80 p-3 dark:border-zinc-700 dark:bg-zinc-950/40 sm:gap-3 sm:p-4"
  >
    <div class="flex h-16 w-16 items-center justify-center">
      <slot name="image" />
    </div>
    <div class="min-w-0 text-center">
      <p class="mb-1.5 text-[10px] font-bold tracking-widest text-gray-500 dark:text-zinc-400">
        動作 {{ String(index + 1).padStart(2, '0') }}
      </p>
      <h4 class="break-words text-base font-bold text-gray-800 dark:text-white">{{ name }}</h4>
      <div class="mt-2 flex flex-wrap items-center justify-center gap-2 text-xs">
        <span
          v-if="part"
          class="rounded-full bg-indigo-100 px-2.5 py-1 font-medium text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-300"
          >{{ part }}</span
        >
        <span
          class="rounded-full bg-gray-100 px-2.5 py-1 font-medium text-gray-600 dark:bg-zinc-700 dark:text-zinc-300"
          >{{ setCount }} 組</span
        >
        <el-tag v-if="unavailable" size="small" type="danger">已無法使用</el-tag>
      </div>
    </div>
    <div class="flex w-16 justify-end">
      <slot name="actions" />
    </div>
  </div>
</template>
