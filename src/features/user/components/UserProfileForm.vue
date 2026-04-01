<script setup lang="ts">
import { userAPI } from '../api'
import type { UpdateProfileData } from '../types'

const authStore = useAuthStore()

const isLoadingProfile = ref(false)
const isSavingProfile = ref(false)
const profileForm = reactive<UpdateProfileData>({
  nickname: null,
  purpose: null,
  gender: null,
  birthday: null,
  carbs_ratio: 50,
  protein_ratio: 20,
  fat_ratio: 30,
})

const macrosTotal = computed(() => {
  const c = profileForm.carbs_ratio || 0
  const p = profileForm.protein_ratio || 0
  const f = profileForm.fat_ratio || 0
  return c + p + f
})

const fetchProfile = async () => {
  isLoadingProfile.value = true
  try {
    const res = await userAPI.getMe()
    if (res.result && res.data.profile) {
      profileForm.nickname = res.data.profile.nickname
      profileForm.purpose = res.data.profile.purpose
      profileForm.gender = res.data.profile.gender
      profileForm.birthday = res.data.profile.birthday
      profileForm.carbs_ratio = res.data.profile.carbs_ratio ?? 50
      profileForm.protein_ratio = res.data.profile.protein_ratio ?? 20
      profileForm.fat_ratio = res.data.profile.fat_ratio ?? 30
    }
  } catch (error) {
    console.error(error)
  } finally {
    isLoadingProfile.value = false
  }
}

const saveProfile = async () => {
  if (macrosTotal.value !== 100) {
    ElMessage.warning(`三大營養素比例總和必須為 100% (當前: ${macrosTotal.value}%)`)
    return
  }
  isSavingProfile.value = true
  try {
    const res = await userAPI.updateMe({
      nickname: profileForm.nickname,
      purpose: profileForm.purpose,
      gender: profileForm.gender,
      birthday: profileForm.birthday,
      carbs_ratio: profileForm.carbs_ratio,
      protein_ratio: profileForm.protein_ratio,
      fat_ratio: profileForm.fat_ratio,
    })
    ElMessage.success('個人資料更新成功')

    if (authStore.user && res.data) {
      authStore.user.nickname = res.data.profile?.nickname ?? null
    }
  } catch (error) {
    console.error(error)
  } finally {
    isSavingProfile.value = false
  }
}

onMounted(() => {
  fetchProfile()
})
</script>

<template>
  <BaseCard class="relative min-h-[400px]">
    <BaseLoading :active="isLoadingProfile" theme="indigo" />

    <div class="max-w-xl mx-auto mt-4">
      <el-form :model="profileForm" label-position="top" class="space-y-4 app-custom-form">
        <el-form-item label="登入帳號">
          <el-input :model-value="authStore.user?.username" disabled />
          <p class="text-[10px] text-gray-400 mt-1">帳號不可修改</p>
        </el-form-item>

        <el-form-item label="顯示暱稱 (Nickname)">
          <el-input v-model="profileForm.nickname" placeholder="系統中顯示的名稱" />
        </el-form-item>

        <div class="grid grid-cols-2 gap-4">
          <el-form-item label="性別">
            <el-select v-model="profileForm.gender" placeholder="選擇性別" class="w-full">
              <el-option label="男性" value="M" />
              <el-option label="女性" value="F" />
              <el-option label="其他/不公開" value="O" />
            </el-select>
          </el-form-item>

          <el-form-item label="生日">
            <el-date-picker
              v-model="profileForm.birthday"
              type="date"
              placeholder="選擇生日"
              format="YYYY-MM-DD"
              value-format="YYYY-MM-DD"
              class="!w-full"
            />
          </el-form-item>
        </div>

        <el-form-item label="使用目的 (Purpose)">
          <el-select
            v-model="profileForm.purpose"
            placeholder="您使用本系統的主要目標"
            class="w-full"
          >
            <el-option label="減脂" value="lose_fat" />
            <el-option label="增肌" value="gain_muscle" />
            <el-option label="健康維持" value="maintain_health" />
            <el-option label="提升運動表現" value="improve_performance" />
          </el-select>
        </el-form-item>
        <div class="pt-4 border-t border-gray-100 dark:border-zinc-700">
          <h3 class="text-sm font-bold text-gray-700 dark:text-gray-200 mb-4 text-center">
            飲食策略 (營養素比例)
          </h3>

          <div class="grid grid-cols-3 gap-3">
            <el-form-item label="碳水 (%)">
              <el-input-number
                v-model="profileForm.carbs_ratio"
                :min="0"
                :max="100"
                controls-position="right"
                class="!w-full"
              />
            </el-form-item>
            <el-form-item label="蛋白質 (%)">
              <el-input-number
                v-model="profileForm.protein_ratio"
                :min="0"
                :max="100"
                controls-position="right"
                class="!w-full"
              />
            </el-form-item>
            <el-form-item label="脂肪 (%)">
              <el-input-number
                v-model="profileForm.fat_ratio"
                :min="0"
                :max="100"
                controls-position="right"
                class="!w-full"
              />
            </el-form-item>
          </div>

          <div class="flex flex-col items-center text-xs mt-1 px-1 gap-1">
            <span
              :class="macrosTotal === 100 ? 'text-emerald-500 font-bold' : 'text-red-500 font-bold'"
              class="text-center"
            >
              當前總和: {{ macrosTotal }}%
            </span>
            <span v-show="macrosTotal !== 100" class="text-red-500 text-center">
              請調整至 100% 才可儲存
            </span>
          </div>
        </div>

        <div class="pt-4 flex justify-center">
          <button
            type="button"
            @click="saveProfile"
            :disabled="isSavingProfile"
            class="px-6 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl transition-all disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {{ isSavingProfile ? '儲存中...' : '儲存變更' }}
          </button>
        </div>
      </el-form>
    </div>
  </BaseCard>
</template>
