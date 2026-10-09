<script setup lang="ts">
import { useAdminFoodImport } from '../composables/useAdminFoodImport'
import { describeImportEffects } from '../utils/foodImportSummary'
import type { FoodImportStatus } from '../types'

const { loadedFile, options, isRunning, result, canApply, loadFile, clearFile, runDryRun, apply } =
  useAdminFoodImport()

const fileInputRef = ref<HTMLInputElement | null>(null)

const STATUS_LABEL: Record<FoodImportStatus, string> = {
  created: '新建',
  linked: '連結既有',
  updated: '更新',
  skipped: '略過',
  failed: '失敗',
}
const STATUS_TAG: Record<FoodImportStatus, 'success' | 'primary' | 'warning' | 'info' | 'danger'> =
  {
    created: 'success',
    linked: 'primary',
    updated: 'warning',
    skipped: 'info',
    failed: 'danger',
  }

const isUpdateMode = computed(() => options.on_existing === 'update')

/** 只列出有話要說的項目（失敗、略過、更新 Fork），其餘靠上方彙總，避免 500 列洗版 */
const noteworthyItems = computed(
  () =>
    result.value?.items.filter(
      (item) => item.status === 'failed' || item.status === 'skipped' || item.reason,
    ) ?? [],
)

const onFileChange = async (event: Event): Promise<void> => {
  const target = event.target as HTMLInputElement
  const file = target.files?.[0]
  if (file) await loadFile(file)
  target.value = ''
}

const handleApply = async (): Promise<void> => {
  const file = loadedFile.value
  if (!file) return
  try {
    await ElMessageBox.confirm(
      [
        `將把「${file.fileName}」的 ${file.items.length} 筆資料正式匯入廠商 ${file.vendorCode}。`,
        ...describeImportEffects(options, result.value).map((line) => `・${line}`),
        '後端全有或全無，失敗不會寫入任何資料。',
      ].join('\n'),
      '確認正式匯入',
      {
        confirmButtonText: '正式匯入',
        cancelButtonText: '取消',
        type: 'warning',
        customStyle: { whiteSpace: 'pre-line' },
      },
    )
  } catch {
    return
  }
  await apply()
}
</script>

<template>
  <div class="space-y-6">
    <BasePageHeader
      title="食物匯入"
      subtitle="選擇離線腳本產生的 JSON 檔，先試跑確認沒有問題再正式匯入"
      icon="📥"
      theme="indigo"
      layout="center"
    />

    <input
      ref="fileInputRef"
      type="file"
      accept="application/json,.json"
      class="hidden"
      @change="onFileChange"
    />

    <BaseCard class="space-y-5">
      <div class="flex flex-wrap items-center gap-3">
        <el-button type="primary" :disabled="isRunning" @click="fileInputRef?.click()">
          選擇 JSON 檔
        </el-button>
        <template v-if="loadedFile">
          <span class="text-sm text-gray-700 dark:text-zinc-200">
            {{ loadedFile.fileName }}：廠商 <strong>{{ loadedFile.vendorCode }}</strong
            >，共 {{ loadedFile.items.length }} 筆
          </span>
          <el-button link :disabled="isRunning" @click="clearFile">移除</el-button>
        </template>
        <span v-else class="text-sm text-gray-400">
          檔案需為 { vendor_code, items }，單檔最多 500 筆（腳本會自動分批）
        </span>
      </div>

      <el-form label-position="top" class="grid gap-4 sm:grid-cols-2">
        <el-form-item label="資料已存在時">
          <el-radio-group v-model="options.on_existing" :disabled="isRunning">
            <el-radio-button label="略過" value="skip" />
            <el-radio-button label="更新來源欄位" value="update" />
          </el-radio-group>
        </el-form-item>
        <div class="space-y-1">
          <el-checkbox v-model="options.include_edited" :disabled="!isUpdateMode || isRunning">
            含人工編輯過的食物
          </el-checkbox>
          <el-checkbox v-model="options.update_forks" :disabled="!isUpdateMode || isRunning">
            連同未調整的私人 Fork 一起更新
          </el-checkbox>
          <el-checkbox v-model="options.update_brand" :disabled="!isUpdateMode || isRunning">
            補品牌（會一併改名稱）
          </el-checkbox>
        </div>
      </el-form>

      <div class="flex flex-wrap gap-3">
        <el-button :disabled="!loadedFile" :loading="isRunning" @click="runDryRun">
          試跑（不寫入）
        </el-button>
        <el-button type="danger" :disabled="!canApply || isRunning" @click="handleApply">
          正式匯入
        </el-button>
        <p v-if="loadedFile && !canApply" class="self-center text-xs text-gray-400">
          試跑通過（失敗 0 筆）後才能正式匯入；改檔或改選項需重新試跑
        </p>
      </div>
    </BaseCard>

    <BaseCard v-if="result" class="space-y-4">
      <h3 class="font-bold">{{ result.dry_run ? '試跑結果（未寫入）' : '匯入結果（已寫入）' }}</h3>
      <dl class="grid grid-cols-3 gap-3 text-center sm:grid-cols-6">
        <div
          v-for="[label, value] in [
            ['新建', result.created],
            ['連結既有', result.linked],
            ['更新', result.updated],
            ['略過', result.skipped],
            ['Fork 更新', result.forks_updated],
            ['失敗', result.failed],
          ]"
          :key="label"
          class="rounded-xl bg-gray-50 p-3 dark:bg-zinc-800"
        >
          <dt class="text-xs text-gray-500">{{ label }}</dt>
          <dd class="text-xl font-black" :class="label === '失敗' && value ? 'text-red-500' : ''">
            {{ value }}
          </dd>
        </div>
      </dl>

      <el-table v-if="noteworthyItems.length > 0" :data="noteworthyItems" max-height="420">
        <el-table-column label="#" prop="index" width="70" />
        <el-table-column label="商品代碼" prop="vendor_product_code" width="130" />
        <el-table-column label="名稱" prop="name" min-width="160" />
        <el-table-column label="結果" width="100">
          <template #default="{ row }">
            <el-tag :type="STATUS_TAG[row.status as FoodImportStatus]" size="small">
              {{ STATUS_LABEL[row.status as FoodImportStatus] }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="原因" prop="reason" min-width="220" />
      </el-table>
    </BaseCard>
  </div>
</template>
