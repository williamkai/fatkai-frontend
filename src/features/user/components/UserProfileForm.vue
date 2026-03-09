<script setup lang="ts">
import BaseCard from '@/components/Base/BaseCard.vue'
import BaseLoading from '@/components/Base/BaseLoading.vue'
import { useAuthStore } from '@/stores/auth'
import { ElMessage } from 'element-plus'
import { onMounted, reactive, ref } from 'vue'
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
    }
  } catch (error) {
    console.error(error)
  } finally {
    isLoadingProfile.value = false
  }
}

const saveProfile = async () => {
  isSavingProfile.value = true
  try {
    const res = await userAPI.updateMe({
      nickname: profileForm.nickname,
      purpose: profileForm.purpose,
      gender: profileForm.gender,
      birthday: profileForm.birthday,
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
      <el-form :model="profileForm" label-position="top" class="space-y-4">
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
