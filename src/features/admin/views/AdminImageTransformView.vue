<script setup lang="ts">
import { formatUtcIsoToLocalHm, formatUtcIsoToLocalYmd } from '@/core/utils/date'
import { useAdminImageTransformModels } from '../composables/useAdminImageTransformModels'
import { useAdminImageTransformStyles } from '../composables/useAdminImageTransformStyles'
import { useAdminImageTransformTrial } from '../composables/useAdminImageTransformTrial'
import { GENERATION_PARAMS_LIMITS, IMAGE_TRANSFORM_STYLE_LIMITS } from '../constants/imageTransform'

type ImageTransformAdminTab = 'styles' | 'trial'
const activeTab = ref<ImageTransformAdminTab>('styles')

const {
  inventory,
  isLoading: isModelsLoading,
  checkpoints,
  loras,
  isWorkerOffline,
  fetchModels,
} = useAdminImageTransformModels()
const {
  styles,
  isLoading: isStylesLoading,
  isSaving,
  togglingId,
  showDialog,
  editingId,
  form,
  openCreate,
  openEdit,
  copyParamsFromStyle,
  submitAndClose,
  toggleActive,
  deleteStyle,
} = useAdminImageTransformStyles()
const {
  selectedFile,
  params: trialParams,
  isSubmitting: isTrialSubmitting,
  trialJob,
  lastTrialParams,
  selectFile,
  clearFile,
  submit: submitTrial,
} = useAdminImageTransformTrial()

const dialogTitle = computed(() => (editingId.value === null ? '新增風格' : '編輯風格'))
/** 「從現有風格複製」選單的暫存值；每次開啟對話框重設 */
const copySourceId = ref<number | null>(null)
watch(showDialog, (open) => {
  if (open) copySourceId.value = null
})

function onCopySourceChange(styleId: number | null): void {
  copySourceId.value = styleId
  if (styleId !== null) copyParamsFromStyle(styleId)
}
const inventoryUpdatedLabel = computed(() => {
  const updatedAt = inventory.value?.updated_at
  return updatedAt ? `${formatUtcIsoToLocalYmd(updatedAt)} ${formatUtcIsoToLocalHm(updatedAt)}` : ''
})

function saveTrialAsStyle(): void {
  if (!lastTrialParams.value) return
  activeTab.value = 'styles'
  openCreate(lastTrialParams.value)
}
</script>

