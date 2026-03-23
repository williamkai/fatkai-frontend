<script setup lang="ts">
defineOptions({ inheritAttrs: false })
</script>

<template>
  <el-input v-bind="$attrs" class="custom-input">
    <template v-for="(_, name) in $slots" #[name]="slotData">
      <slot :name="name" v-bind="slotData || {}" />
    </template>
  </el-input>
</template>

<style scoped>
:deep(.el-input__wrapper) {
  border-radius: 0.75rem;
  padding-left: 1rem;
}

.dark :deep(.el-input__wrapper) {
  background-color: #27272a;
  box-shadow: 0 0 0 1px #3f3f46 inset;
}
.dark :deep(.el-input__inner) {
  color: white;
}
</style>
