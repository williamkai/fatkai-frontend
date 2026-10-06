<script setup lang="ts">
import TrainingTemplatePanel from '../components/TrainingTemplatePanel.vue'

const router = useRouter()
const goBack = (): void => {
  void router.push('/coaching')
}
</script>

<template>
  <div class="max-w-3xl mx-auto space-y-6 pb-24">
    <BasePageHeader
      title="課表模板庫"
      subtitle="TEMPLATES"
      icon="/images/workout-log/WorkoutLog.png"
      theme="orange"
      layout="center"
    />
    <div class="flex justify-center">
      <el-button size="small" round data-test="templates-back" @click="goBack">
        <el-icon class="mr-1"><i-ep-arrow-left /></el-icon>返回
      </el-button>
    </div>
    <TrainingTemplatePanel />
  </div>
</template>
