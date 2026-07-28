<script setup lang="ts">
type ThemeColor = 'indigo' | 'orange' | 'blue' | 'green'

const props = withDefaults(
  defineProps<{
    total: number
    pageSize: number
    currentPage: number
    theme?: ThemeColor
  }>(),
  {
    theme: 'indigo',
  },
)

const emit = defineEmits<{
  (e: 'update:currentPage', val: number): void
  (e: 'change', val: number): void
}>()

const handleCurrentChange = (val: number): void => {
  emit('update:currentPage', val)
  emit('change', val)
  window.scrollTo({ top: 0, behavior: 'smooth' })
}

const activeColorClass = computed(() => {
  const map: Record<ThemeColor, string> = {
    indigo: 'pagination-indigo',
    orange: 'pagination-orange',
    blue: 'pagination-blue',
    green: 'pagination-green',
  }
  return map[props.theme] || map['indigo']
})
</script>

<template>
  <div v-if="total > 0" class="flex justify-center mt-8">
    <el-pagination
      background
      layout="prev, pager, next"
      :total="total"
      :page-size="pageSize"
      :current-page="currentPage"
      @current-change="handleCurrentChange"
      class="custom-pagination"
      :class="activeColorClass"
    />
  </div>
</template>

<style scoped>
:deep(.pagination-indigo.el-pagination.is-background .el-pager li.is-active) {
  background-color: #4f46e5 !important;
}

:deep(.pagination-orange.el-pagination.is-background .el-pager li.is-active) {
  background-color: #ea580c !important;
}

:deep(.pagination-blue.el-pagination.is-background .el-pager li.is-active) {
  background-color: #2563eb !important;
}

:deep(.pagination-green.el-pagination.is-background .el-pager li.is-active) {
  background-color: #16a34a !important;
}

:deep(.el-pagination.is-background .btn-prev),
:deep(.el-pagination.is-background .btn-next),
:deep(.el-pagination.is-background .el-pager li) {
  background-color: white;
  border: 1px solid #e5e7eb;
}

:deep(.dark .el-pagination.is-background .btn-prev),
:deep(.dark .el-pagination.is-background .btn-next),
:deep(.dark .el-pagination.is-background .el-pager li) {
  background-color: #27272a;
  border-color: #3f3f46;
  color: #a1a1aa;
}
</style>
