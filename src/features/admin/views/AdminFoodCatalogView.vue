<script setup lang="ts">
import { useAdminFoodCatalog } from '../composables/useAdminFoodCatalog'
import type { AdminFoodCategory, AdminFoodVendor, FoodMetaFormValue } from '../types'

const {
  isLoading,
  isSubmitting,
  vendors,
  categories,
  channelOptions,
  fetchAll,
  createVendor,
  updateVendor,
  deleteVendor,
  createCategory,
  updateCategory,
  deleteCategory,
} = useAdminFoodCatalog()

const activeTab = ref<'vendor' | 'category'>('vendor')
const showDialog = ref(false)
const editingVendor = ref<AdminFoodVendor | null>(null)
const editingCategory = ref<AdminFoodCategory | null>(null)

const editData = computed<FoodMetaFormValue | null>(() => {
  if (activeTab.value === 'vendor' && editingVendor.value) {
    const { code, name, channel, sort_order, is_active } = editingVendor.value
    return { code, name, channel, sort_order, is_active }
  }
  if (activeTab.value === 'category' && editingCategory.value) {
    const { code, name, sort_order, is_active } = editingCategory.value
    return { code, name, channel: '', sort_order, is_active }
  }
  return null
})

const openCreate = (): void => {
  editingVendor.value = null
  editingCategory.value = null
  showDialog.value = true
}
const openEditVendor = (vendor: AdminFoodVendor): void => {
  editingVendor.value = vendor
  showDialog.value = true
}
const openEditCategory = (category: AdminFoodCategory): void => {
  editingCategory.value = category
  showDialog.value = true
}

const handleSubmit = async (data: FoodMetaFormValue): Promise<void> => {
  let ok = false
  if (activeTab.value === 'vendor') {
    const { code, ...rest } = data
    ok = editingVendor.value
      ? await updateVendor(editingVendor.value.id, rest)
      : await createVendor({ code, ...rest })
  } else {
    const { code, name, sort_order, is_active } = data
    ok = editingCategory.value
      ? await updateCategory(editingCategory.value.id, { name, sort_order, is_active })
      : await createCategory({ code, name, sort_order, is_active })
  }
  if (ok) showDialog.value = false
}

/** 直接在列表切換啟用狀態（停用是仍有食物使用時唯一的下架方式） */
const toggleVendorActive = (vendor: AdminFoodVendor, value: boolean): Promise<boolean> =>
  updateVendor(vendor.id, { is_active: value })
const toggleCategoryActive = (category: AdminFoodCategory, value: boolean): Promise<boolean> =>
  updateCategory(category.id, { is_active: value })

onMounted(() => {
  void fetchAll()
})
</script>

<template>
  <div class="space-y-6">
    <BasePageHeader
      title="食物廠商與分類"
      subtitle="維護食物可選的廠商（全家、7-11…）與分類（飯糰、飲料…）"
      icon="🏪"
      theme="indigo"
      layout="center"
    />

    <div class="flex items-center justify-between gap-3">
      <el-radio-group v-model="activeTab">
        <el-radio-button label="廠商" value="vendor" />
        <el-radio-button label="分類" value="category" />
      </el-radio-group>
      <el-button type="primary" @click="openCreate">
        新增{{ activeTab === 'vendor' ? '廠商' : '分類' }}
      </el-button>
    </div>

    <div
      class="relative min-h-60 overflow-hidden rounded-2xl border border-gray-100 bg-white p-4 shadow-sm dark:border-zinc-800 dark:bg-zinc-900"
    >
      <BaseLoading :active="isLoading || isSubmitting" text="處理中..." theme="indigo" />

      <el-table v-if="activeTab === 'vendor'" :data="vendors" row-key="id" style="width: 100%">
        <el-table-column label="名稱" prop="name" min-width="120" />
        <el-table-column label="代碼" prop="code" min-width="140" />
        <el-table-column label="通路類型" prop="channel_label" min-width="100" />
        <el-table-column label="排序" prop="sort_order" width="80" />
        <el-table-column label="啟用" width="90" align="center">
          <template #default="{ row }">
            <el-switch
              :model-value="row.is_active"
              :aria-label="`切換廠商 ${row.name} 的啟用狀態`"
              @change="
                (value: string | number | boolean) => toggleVendorActive(row, value === true)
              "
            />
          </template>
        </el-table-column>
        <el-table-column label="操作" width="140" align="right">
          <template #default="{ row }">
            <el-button size="small" @click="openEditVendor(row)">編輯</el-button>
            <el-button size="small" type="danger" plain @click="deleteVendor(row)">刪除</el-button>
          </template>
        </el-table-column>
      </el-table>

      <el-table v-else :data="categories" row-key="id" style="width: 100%">
        <el-table-column label="名稱" prop="name" min-width="120" />
        <el-table-column label="代碼" prop="code" min-width="140" />
        <el-table-column label="排序" prop="sort_order" width="80" />
        <el-table-column label="啟用" width="90" align="center">
          <template #default="{ row }">
            <el-switch
              :model-value="row.is_active"
              :aria-label="`切換分類 ${row.name} 的啟用狀態`"
              @change="
                (value: string | number | boolean) => toggleCategoryActive(row, value === true)
              "
            />
          </template>
        </el-table-column>
        <el-table-column label="操作" width="140" align="right">
          <template #default="{ row }">
            <el-button size="small" @click="openEditCategory(row)">編輯</el-button>
            <el-button size="small" type="danger" plain @click="deleteCategory(row)">
              刪除
            </el-button>
          </template>
        </el-table-column>
      </el-table>

      <BaseEmptyState
        v-if="!isLoading && (activeTab === 'vendor' ? vendors : categories).length === 0"
        :title="activeTab === 'vendor' ? '還沒有廠商' : '還沒有分類'"
        description="可以按右上角新增"
      />
    </div>

    <AdminFoodMetaFormDialog
      v-model="showDialog"
      :kind="activeTab"
      :edit-data="editData"
      :channel-options="channelOptions"
      :loading="isSubmitting"
      @submit="handleSubmit"
    />
  </div>
</template>
