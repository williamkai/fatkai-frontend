<script setup lang="ts">
import type { AccountItem } from '../../types'
import { ACCOUNT_TYPE_DISPLAY_MAP } from '../../constants/accountType'
import { filterRootAccounts, getChildAccounts } from '../../utils/accountHierarchy'
import { formatFinanceCurrency } from '../../utils/formatFinanceAmount'

const props = defineProps<{
  accounts: AccountItem[]
}>()

const { amountHidden, maskAmount } = useFinancePrivacy()

const expandedParentIds = ref<Set<number>>(new Set())

const rootAccounts = computed(() => filterRootAccounts(props.accounts))

const toggleExpand = (parentId: number) => {
  const next = new Set(expandedParentIds.value)
  if (next.has(parentId)) next.delete(parentId)
  else next.add(parentId)
  expandedParentIds.value = next
}

const getChildren = (parentId: number) => getChildAccounts(props.accounts, parentId)
</script>

<template>
  <div class="space-y-1">
    <template v-for="acc in rootAccounts" :key="acc.id">
      <div
        class="flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-gray-50 dark:hover:bg-zinc-700/40 transition-colors duration-150"
      >
        <button
          v-if="!acc.is_leaf"
          type="button"
          class="w-5 h-5 shrink-0 flex items-center justify-center text-gray-400 hover:text-gray-600 dark:hover:text-zinc-300"
          :aria-label="expandedParentIds.has(acc.id) ? '收合子帳' : '展開子帳'"
          :aria-expanded="expandedParentIds.has(acc.id)"
          :aria-controls="`dashboard-account-children-${acc.id}`"
          @click="toggleExpand(acc.id)"
        >
          <el-icon size="14">
            <i-ep-arrow-down v-if="expandedParentIds.has(acc.id)" />
            <i-ep-arrow-right v-else />
          </el-icon>
        </button>
        <span v-else class="w-5 shrink-0" />

        <span class="text-xl shrink-0">{{ ACCOUNT_TYPE_DISPLAY_MAP[acc.account_type].icon }}</span>
        <div class="flex-1 min-w-0">
          <p class="text-sm font-semibold text-gray-800 dark:text-zinc-100 truncate">
            {{ acc.name }}
            <el-tag v-if="!acc.is_leaf" size="small" type="info" effect="plain" class="ml-1.5!">
              父帳
            </el-tag>
          </p>
          <p class="text-xs text-gray-400 dark:text-zinc-500">
            {{ acc.currency }}
            <span v-if="!acc.is_leaf">
              · 本戶
              {{ maskAmount(formatFinanceCurrency('$', Number(acc.family_balance))) }}</span
            >
          </p>
        </div>
        <p
          class="text-sm font-bold tabular-nums shrink-0"
          :class="
            amountHidden
              ? 'text-gray-300 dark:text-zinc-600'
              : acc.account_nature === 'liability'
                ? 'text-red-500 dark:text-red-400'
                : 'text-gray-800 dark:text-zinc-100'
          "
        >
          {{ maskAmount(formatFinanceCurrency('$', Number(acc.current_balance))) }}
        </p>
      </div>

      <div
        v-if="!acc.is_leaf && expandedParentIds.has(acc.id)"
        :id="`dashboard-account-children-${acc.id}`"
        class="ml-8 space-y-1 border-l border-gray-100 dark:border-zinc-700 pl-2"
      >
        <div
          v-for="child in getChildren(acc.id)"
          :key="child.id"
          class="flex items-center gap-3 px-3 py-2 rounded-xl hover:bg-gray-50 dark:hover:bg-zinc-700/40 transition-colors duration-150"
        >
          <span class="text-lg shrink-0">{{
            ACCOUNT_TYPE_DISPLAY_MAP[child.account_type].icon
          }}</span>
          <div class="flex-1 min-w-0">
            <p class="text-sm font-medium text-gray-700 dark:text-zinc-200 truncate">
              {{ child.name }}
            </p>
            <p class="text-xs text-gray-400 dark:text-zinc-500">{{ child.currency }}</p>
          </div>
          <p
            class="text-sm font-semibold tabular-nums shrink-0"
            :class="
              amountHidden
                ? 'text-gray-300 dark:text-zinc-600'
                : child.account_nature === 'liability'
                  ? 'text-red-500 dark:text-red-400'
                  : 'text-gray-700 dark:text-zinc-200'
            "
          >
            {{ maskAmount(formatFinanceCurrency('$', Number(child.current_balance))) }}
          </p>
        </div>
      </div>
    </template>

    <div
      v-if="accounts.length === 0"
      class="text-center py-6 text-sm text-gray-400 dark:text-zinc-500"
    >
      尚未建立任何帳戶
    </div>
  </div>
</template>
