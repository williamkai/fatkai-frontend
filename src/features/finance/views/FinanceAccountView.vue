<script setup lang="ts">
import type { AccountItem } from '../types'

const { list, isLoading, fetchData, handleDelete } = useFinanceAccounts()

const showDialog = ref(false)
const editingItem = ref<AccountItem | null>(null)

const openCreate = () => {
  editingItem.value = null
  showDialog.value = true
}

const openEdit = (item: AccountItem) => {
  editingItem.value = item
  showDialog.value = true
}

const handleSuccess = () => fetchData()

const assetAccounts = computed(() => list.value.filter((a) => a.account_nature === 'asset'))
const liabilityAccounts = computed(() => list.value.filter((a) => a.account_nature === 'liability'))

const totalAssets = computed(() =>
  assetAccounts.value.reduce((sum, a) => sum + Number(a.current_balance), 0),
)
const totalLiabilities = computed(() =>
  liabilityAccounts.value.reduce((sum, a) => sum + Number(a.current_balance), 0),
)
const netWorth = computed(() => totalAssets.value - totalLiabilities.value)

const formatAmount = (val: number) =>
  val.toLocaleString('zh-TW', { minimumFractionDigits: 0, maximumFractionDigits: 0 })
</script>

<template>
  <div class="space-y-6 pb-20">
    <BasePageHeader
      title="帳戶管理"
      subtitle="管理您的所有資金帳戶"
      icon="🏦"
      theme="green"
      layout="center"
    />

    <!-- 淨資產摘要 -->
    <div v-if="list.length > 0 && !isLoading" class="grid grid-cols-3 gap-4">
      <BaseCard :hoverable="false" class="!p-4 text-center">
        <p class="text-xs text-gray-400 dark:text-zinc-500 mb-1">總資產</p>
        <p class="text-xl font-black text-green-600 dark:text-green-400 tabular-nums">
          ${{ formatAmount(totalAssets) }}
        </p>
      </BaseCard>
      <BaseCard :hoverable="false" class="!p-4 text-center">
        <p class="text-xs text-gray-400 dark:text-zinc-500 mb-1">總負債</p>
        <p class="text-xl font-black text-red-500 dark:text-red-400 tabular-nums">
          ${{ formatAmount(totalLiabilities) }}
        </p>
      </BaseCard>
      <BaseCard :hoverable="false" class="!p-4 text-center">
        <p class="text-xs text-gray-400 dark:text-zinc-500 mb-1">淨資產</p>
        <p
          class="text-xl font-black tabular-nums"
          :class="netWorth >= 0 ? 'text-gray-800 dark:text-zinc-100' : 'text-red-500 dark:text-red-400'"
        >
          ${{ formatAmount(netWorth) }}
        </p>
      </BaseCard>
    </div>

    <div class="relative min-h-75">
      <BaseLoading :active="isLoading" text="載入帳戶中..." theme="green" />

      <BaseEmptyState
        v-if="!isLoading && list.length === 0"
        icon="🏦"
        title="尚未建立任何帳戶"
        description="新增帳戶以開始記錄財務狀況"
        action-label="新增第一個帳戶"
        @action="openCreate"
      />

      <div
        v-else
        :class="{ 'opacity-40 pointer-events-none': isLoading }"
        class="transition-opacity duration-200 space-y-6"
      >
        <!-- 資產帳戶 -->
        <div v-if="assetAccounts.length > 0">
          <h2 class="text-sm font-bold text-gray-400 dark:text-zinc-500 uppercase tracking-wider mb-3">
            資產帳戶（{{ assetAccounts.length }}）
          </h2>
          <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            <AccountCard
              v-for="acc in assetAccounts"
              :key="acc.id"
              :account="acc"
              @edit="openEdit"
              @delete="handleDelete"
            />
          </div>
        </div>

        <!-- 負債帳戶 -->
        <div v-if="liabilityAccounts.length > 0">
          <h2 class="text-sm font-bold text-gray-400 dark:text-zinc-500 uppercase tracking-wider mb-3">
            負債帳戶（{{ liabilityAccounts.length }}）
          </h2>
          <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            <AccountCard
              v-for="acc in liabilityAccounts"
              :key="acc.id"
              :account="acc"
              @edit="openEdit"
              @delete="handleDelete"
            />
          </div>
        </div>
      </div>
    </div>

    <AccountFormDialog
      v-model="showDialog"
      :edit-data="editingItem"
      @success="handleSuccess"
    />

    <button @click="openCreate" class="app-fab-glass">
      <el-icon><i-ep-plus /></el-icon>
    </button>
  </div>
</template>
