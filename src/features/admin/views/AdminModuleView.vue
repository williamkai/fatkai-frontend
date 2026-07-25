<script setup lang="ts">
const activeTab = ref('audit')
</script>

<template>
  <div class="space-y-6">
    <BasePageHeader
      title="系統模組與審核"
      subtitle="管理功能模組開關與使用者權限申請"
      icon="📦"
      theme="indigo"
      layout="center"
    />

    <el-tabs stretch v-model="activeTab" aria-label="系統模組管理分頁" class="custom-tabs">
      <el-tab-pane label="權限審核清單" name="audit">
        <AdminModuleAudit />
      </el-tab-pane>

      <el-tab-pane label="系統模組設定" name="modules">
        <AdminModuleSetting />
      </el-tab-pane>
    </el-tabs>
  </div>
</template>
