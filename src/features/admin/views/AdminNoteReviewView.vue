<script setup lang="ts">
const activeTab = ref('pending')
</script>

<template>
  <div class="space-y-6">
    <BasePageHeader
      title="筆記管理"
      subtitle="審核公開申請，或直接下架已公開的違規內容"
      icon="📝"
      theme="indigo"
      layout="center"
    />

    <el-tabs stretch v-model="activeTab" aria-label="筆記管理分頁" class="custom-tabs">
      <el-tab-pane label="審核佇列" name="pending">
        <AdminNoteReviewQueue />
      </el-tab-pane>

      <el-tab-pane label="公開筆記" name="public">
        <AdminNotePublicList />
      </el-tab-pane>
    </el-tabs>
  </div>
</template>