<template>
  <div class="space-y-6">
    <BasePageHeader
      title="圖片轉換風格"
      subtitle="管理使用者可選的轉換風格，並用試跑調整生成參數"
      icon="🎨"
      theme="indigo"
      layout="center"
    />

    <el-alert
      v-if="isWorkerOffline"
      type="warning"
      :closable="false"
      show-icon
      title="轉換 worker 目前未上線，無法取得模型清單"
      description="新增、編輯風格參數與試跑都會被後端拒絕（409），請確認 worker 已啟動後重新檢查。"
    >
      <el-button size="small" class="mt-2" :loading="isModelsLoading" @click="fetchModels">
        重新檢查
      </el-button>
    </el-alert>
    <div v-else class="flex flex-wrap items-center justify-center gap-2 text-xs text-gray-400">
      <span v-if="inventoryUpdatedLabel">
        模型清單更新於 {{ inventoryUpdatedLabel }}（SD 1.5：{{ checkpoints.length }} 個主模型、{{
          loras.length
        }}
        個 LoRA）
      </span>
      <!-- worker 約每 60 秒掃描一次 models 資料夾；剛放入的模型按這裡重抓即可，不必整頁重新整理 -->
      <el-button size="small" link :loading="isModelsLoading" @click="fetchModels">
        重新整理模型清單
      </el-button>
    </div>

    <el-tabs v-model="activeTab" stretch aria-label="圖片轉換管理分頁" class="custom-tabs">
      <el-tab-pane label="風格管理" name="styles">
        <AdminImageTransformStyleTable
          :styles="styles"
          :is-loading="isStylesLoading"
          :toggling-id="togglingId"
          @create="openCreate()"
          @edit="openEdit"
          @delete="deleteStyle"
          @toggle-active="toggleActive"
        />
      </el-tab-pane>

      <el-tab-pane label="試跑" name="trial">
        <div class="grid grid-cols-1 gap-6 xl:grid-cols-2">
          <AdminImageTransformTrialPanel
            v-model:params="trialParams"
            :selected-file="selectedFile"
            :checkpoints="checkpoints"
            :loras="loras"
            :is-submitting="isTrialSubmitting"
            @select="selectFile"
            @clear="clearFile"
            @submit="submitTrial"
          />

          <div v-if="trialJob" class="space-y-3">
            <AdminImageTransformTrialResult :key="trialJob.id" :job-id="trialJob.id" />
            <el-button class="w-full" :disabled="!lastTrialParams" @click="saveTrialAsStyle">
              以這次試跑的參數存成新風格
            </el-button>
          </div>
          <BaseEmptyState
            v-else
            title="尚未試跑"
            description="選一張圖片、設定參數後送出，結果會顯示在這裡"
          />
        </div>
      </el-tab-pane>
    </el-tabs>

    <BaseFormDialog
      v-model="showDialog"
      :title="dialogTitle"
      :loading="isSaving"
      width="min(760px, 94vw)"
      @confirm="submitAndClose"
    >
      <el-form :model="form" label-position="top" class="pt-2" @submit.prevent>
        <el-alert
          v-if="editingId === null"
          type="success"
          :closable="false"
          show-icon
          class="mb-4"
          title="不知道怎麼設定？建議先試跑"
          description="到「試跑」分頁上傳一張照片調到滿意，再按「以這次試跑的參數存成新風格」，參數會自動帶進來。也可以用下方選單複製現有風格的設定再微調。"
        />
        <el-form-item v-if="editingId === null && styles.length" label="從現有風格複製設定（選填）">
          <el-select
            :model-value="copySourceId"
            clearable
            placeholder="選一個風格，帶入它的模型、LoRA、Prompt 與參數"
            class="w-full"
            @update:model-value="onCopySourceChange($event ?? null)"
          >
            <el-option
              v-for="style in styles"
              :key="style.id"
              :label="`${style.name}（${style.code}）`"
              :value="style.id"
            />
          </el-select>
        </el-form-item>
        <div class="grid grid-cols-1 gap-x-4 sm:grid-cols-2">
          <el-form-item label="代碼 (Code)">
            <el-input
              v-model="form.code"
              :disabled="editingId !== null"
              maxlength="30"
              placeholder="如：watercolor"
            />
            <p class="text-[10px] text-gray-400 mt-1">
              系統內部用的名字，使用者看不到。小寫英數與底線、英文開頭；建立後不可修改
            </p>
          </el-form-item>
          <el-form-item label="名稱">
            <el-input
              v-model="form.name"
              :maxlength="IMAGE_TRANSFORM_STYLE_LIMITS.nameMaxLength"
              show-word-limit
              placeholder="如：水彩風格"
            />
            <p class="text-[10px] text-gray-400 mt-1">使用者在風格卡片上看到的名字</p>
          </el-form-item>
        </div>
        <el-form-item label="說明（顯示在使用者的風格卡片）">
          <el-input
            v-model="form.description"
            type="textarea"
            :rows="2"
            :maxlength="IMAGE_TRANSFORM_STYLE_LIMITS.descriptionMaxLength"
            show-word-limit
          />
        </el-form-item>
        <div class="grid grid-cols-2 gap-x-4">
          <el-form-item label="排序（小的在前）">
            <el-input-number
              v-model="form.sort_order"
              :min="IMAGE_TRANSFORM_STYLE_LIMITS.sortOrder.min"
              :max="IMAGE_TRANSFORM_STYLE_LIMITS.sortOrder.max"
              :precision="0"
              class="w-full!"
            />
          </el-form-item>
          <el-form-item label="狀態">
            <el-switch v-model="form.is_active" active-text="啟用" inactive-text="停用" />
          </el-form-item>
        </div>

        <el-divider content-position="left">生成參數</el-divider>
        <AdminGenerationParamsForm
          v-model="form.params"
          :checkpoints="checkpoints"
          :loras="loras"
        />
      </el-form>

      <template #footer>
        LoRA 最多 {{ GENERATION_PARAMS_LIMITS.maxLoras }} 個；檔案須在模型清單中且為 SD 1.5
      </template>
    </BaseFormDialog>
  </div>
</template>
