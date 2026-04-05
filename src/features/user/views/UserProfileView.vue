<script setup lang="ts">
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
