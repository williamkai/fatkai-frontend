<script setup lang="ts">
  import { ref, onMounted } from 'vue'
  import { ElMessage, ElMessageBox } from 'element-plus'
  import { userAPI, type AvailableModule } from '@/api/user'

  import BaseLoading from '@/components/Base/BaseLoading.vue'
  import BaseCard from '@/components/Base/BaseCard.vue'

  const modules = ref<AvailableModule[]>([])
  const isLoadingModules = ref(false)

  const fetchModules = async () => {
    isLoadingModules.value = true
    try {
      const res = await userAPI.getModules()
      if (res.result) modules.value = res.data
    } catch (error) {
      console.error(error)
    } finally {
      isLoadingModules.value = false
    }
  }

  const handleApply = async (moduleCode: string, moduleName: string) => {
    try {
      await ElMessageBox.confirm(`確定要申請開通「${moduleName}」嗎？`, '申請確認', {
        confirmButtonText: '確定申請',
        cancelButtonText: '取消',
        type: 'info',
      })

      await userAPI.applyModule(moduleCode)
      ElMessage.success('申請已送出，請靜候管理員審核')
      fetchModules()
    } catch (e) {
      if (e !== 'cancel') console.error(e)
    }
  }

  onMounted(() => {
    fetchModules()
  })
</script>

<template>
  <BaseCard class="relative min-h-[400px]">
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
          <el-tag v-else type="info" effect="light" round>未開通</el-tag>
        </div>

        <p class="text-sm text-gray-500 dark:text-gray-400 flex-1 mb-6 leading-relaxed">
          {{ mod.description || '暫無描述' }}
        </p>

        <div class="mt-auto">
          <button
            v-if="mod.current_status === 'none' || mod.current_status === 'rejected'"
            @click="handleApply(mod.code, mod.name)"
            class="w-full py-2.5 rounded-xl text-sm font-bold bg-indigo-600 hover:bg-indigo-700 text-white transition-colors active:scale-[0.98]"
          >
            {{ mod.current_status === 'rejected' ? '重新申請' : '立即申請' }}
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
