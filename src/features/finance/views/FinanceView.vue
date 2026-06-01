<script setup lang="ts">
import type { FinanceTab } from '../components/FinancePageTabs.vue'
import FinanceAccountView from './FinanceAccountView.vue'
import FinanceBudgetView from './FinanceBudgetView.vue'
import FinanceCategoryView from './FinanceCategoryView.vue'
import FinanceDashboardView from './FinanceDashboardView.vue'
import FinanceGoalView from './FinanceGoalView.vue'
import FinanceReportView from './FinanceReportView.vue'
import FinanceTransactionView from './FinanceTransactionView.vue'

const activeTab = ref<FinanceTab>('dashboard')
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

    <FinancePageTabs v-model="activeTab" />

    <FinanceDashboardView v-if="activeTab === 'dashboard'" />
    <FinanceTransactionView v-else-if="activeTab === 'transactions'" />
    <FinanceAccountView v-else-if="activeTab === 'accounts'" />
    <FinanceBudgetView v-else-if="activeTab === 'budgets'" />
    <FinanceGoalView v-else-if="activeTab === 'goals'" />
    <FinanceReportView v-else-if="activeTab === 'reports'" />
    <FinanceCategoryView v-else-if="activeTab === 'categories'" />
  </div>
</template>
