<script setup lang="ts">
const { statusMessage, isError } = useGoogleCallbackFlow()
</script>

<template>
  <div class="min-h-[60vh] flex flex-col items-center justify-center gap-6 px-4">
    <div v-if="!isError" class="flex flex-col items-center gap-4 text-gray-600 dark:text-gray-300">
      <el-icon class="text-5xl animate-spin text-indigo-500">
        <i-ep-loading />
      </el-icon>
      <p class="text-base font-medium">{{ statusMessage }}</p>
    </div>

    <div v-else class="flex flex-col items-center gap-4 text-red-500">
      <el-icon class="text-5xl">
        <i-ep-circle-close />
      </el-icon>
      <p class="text-base font-medium">{{ statusMessage }}</p>
      <p class="text-sm text-gray-400 dark:text-gray-500">即將返回登入頁…</p>
    </div>
  </div>
</template>
