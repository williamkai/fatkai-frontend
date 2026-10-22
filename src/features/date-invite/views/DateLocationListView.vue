<script setup lang="ts">
import LocationFormDialog from '../components/LocationFormDialog.vue'
import { useDateLocationList } from '../composables/useDateLocationList'
import type { CreateLocationData, Location, UpdateLocationData } from '../types'

const {
  list,
  total,
  queryParams,
  isLoading,
  loadError,
  isSaving,
  fetchData,
  handleDelete,
  createLocation,
  updateLocation,
} = useDateLocationList()

const dialogVisible = ref(false)
const editItem = ref<Location | null>(null)

function openCreateDialog(): void {
  editItem.value = null
  dialogVisible.value = true
}

function openEditDialog(location: Location): void {
  editItem.value = location
  dialogVisible.value = true
}

async function handleSubmit(
  data: CreateLocationData | UpdateLocationData,
  id?: number,
): Promise<void> {
  const result = id
    ? await updateLocation(id, data)
    : await createLocation(data as CreateLocationData)
  if (result) dialogVisible.value = false
}
</script>

<template>
  <div class="space-y-6">
    <div class="relative min-h-100">
      <BaseLoading :active="isLoading" />

      <BaseLoadError v-if="!isLoading && loadError" @retry="fetchData" />
      <BaseEmptyState
        v-else-if="!isLoading && list.length === 0"
        title="還沒有任何地點"
        description="先建立常用地點，之後建立約會邀請時可以直接勾選"
        action-label="新增第一個地點"
        @action="openCreateDialog"
      />

      <ul v-else class="rounded-xl overflow-hidden divide-y divide-gray-100 dark:divide-zinc-700">
        <li v-for="location in list" :key="location.id">
          <BaseListItem>
            <template v-if="location.image_url" #prefix>
              <img
                :src="location.image_url"
                alt=""
                class="h-10 w-10 rounded-lg object-cover border border-gray-200 dark:border-zinc-700"
              />
            </template>
            <div>
              <p class="font-bold">{{ location.name }}</p>
              <p v-if="location.address" class="text-sm text-gray-400">{{ location.address }}</p>
            </div>
            <template #suffix>
              <BaseListActions
                @edit="openEditDialog(location)"
                @delete="handleDelete(location.id)"
              />
            </template>
          </BaseListItem>
        </li>
      </ul>

      <BasePagination
        :total="total"
        :page-size="queryParams.per_page || 20"
        v-model:current-page="queryParams.page!"
        @change="fetchData"
      />
    </div>

    <LocationFormDialog
      v-model="dialogVisible"
      :edit-item="editItem"
      :loading="isSaving"
      @submit="handleSubmit"
    />

    <button type="button" aria-label="新增地點" class="app-fab-glass" @click="openCreateDialog">
      <el-icon><i-ep-plus /></el-icon>
    </button>
  </div>
</template>
