<script setup lang="ts">
const route = useRoute()
const activeTab = ref('profile')

watch(
  () => route.query.tab,
  (tab) => {
    if (tab === 'modules') {
      activeTab.value = 'modules'
    } else if (tab === 'preferences') {
      activeTab.value = 'preferences'
    } else if (tab === 'profile') {
      activeTab.value = 'profile'
    }
  },
  { immediate: true },
)
</script>

<template>
  <div class="space-y-6">
    <BasePageHeader
      title="帳戶設定"
      subtitle="管理您的個人資料與系統模組權限"
      icon="/images/setting/settings.png"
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

      <el-tab-pane label="偏好設定" name="preferences">
        <BaseCard>
          <UserDietSearchKeywordsForm />
        </BaseCard>
        <BaseCard class="mt-4">
          <UserNoteTagShortcutsForm />
        </BaseCard>
        <BaseCard class="mt-4">
          <h3 class="text-sm font-bold text-gray-700 dark:text-gray-200 mb-3">推播通知</h3>
          <NotificationSettingsForm />
        </BaseCard>
        <BaseCard class="mt-4">
          <h3 class="text-sm font-bold text-gray-700 dark:text-gray-200 mb-3">離線同步</h3>
          <SyncSettingsForm />
        </BaseCard>
      </el-tab-pane>
    </el-tabs>
  </div>
</template>
