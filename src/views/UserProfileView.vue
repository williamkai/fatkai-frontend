<script setup lang="ts">
import { ref } from 'vue'

import PageHeader from '@/components/Base/PageHeader.vue'
import UserProfileForm from '@/components/User/UserProfileForm.vue'
import UserModuleSquare from '@/components/User/UserModuleSquare.vue'

const activeTab = ref('profile')
</script>

<template>
  <div class="space-y-6">
    <PageHeader
      title="帳戶設定"
      subtitle="管理您的個人資料與系統模組權限"
      icon="⚙️"
      theme="indigo"
      layout="center"
    />

    <el-tabs stretch v-model="activeTab" class="custom-tabs">
      <el-tab-pane label="基本資料" name="profile">
        <UserProfileForm />
      </el-tab-pane>

      <el-tab-pane label="模組廣場" name="modules">
        <UserModuleSquare />
      </el-tab-pane>
    </el-tabs>
  </div>
</template>

<style scoped>
:deep(.custom-tabs .el-tabs__item) {
  font-weight: bold;
  color: #9ca3af;
}
:deep(.custom-tabs .el-tabs__item.is-active) {
  color: #4f46e5;
}
:deep(.custom-tabs .el-tabs__active-bar) {
  background-color: #4f46e5;
}
:deep(.dark .custom-tabs .el-tabs__item.is-active) {
  color: #818cf8;
}
:deep(.dark .custom-tabs .el-tabs__active-bar) {
  background-color: #818cf8;
}
:deep(.dark .custom-tabs .el-tabs__nav-wrap::after) {
  background-color: #3f3f46;
}
</style>
