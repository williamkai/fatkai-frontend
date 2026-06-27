<script setup lang="ts">
import type { AccountItem } from '../types'

const { list, isLoading, fetchData, handleDelete } = useFinanceAccounts({ fetchListOnMount: true })
const { amountHidden, toggleAmountHidden, maskAmount } = useFinancePrivacy()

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
  <div class="space-y-6">
    <!-- 淨資產摘要 -->
    <div v-if="list.length > 0 && !isLoading">
      <BaseCard :hoverable="false" class="!p-4">
        <!-- 標題列 + 眼睛按鈕 -->
        <div class="flex items-center justify-between mb-4">
          <h2 class="text-sm font-bold text-gray-500 dark:text-zinc-400 uppercase tracking-wider">
            資產概覽
          </h2>
          <button
            type="button"
            class="flex items-center gap-1.5 text-xs text-gray-400 dark:text-zinc-500 hover:text-gray-600 dark:hover:text-zinc-300 transition-colors px-2 py-1 rounded-lg hover:bg-gray-100 dark:hover:bg-zinc-700"
            @click="toggleAmountHidden"
          >
            <el-icon size="14">
              <i-ep-view v-if="amountHidden" />
              <i-ep-hide v-else />
            </el-icon>
            {{ amountHidden ? '顯示金額' : '隱藏金額' }}
          </button>
        </div>

        <div class="grid grid-cols-3 gap-4">
          <div class="text-center">
            <p class="text-xs text-gray-400 dark:text-zinc-500 mb-1">總資產</p>
            <p
              class="text-xl font-black tabular-nums"
              :class="
                amountHidden
                  ? 'text-gray-300 dark:text-zinc-600'
                  : 'text-green-600 dark:text-green-400'
              "
            >
              {{ maskAmount(`$${formatAmount(totalAssets)}`) }}
            </p>
          </div>
          <div class="text-center border-x border-gray-100 dark:border-zinc-700">
            <p class="text-xs text-gray-400 dark:text-zinc-500 mb-1">總負債</p>
            <p
              class="text-xl font-black tabular-nums"
              :class="
                amountHidden ? 'text-gray-300 dark:text-zinc-600' : 'text-red-500 dark:text-red-400'
              "
            >
              {{ maskAmount(`$${formatAmount(totalLiabilities)}`) }}
            </p>
          </div>
          <div class="text-center">
            <p class="text-xs text-gray-400 dark:text-zinc-500 mb-1">淨資產</p>
            <p
              class="text-xl font-black tabular-nums"
              :class="
                amountHidden
                  ? 'text-gray-300 dark:text-zinc-600'
                  : netWorth >= 0
                    ? 'text-gray-800 dark:text-zinc-100'
                    : 'text-red-500 dark:text-red-400'
              "
            >
              {{ maskAmount(`$${formatAmount(netWorth)}`) }}
            </p>
          </div>
        </div>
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
          <h2
            class="text-sm font-bold text-gray-400 dark:text-zinc-500 uppercase tracking-wider mb-3"
          >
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
          <h2
            class="text-sm font-bold text-gray-400 dark:text-zinc-500 uppercase tracking-wider mb-3"
          >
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

    <AccountFormDialog v-model="showDialog" :edit-data="editingItem" @success="handleSuccess" />

    <button @click="openCreate" class="app-fab-glass">
      <el-icon><i-ep-plus /></el-icon>
    </button>
  </div>
</template>
