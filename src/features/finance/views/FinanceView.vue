<script setup lang="ts">
import { useFinanceAccessMode } from '../composables/useFinanceAccessMode'
import type { FinanceTab } from '../components/FinancePageTabs.vue'
import FinanceAccountView from './FinanceAccountView.vue'
import FinanceBudgetView from './FinanceBudgetView.vue'
import FinanceCategoryView from './FinanceCategoryView.vue'
import FinanceDashboardView from './FinanceDashboardView.vue'
import FinanceGoalView from './FinanceGoalView.vue'
import FinanceReportView from './FinanceReportView.vue'
import FinanceTransactionView from './FinanceTransactionView.vue'

const activeTab = ref<FinanceTab>('dashboard')
const accessMode = useFinanceAccessMode()

// 目前六個分頁（含報表）本機模式下都已有對應邏輯，沒有需要停用的分頁；
// 保留 disabledTabs 這條管線給之後真的有本機模式做不到的功能用（比照 FinancePageTabs.vue 的 isDisabled 機制）。
const disabledTabs = computed<FinanceTab[]>(() => [])

const bannerText = computed<string>(() => {
  switch (accessMode.mode.value) {
    case 'local_only_forced':
      return '目前資料只存在這台裝置，不會上傳到伺服器。沒有記帳理財模組權限，若想跨裝置同步，請先申請權限。注意：清除瀏覽器資料或換裝置，資料將無法找回。'
    case 'local_only_by_choice':
      return '目前資料只存在這台裝置，不會上傳到伺服器。你已有模組權限，可至設定頁隨時開啟同步。注意：開啟同步前若清除瀏覽器資料或換裝置，資料將無法找回。'
    default:
      return ''
  }
})
</script>

<template>
  <div class="space-y-6 pb-6">
    <BasePageHeader
      title="記帳理財"
      subtitle="帳戶、收支、預算與目標一站掌握"
      icon="/images/finance/dashboard.png"
      theme="green"
      layout="center"
    />

    <div
      v-if="accessMode.isLocalOnly.value"
      class="mx-auto max-w-3xl rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800 dark:border-amber-800 dark:bg-amber-900/30 dark:text-amber-200"
    >
      🔒 {{ bannerText }}
    </div>

    <FinancePageTabs v-model="activeTab" :disabled-tabs="disabledTabs" />

    <FinanceDashboardView v-if="activeTab === 'dashboard'" />
    <FinanceTransactionView v-else-if="activeTab === 'transactions'" />
    <FinanceAccountView v-else-if="activeTab === 'accounts'" />
    <FinanceBudgetView v-else-if="activeTab === 'budgets'" />
    <FinanceGoalView v-else-if="activeTab === 'goals'" />
    <FinanceReportView v-else-if="activeTab === 'reports'" />
    <FinanceCategoryView v-else-if="activeTab === 'categories'" />
  </div>
</template>
