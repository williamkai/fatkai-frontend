<script setup lang="ts">
import { CUTE_MAIN_STEP_ACTION_OPTIONS } from '../constants'
import {
  buildCuteStyleExtra,
  splitCuteStyleExtra,
  validateCuteStepsEditor,
} from '../utils/cuteStyleExtra'
import type { DateInviteCuteStyleExtra } from '../types'
import type { EditableCuteDeclineStep, EditableCuteMainStep } from '../utils/cuteStyleExtra'

const props = defineProps<{
  modelValue: DateInviteCuteStyleExtra
}>()

const emit = defineEmits<{
  (e: 'update:modelValue', val: DateInviteCuteStyleExtra): void
}>()

const initial = splitCuteStyleExtra(props.modelValue)
const mainSteps = reactive<EditableCuteMainStep[]>(initial.mainSteps.map((s) => ({ ...s })))
const endingText = ref(initial.endingText)
const declineSteps = reactive<EditableCuteDeclineStep[]>(
  initial.declineSteps.map((s) => ({ ...s })),
)

const errors = computed(() => validateCuteStepsEditor(mainSteps, endingText.value))
const isValid = computed(() => errors.value.length === 0)

defineExpose({ isValid })

watch(
  [mainSteps, endingText, declineSteps],
  () => {
    emit('update:modelValue', buildCuteStyleExtra(mainSteps, endingText.value, declineSteps))
  },
  { deep: true },
)

function addMainStep(): void {
  mainSteps.push({ action: 'message', text: '', imageUrl: '', notePrompt: '' })
}

function removeMainStep(index: number): void {
  mainSteps.splice(index, 1)
}

function moveMainStep(index: number, offset: -1 | 1): void {
  const target = index + offset
  if (target < 0 || target >= mainSteps.length) return
  const item = mainSteps[index]
  if (!item) return
  mainSteps.splice(index, 1)
  mainSteps.splice(target, 0, item)
}

function addDeclineStep(): void {
  declineSteps.push({ text: '', imageUrl: '', declineLabel: '', acceptLabel: '' })
}

function removeDeclineStep(index: number): void {
  declineSteps.splice(index, 1)
}

function moveDeclineStep(index: number, offset: -1 | 1): void {
  const target = index + offset
  if (target < 0 || target >= declineSteps.length) return
  const item = declineSteps[index]
  if (!item) return
  declineSteps.splice(index, 1)
  declineSteps.splice(target, 0, item)
}
</script>

