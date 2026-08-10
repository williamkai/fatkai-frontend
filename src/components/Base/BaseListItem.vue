<script setup lang="ts"></script>

<template>
  <div
    class="group relative bg-white dark:bg-zinc-800 hover:bg-gray-50 dark:hover:bg-zinc-700/50 transition-colors duration-200"
  >
    <!-- 分隔線／圓角故意不放在這裡：目前 5 個呼叫端裡，ExerciseSelectorDrawer.vue／
         DietLogMealGroup.vue／BodyMetricHistoryList.vue 都自己傳 class 覆蓋掉框線與圓角，
         唯二真正吃這裡預設值的 ExerciseListItem.vue／FoodListItem.vue 改用 ul/li 呈現清單，
         first:/last: 偽類在包一層 li 後每筆都會同時成立而失效，所以分隔線改交給外層 ul 的
         divide-y、圓角交給外層容器的 rounded-xl overflow-hidden（見 ExerciseLibraryView.vue／
         FoodLibraryView.vue） -->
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
