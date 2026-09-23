<script setup lang="ts"></script>

<template>
  <div
    class="group relative bg-white dark:bg-zinc-800 hover:bg-gray-50 dark:hover:bg-zinc-700/50 transition-colors duration-200"
  >
    <!-- 分隔線／圓角故意不放在這裡：各呼叫端的清單形式不同（有的自己傳 class 覆蓋框線與圓角，
         有的用 ul/li 呈現；包一層 li 後 first:/last: 偽類每筆都會同時成立而失效），所以分隔線
         交給外層 ul 的 divide-y、圓角交給外層容器的 rounded-xl overflow-hidden
         （例：ExerciseLibraryView.vue／FoodLibraryView.vue） -->
    <div class="flex items-center p-4 gap-4">
      <div v-if="$slots.prefix" class="shrink-0 relative">
        <slot name="prefix" />
      </div>

      <div class="flex-1 min-w-0">
        <slot />
      </div>

      <div v-if="$slots.suffix" class="shrink-0 flex items-center">
        <slot name="suffix" />
      </div>
    </div>
  </div>
</template>