<template>
  <div class="space-y-5">
    <el-alert v-if="errors.length" type="warning" :closable="false" show-icon>
      <ul class="list-disc pl-4 space-y-0.5">
        <li v-for="err in errors" :key="err">{{ err }}</li>
      </ul>
    </el-alert>

    <div>
      <h4 class="font-bold mb-2">對話步驟</h4>
      <div class="space-y-3">
        <div
          v-for="(step, index) in mainSteps"
          :key="index"
          class="border border-gray-200 dark:border-zinc-700 rounded-xl p-3 space-y-2"
        >
          <div class="flex items-center justify-between gap-2">
            <span class="text-xs font-bold text-gray-400">第 {{ index + 1 }} 步</span>
            <div class="flex gap-1">
              <el-button
                size="small"
                circle
                :disabled="index === 0"
                :aria-label="`第 ${index + 1} 步上移`"
                @click="moveMainStep(index, -1)"
              >
                <el-icon><i-ep-arrow-up /></el-icon>
              </el-button>
              <el-button
                size="small"
                circle
                :disabled="index === mainSteps.length - 1"
                :aria-label="`第 ${index + 1} 步下移`"
                @click="moveMainStep(index, 1)"
              >
                <el-icon><i-ep-arrow-down /></el-icon>
              </el-button>
              <el-button
                size="small"
                circle
                type="danger"
                plain
                :disabled="mainSteps.length <= 1"
                :aria-label="`刪除第 ${index + 1} 步`"
                @click="removeMainStep(index)"
              >
                <el-icon><i-ep-delete /></el-icon>
              </el-button>
            </div>
          </div>

          <el-radio-group v-model="step.action" size="small">
            <el-radio-button
              v-for="opt in CUTE_MAIN_STEP_ACTION_OPTIONS"
              :key="opt.value"
              :value="opt.value"
            >
              {{ opt.label }}
            </el-radio-button>
          </el-radio-group>

          <el-input
            v-model="step.text"
            type="textarea"
            :rows="2"
            maxlength="500"
            placeholder="這一步要顯示的文字"
          />
          <el-input v-model="step.imageUrl" placeholder="圖片網址（選填）" />
          <el-input
            v-if="step.action === 'select_location'"
            v-model="step.notePrompt"
            maxlength="200"
            placeholder="補充問題（選填），例如：有沒有更想去的地方？設定後訪客選地點時會多一個文字欄位可以填"
          />
        </div>
      </div>

      <el-button class="mt-3" @click="addMainStep">
        <el-icon class="mr-1"><i-ep-plus /></el-icon>
        新增步驟
      </el-button>
    </div>

    <div>
      <h4 class="font-bold mb-2">結束語（最後一步，這裡會出現送出按鈕）</h4>
      <el-input
        v-model="endingText"
        type="textarea"
        :rows="2"
        maxlength="500"
        placeholder="謝謝你！等你的好消息～"
      />
    </div>

    <div>
      <h4 class="font-bold mb-1">拒絕挽留（選填）</h4>
      <p class="text-xs text-gray-400 mb-2">
        訪客在第一步就想拒絕時，會照這裡設定的順序一步步挽留；沒有設定的話會直接送出拒絕。
      </p>
      <div class="space-y-3">
        <div
          v-for="(step, index) in declineSteps"
          :key="index"
          class="border border-pink-200 dark:border-pink-800 rounded-xl p-3 space-y-2 bg-pink-50/40 dark:bg-pink-950/10"
        >
          <div class="flex items-center justify-between gap-2">
            <span class="text-xs font-bold text-pink-400">挽留第 {{ index + 1 }} 次</span>
            <div class="flex gap-1">
              <el-button
                size="small"
                circle
                :disabled="index === 0"
                :aria-label="`挽留第 ${index + 1} 次上移`"
                @click="moveDeclineStep(index, -1)"
              >
                <el-icon><i-ep-arrow-up /></el-icon>
              </el-button>
              <el-button
                size="small"
                circle
                :disabled="index === declineSteps.length - 1"
                :aria-label="`挽留第 ${index + 1} 次下移`"
                @click="moveDeclineStep(index, 1)"
              >
                <el-icon><i-ep-arrow-down /></el-icon>
              </el-button>
              <el-button
                size="small"
                circle
                type="danger"
                plain
                :aria-label="`刪除挽留第 ${index + 1} 次`"
                @click="removeDeclineStep(index)"
              >
                <el-icon><i-ep-delete /></el-icon>
              </el-button>
            </div>
          </div>

          <el-input
            v-model="step.text"
            type="textarea"
            :rows="2"
            maxlength="500"
            placeholder="挽留的文字"
          />
          <el-input v-model="step.imageUrl" placeholder="圖片網址（選填）" />
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <el-input v-model="step.declineLabel" placeholder="拒絕側按鈕文字，例如：忍痛拒絕" />
            <el-input
              v-model="step.acceptLabel"
              placeholder="答應側按鈕文字，例如：好吧，那就再看看"
            />
          </div>
          <p v-if="index === declineSteps.length - 1" class="text-xs text-pink-400">
            這是最後一次挽留：訪客在這裡按拒絕會真的送出拒絕。
          </p>
        </div>
      </div>

      <el-button class="mt-3" @click="addDeclineStep">
        <el-icon class="mr-1"><i-ep-plus /></el-icon>
        新增挽留步驟
      </el-button>
    </div>
  </div>
</template>
