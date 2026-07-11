<script setup lang="ts">
import type { AccountPartitionSubmitPayload } from '../components/AccountPartitionDialog.vue'
import type { AccountItem, CreateAccountData, UpdateAccountData } from '../types'
import {
  buildBookableAccountOptions,
  filterBookableAccounts,
  filterRootAccounts,
  getChildAccounts,
  sumFamilyBalancesByNature,
} from '../utils/account-hierarchy'

const {
  list,
  isLoading,
  fetchData,
  createAccount,
  createChildAccountWithTransfer,
  updateAccount,
  closeAccount,
} = useFinanceAccounts({ fetchListOnMount: true })
const { amountHidden, toggleAmountHidden, maskAmount } = useFinancePrivacy()

const showDialog = ref(false)
const showPartitionDialog = ref(false)
const showCloseDialog = ref(false)
const editingItem = ref<AccountItem | null>(null)
const parentForPartition = ref<AccountItem | null>(null)
const closingItem = ref<AccountItem | null>(null)
const closeTransferTargetId = ref<number | null>(null)
const isSubmitting = ref(false)
const isPartitionSubmitting = ref(false)

const openCreate = () => {
  editingItem.value = null
  showDialog.value = true
}

const openEdit = (item: AccountItem) => {
  editingItem.value = item
  showDialog.value = true
}

const openPartition = (parent: AccountItem) => {
  parentForPartition.value = parent
  showPartitionDialog.value = true
}

const handleAccountSubmit = async (
  data: CreateAccountData | UpdateAccountData,
  id?: number,
): Promise<void> => {
  isSubmitting.value = true
  try {
    let success = false
    if (id !== undefined) {
      success = await updateAccount(id, data as UpdateAccountData)
    } else {
      success = await createAccount(data as CreateAccountData)
    }
    if (success) {
      await fetchData()
      showDialog.value = false
      editingItem.value = null
    }
  } finally {
    isSubmitting.value = false
  }
}

const handlePartitionSubmit = async (data: AccountPartitionSubmitPayload): Promise<void> => {
  if (!parentForPartition.value) return
  isPartitionSubmitting.value = true
  try {
    const success = await createChildAccountWithTransfer({
      parent: parentForPartition.value,
      name: data.name,
      note: data.note,
      allocateAmount: data.allocateAmount,
    })
    if (success) {
      await fetchData()
      showPartitionDialog.value = false
      parentForPartition.value = null
    }
  } finally {
    isPartitionSubmitting.value = false
  }
}
const closeTargetOptions = computed(() => {
  if (!closingItem.value) return []
  const options = buildBookableAccountOptions(list.value).filter(
    (opt) => opt.id !== closingItem.value?.id,
  )
  if (closingItem.value.account_nature === 'liability') {
    const liabilityIds = new Set(
      filterBookableAccounts(list.value)
        .filter((a) => a.account_nature === 'liability')
        .map((a) => a.id),
    )
    return options.filter((opt) => liabilityIds.has(opt.id))
  }
  return options
})
const closingBalance = computed(() => Number(closingItem.value?.current_balance ?? '0'))
const isClosingChild = computed(() => closingItem.value?.parent_id != null)
const isClosingLiability = computed(() => closingItem.value?.account_nature === 'liability')
const closingParentName = computed(() => {
  const parentId = closingItem.value?.parent_id
  if (parentId == null) return null
  return list.value.find((a) => a.id === parentId)?.name ?? null
})
const showOptionalTransfer = computed(() => !isClosingChild.value && closingBalance.value > 0)

const openClose = (item: AccountItem) => {
  closingItem.value = item
  closeTransferTargetId.value = null
  showCloseDialog.value = true
}

const submitClose = async () => {
  if (!closingItem.value) return
  const target =
    !isClosingChild.value && closeTransferTargetId.value != null
      ? closeTransferTargetId.value
      : undefined
  const success = await closeAccount(closingItem.value.id, target)
  if (success) {
    showCloseDialog.value = false
    closingItem.value = null
    closeTransferTargetId.value = null
  }
}

const rootAssetAccounts = computed(() =>
  filterRootAccounts(list.value).filter((a) => a.account_nature === 'asset'),
)
const rootLiabilityAccounts = computed(() =>
  filterRootAccounts(list.value).filter((a) => a.account_nature === 'liability'),
)

const getChildren = (parentId: number) => getChildAccounts(list.value, parentId)

