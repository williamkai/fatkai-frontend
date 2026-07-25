<script setup lang="ts">
import { MODULE_PAGE_DEPENDENCY_HINTS } from '@/core/router/modulePageDependencies'
import { SystemModuleCode } from '@/core/types'

const { modules, isLoadingModules, applyingModuleCode, applyModule } = useUserModule()

const dependencyHint = (code: string): string | undefined => {
  if (!(Object.values(SystemModuleCode) as string[]).includes(code)) return undefined
  return MODULE_PAGE_DEPENDENCY_HINTS[code as SystemModuleCode]
}
</script>

<template>
  <BaseCard class="relative min-h-100">
    <BaseLoading :active="isLoadingModules" theme="indigo" />

    <div v-if="modules.length === 0 && !isLoadingModules" class="text-center py-20 text-gray-400">
      目前沒有可用的模組。
    </div>

    <div v-else class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 pt-2">
      <div
        v-for="mod in modules"
        :key="mod.code"
        class="border border-gray-200 dark:border-zinc-700 rounded-2xl p-5 hover:shadow-md transition-all flex flex-col h-full bg-gray-50/50 dark:bg-zinc-800/30"
      >
        <div class="flex items-start justify-between mb-4">
          <div>
            <h3 class="font-bold text-lg text-gray-900 dark:text-white">{{ mod.name }}</h3>
            <span
              class="text-[10px] font-mono bg-indigo-100 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-400 px-2 py-0.5 rounded mt-1 inline-block"
            >
              {{ mod.code }}
            </span>
          </div>

          <el-tag v-if="mod.current_status === 'active'" type="success" effect="light" round
            >已開通</el-tag
          >
          <el-tag v-else-if="mod.current_status === 'pending'" type="warning" effect="light" round
            >審核中</el-tag
          >
          <el-tag v-else-if="mod.current_status === 'rejected'" type="danger" effect="light" round
            >已拒絕</el-tag
          >
          <el-tag v-else-if="mod.current_status === 'revoked'" type="danger" effect="light" round
            >已撤銷</el-tag
          >
          <el-tag v-else type="info" effect="light" round>未開通</el-tag>
        </div>

        <p
          class="text-sm text-gray-500 dark:text-gray-400 flex-1 leading-relaxed"
          :class="dependencyHint(mod.code) ? 'mb-2' : 'mb-6'"
        >
          {{ mod.description || '暫無描述' }}
        </p>
        <p
          v-if="dependencyHint(mod.code)"
          class="text-xs text-amber-700 dark:text-amber-400/90 mb-6 leading-relaxed"
        >
          {{ dependencyHint(mod.code) }}
        </p>

        <div class="mt-auto">
          <button
            v-if="
              mod.current_status === 'none' ||
              mod.current_status === 'rejected' ||
              mod.current_status === 'revoked'
            "
            :disabled="applyingModuleCode !== null"
            @click="applyModule(mod.code, mod.name)"
            class="w-full py-2.5 rounded-xl text-sm font-bold bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-400 disabled:cursor-not-allowed text-white transition-colors active:scale-[0.98]"
          >
            {{
              applyingModuleCode === mod.code
                ? '申請送出中…'
                : mod.current_status === 'rejected' || mod.current_status === 'revoked'
                  ? '重新申請'
                  : '立即申請'
            }}
          </button>
          <button
            v-else-if="mod.current_status === 'pending'"
            disabled
            class="w-full py-2.5 rounded-xl text-sm font-bold bg-orange-100 text-orange-600 dark:bg-orange-900/30 dark:text-orange-400 cursor-not-allowed"
          >
            申請審核中
          </button>
          <button
            v-else-if="mod.current_status === 'active'"
            disabled
            class="w-full py-2.5 rounded-xl text-sm font-bold bg-green-100 text-green-600 dark:bg-green-900/30 dark:text-green-400 cursor-not-allowed"
          >
            已擁有此權限
          </button>
        </div>
      </div>
    </div>
  </BaseCard>
</template>
