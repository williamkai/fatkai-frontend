<script setup lang="ts">
import { onMounted } from 'vue'
import { useTemplate } from '../composables/useTemplate'
import PageHeader from '@/components/Base/PageHeader.vue' // 引用你的全域組件

const { list, loading, fetchList } = useTemplate()

onMounted(() => {
  fetchList()
})
</script>

<template>
  <div class="template-container">
    <PageHeader title="功能模板" subtitle="這是自動生成的模組頁面" />

    <div v-if="loading" class="p-4 text-center">載入中...</div>

    <div v-else class="grid gap-4 p-4">
      <div v-for="item in list" :key="item.id" class="border p-4 rounded shadow-sm">
        {{ item.name }}
      </div>
    </div>
  </div>
</template>