const totalAssets = computed(() => sumFamilyBalancesByNature(list.value, 'asset'))
const totalLiabilities = computed(() => sumFamilyBalancesByNature(list.value, 'liability'))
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
        <div v-if="rootAssetAccounts.length > 0">
          <h2
            class="text-sm font-bold text-gray-400 dark:text-zinc-500 uppercase tracking-wider mb-3"
          >
            資產帳戶（{{ rootAssetAccounts.length }}）
          </h2>
          <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            <template v-for="acc in rootAssetAccounts" :key="acc.id">
              <AccountCard
                :account="acc"
                @edit="openEdit"
                @close="openClose"
                @add-child="openPartition"
              />
              <AccountCard
                v-for="child in getChildren(acc.id)"
                :key="child.id"
                :account="child"
                is-child
                @edit="openEdit"
                @close="openClose"
              />
            </template>
          </div>
        </div>

        <!-- 負債帳戶 -->
        <div v-if="rootLiabilityAccounts.length > 0">
          <h2
            class="text-sm font-bold text-gray-400 dark:text-zinc-500 uppercase tracking-wider mb-3"
          >
            負債帳戶（{{ rootLiabilityAccounts.length }}）
          </h2>
          <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            <AccountCard
              v-for="acc in rootLiabilityAccounts"
              :key="acc.id"
              :account="acc"
              @edit="openEdit"
              @close="openClose"
            />
          </div>
        </div>
      </div>
    </div>

    <AccountFormDialog
      v-model="showDialog"
      :edit-data="editingItem"
      :loading="isSubmitting"
      @submit="handleAccountSubmit"
    />

    <AccountPartitionDialog
      v-model="showPartitionDialog"
      :parent-account="parentForPartition"
      :loading="isPartitionSubmitting"
      @submit="handlePartitionSubmit"
    />

    <el-dialog
      v-model="showCloseDialog"
      title="結束並封存帳戶"
      width="460px"
      class="app-custom-dialog"
      :close-on-click-modal="false"
    >
      <div v-if="closingItem" class="space-y-4">
        <p class="text-sm text-gray-600 dark:text-zinc-300">
          帳戶：<strong>{{ closingItem.name }}</strong>
        </p>
        <p class="text-xs text-gray-500 dark:text-zinc-400">
          封存後帳戶會從列表隱藏，歷史交易仍保留。
        </p>
        <div class="rounded-xl p-3 bg-gray-50 dark:bg-zinc-700/40 text-sm">
          目前餘額：
          <strong
            >{{ closingItem.currency }}
            {{
              Number(closingItem.current_balance).toLocaleString('zh-TW', {
                minimumFractionDigits: 0,
                maximumFractionDigits: 2,
              })
            }}</strong
          >
        </div>
        <p
          v-if="isClosingChild && closingBalance > 0"
          class="text-xs text-green-700 dark:text-green-400"
        >
          剩餘餘額將自動轉回母帳
          <strong v-if="closingParentName">「{{ closingParentName }}」</strong>。
        </p>
        <el-form-item
          v-if="showOptionalTransfer"
          :label="isClosingLiability ? '合併至其他負債帳戶（選填）' : '轉入帳戶（選填）'"
        >
          <el-select
            v-model="closeTransferTargetId"
            class="w-full!"
            clearable
            :placeholder="isClosingLiability ? '可不合併，直接封存' : '可不轉，直接封存'"
          >
            <el-option
              v-for="opt in closeTargetOptions"
              :key="opt.id"
              :label="opt.label"
              :value="opt.id"
            />
          </el-select>
          <p v-if="isClosingLiability" class="mt-1 text-xs text-gray-400 dark:text-zinc-500">
            可將欠款合併至其他貸款／信用卡後封存；若要繳清欠款，請先至交易頁建立轉帳（付款帳戶 →
            此帳戶）。
          </p>
          <p v-else class="mt-1 text-xs text-gray-400 dark:text-zinc-500">
            可不轉入其他帳戶直接封存（例如建錯帳）；若要保留可用資金，可選轉入其他帳戶。
          </p>
        </el-form-item>
      </div>
      <template #footer>
        <el-button @click="showCloseDialog = false">取消</el-button>
        <el-button type="primary" @click="submitClose">確認封存</el-button>
      </template>
    </el-dialog>

    <button @click="openCreate" class="app-fab-glass">
      <el-icon><i-ep-plus /></el-icon>
    </button>
  </div>
</template>
