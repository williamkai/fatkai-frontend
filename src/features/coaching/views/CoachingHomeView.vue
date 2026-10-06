<script setup lang="ts">
import type { RelationshipRole } from '../types'
import { useCoachingAccess } from '../composables/useCoachingAccess'
import CoachingRelationshipPanel from '../components/CoachingRelationshipPanel.vue'
import CoachInvitationPanel from '../components/CoachInvitationPanel.vue'
import TrainingTemplatePanel from '../components/TrainingTemplatePanel.vue'

const { isCoach, canUseTemplates, applyStatus, isApplying, applyForCoach } = useCoachingAccess()
// 非教練預設落在「我的教練」，否則學員接受邀請後會先看到「成為教練」申請卡
const roleTab = ref<RelationshipRole>(isCoach.value ? 'coach' : 'trainee')
const coachTab = ref<'students' | 'invitations' | 'templates'>('students')
</script>

<template>
  <div class="max-w-3xl mx-auto space-y-6 pb-24">
    <BasePageHeader
      title="教練中心"
      subtitle="COACHING"
      icon="/images/fitness-coaching/coach.png"
      theme="orange"
      layout="center"
    />

    <el-tabs
      v-model="roleTab"
      stretch
      aria-label="教練中心角色分頁"
      class="custom-tabs"
      data-test="coaching-role-tabs"
    >
      <el-tab-pane label="我的教練" name="trainee" lazy>
        <div class="space-y-4">
          <CoachingRelationshipPanel role="trainee" />
        </div>
      </el-tab-pane>
      <el-tab-pane label="我的學員" name="coach" lazy>
        <div v-if="isCoach" class="space-y-4">
          <el-tabs
            v-model="coachTab"
            stretch
            aria-label="教練工具分頁"
            class="custom-tabs"
            data-test="coaching-tools-tabs"
          >
            <el-tab-pane label="學員名單" name="students" lazy>
              <div class="space-y-4">
                <CoachingRelationshipPanel role="coach" />
              </div>
            </el-tab-pane>
            <el-tab-pane label="邀請學員" name="invitations" lazy>
              <CoachInvitationPanel />
            </el-tab-pane>
            <el-tab-pane label="課表模板庫" name="templates" :disabled="!canUseTemplates" lazy>
              <TrainingTemplatePanel v-if="canUseTemplates" />
            </el-tab-pane>
          </el-tabs>
          <p v-if="!canUseTemplates" class="text-center text-xs text-gray-500 dark:text-gray-400">
            課表模板庫需開通動作庫模組。
          </p>
        </div>
        <CoachApplyCard
          v-else
          :status="applyStatus"
          :is-applying="isApplying"
          @apply="applyForCoach"
        />
      </el-tab-pane>
    </el-tabs>
  </div>
</template>
