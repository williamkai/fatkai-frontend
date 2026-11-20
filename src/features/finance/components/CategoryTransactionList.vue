<script setup lang="ts">
import type { CategoryTransactionFilter } from '../types'
import { useFinanceCategoryTransactions } from '../composables/useFinanceCategoryTransactions'

const props = defineProps<{
  filter: CategoryTransactionFilter
}>()

const { list, total, isLoading, loadError, queryParams, fetchData, changePage } =
  useFinanceCategoryTransactions(props.filter)
</script>

<template>
  <div class="relative min-h-40">
    <BaseLoading :active="isLoading" text="載入明細中..." theme="green" />

    <BaseLoadError v-if="!isLoading && loadError" @retry="fetchData" />
    <BaseEmptyState
      v-else-if="!isLoading && list.length === 0"
      icon="📋"
      title="這段期間沒有交易"
      description="此分類在報表期間內沒有符合的交易記錄"
    />

    <div v-else class="space-y-3">
      <p class="text-xs text-gray-500 dark:text-zinc-400">共 {{ total }} 筆</p>
      <ul
        class="divide-y divide-gray-100 dark:divide-zinc-700 rounded-2xl border border-gray-100 dark:border-zinc-700 bg-white dark:bg-zinc-800 overflow-hidden"
      >
        <li v-for="tx in list" :key="tx.id">
          <TransactionListItem :transaction="tx" readonly />
        </li>
      </ul>
      <BasePagination
        v-if="total > (queryParams.per_page ?? 20)"
        v-model:current-page="queryParams.page!"
        :total="total"
        :page-size="queryParams.per_page ?? 20"
        theme="green"
        @change="changePage"
      />
    </div>
  </div>
</template>
