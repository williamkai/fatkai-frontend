import type {
  DateInviteCuteMainStepAction,
  DateInviteCuteStep,
  DateInviteCuteStepAction,
  DateInviteCuteStyleExtra,
  DateInviteStyleExtra,
} from '../types'

const CUTE_STEP_ACTIONS: readonly DateInviteCuteStepAction[] = [
  'message',
  'select_location',
  'select_time',
  'end',
]

/** 後端不驗證 style_extra 內容；host 手動編輯或未來換編輯器都可能打錯，這裡逐步驗證，壞掉就整包當作 null 讓呼叫端退回 normal 表單 */
export function parseCuteStyleExtra(
  extra: DateInviteStyleExtra | null,
): DateInviteCuteStyleExtra | null {
  if (!extra || !Array.isArray(extra.steps) || extra.steps.length === 0) return null

  const steps: DateInviteCuteStep[] = []
  const seenStepNumbers = new Set<number>()
  for (const raw of extra.steps) {
    if (!isValidStep(raw) || seenStepNumbers.has(raw.step)) return null
    seenStepNumbers.add(raw.step)
    steps.push(raw)
  }
  if (!seenStepNumbers.has(0)) return null

  return { steps }
}

function isValidStep(value: unknown): value is DateInviteCuteStep {
  if (typeof value !== 'object' || value === null) return false
  const step = value as Record<string, unknown>
  if (typeof step.step !== 'number' || !Number.isInteger(step.step)) return false
  if (!CUTE_STEP_ACTIONS.includes(step.action as DateInviteCuteStepAction)) return false
  if (step.text !== undefined && typeof step.text !== 'string') return false
  if (step.image_url !== undefined && typeof step.image_url !== 'string') return false
  if (step.decline_label !== undefined && typeof step.decline_label !== 'string') return false
  if (step.accept_label !== undefined && typeof step.accept_label !== 'string') return false
  if (step.is_final_decline !== undefined && typeof step.is_final_decline !== 'boolean')
    return false
  if (step.note_prompt !== undefined && typeof step.note_prompt !== 'string') return false
  return true
}

/** 依 step 座標找單一步驟；找不到回傳 null（例如負數挽留分支已經走到底） */
export function findCuteStep(
  steps: DateInviteCuteStep[],
  targetStep: number,
): DateInviteCuteStep | null {
  return steps.find((s) => s.step === targetStep) ?? null
}

export function hasCuteStep(steps: DateInviteCuteStep[], targetStep: number): boolean {
  return steps.some((s) => s.step === targetStep)
}

/** 主流程步驟（step >= 0）依序排列，用於進度顯示；挽留分支（step < 0）不計入進度 */
export function mainCuteSteps(steps: DateInviteCuteStep[]): DateInviteCuteStep[] {
  return steps.filter((s) => s.step >= 0).sort((a, b) => a.step - b.step)
}

// ── 步驟編輯器：可編輯狀態與 DateInviteCuteStyleExtra 互轉 ──────────────────
// 編輯器只在意「功能性步驟」（action 可選）＋固定的結束語（最後一步，action='end'）；
// step 座標（含挽留分支的負數）都由這裡依陣列順序自動算出，host 不用手動填數字。

export interface EditableCuteMainStep {
  action: DateInviteCuteMainStepAction
  text: string
  imageUrl: string
  /** 僅 action='select_location' 時有效，其他 action 存了也不會輸出進 style_extra */
  notePrompt: string
}

export interface EditableCuteDeclineStep {
  text: string
  imageUrl: string
  declineLabel: string
  acceptLabel: string
}

/** 把既有的 DateInviteCuteStyleExtra 拆成編輯器好操作的三塊；只給 DEFAULT_CUTE_STYLE_EXTRA 這種「最後一步是 end」的資料使用 */
export function splitCuteStyleExtra(extra: DateInviteCuteStyleExtra): {
  mainSteps: EditableCuteMainStep[]
  endingText: string
  declineSteps: EditableCuteDeclineStep[]
} {
  const main = mainCuteSteps(extra.steps)
  const ending = main[main.length - 1]
  const functionalMain = ending?.action === 'end' ? main.slice(0, -1) : main
  const declineSteps = extra.steps.filter((s) => s.step < 0).sort((a, b) => b.step - a.step)

  return {
    mainSteps: functionalMain
      .filter(
        (s): s is DateInviteCuteStep & { action: DateInviteCuteMainStepAction } =>
          s.action !== 'end',
      )
      .map((s) => ({
        action: s.action,
        text: s.text ?? '',
        imageUrl: s.image_url ?? '',
        notePrompt: s.note_prompt ?? '',
      })),
    endingText: ending?.action === 'end' ? (ending.text ?? '') : '',
    declineSteps: declineSteps.map((s) => ({
      text: s.text ?? '',
      imageUrl: s.image_url ?? '',
      declineLabel: s.decline_label ?? '',
      acceptLabel: s.accept_label ?? '',
    })),
  }
}

/** 把編輯器狀態組回 DateInviteCuteStyleExtra；is_final_decline 一律不設，交給導覽邏輯的安全網（沒有更負的 step 就視為最終） */
export function buildCuteStyleExtra(
  mainSteps: EditableCuteMainStep[],
  endingText: string,
  declineSteps: EditableCuteDeclineStep[],
): DateInviteCuteStyleExtra {
  const steps: DateInviteCuteStep[] = mainSteps.map((s, i) => ({
    step: i,
    action: s.action,
    text: s.text.trim() || undefined,
    image_url: s.imageUrl.trim() || undefined,
    note_prompt: s.action === 'select_location' ? s.notePrompt.trim() || undefined : undefined,
  }))
  steps.push({ step: mainSteps.length, action: 'end', text: endingText.trim() || undefined })
  declineSteps.forEach((s, i) => {
    steps.push({
      step: -(i + 1),
      action: 'message',
      text: s.text.trim() || undefined,
      image_url: s.imageUrl.trim() || undefined,
      decline_label: s.declineLabel.trim() || undefined,
      accept_label: s.acceptLabel.trim() || undefined,
    })
  })
  return { steps }
}

/** 存檔前檢查：確保訪客一定能完成流程（有地點/時段可選，結束語不是空的） */
export function validateCuteStepsEditor(
  mainSteps: EditableCuteMainStep[],
  endingText: string,
): string[] {
  const errors: string[] = []
  if (mainSteps.length === 0) errors.push('至少要有一個步驟')
  mainSteps.forEach((s, i) => {
    if (!s.text.trim()) errors.push(`第 ${i + 1} 步驟請輸入文字`)
  })
  if (!mainSteps.some((s) => s.action === 'select_location')) {
    errors.push('流程裡要有一個「選地點」步驟，訪客才能選地點')
  }
  if (!mainSteps.some((s) => s.action === 'select_time')) {
    errors.push('流程裡要有一個「選時段」步驟，訪客才能選時段')
  }
  if (!endingText.trim()) errors.push('請輸入結束語')
  return errors
}

/** host 端尚未提供編輯 UI，cute 風格先固定套用這份預設對話流程（含拒絕挽留分支示範） */
export const DEFAULT_CUTE_STYLE_EXTRA: DateInviteCuteStyleExtra = {
  steps: [
    {
      step: 0,
      action: 'message',
      text: '妳好~ 很開心認識你 啊哈哈\n這句話好像說過了，但真的很開心認識你',
    },
    {
      step: -1,
      action: 'message',
      text: '嗚嗚嗚 不要拉 不要拒絕人家啦QAQ',
      decline_label: '忍痛拒絕',
      accept_label: '好吧，那就再看看',
    },
    {
      step: -2,
      action: 'message',
      text: '真的不行嗎...最後問一次就好',
      decline_label: '我真的要拒絕',
      accept_label: '好啦我再想想',
      is_final_decline: true,
    },
    { step: 1, action: 'message', text: '接下來想約你出去走走，可以嗎？' },
    { step: 2, action: 'select_location', text: '想不想選一個你喜歡的地方？' },
    { step: 3, action: 'select_time', text: '那你什麼時候有空呢？' },
    { step: 4, action: 'end', text: '謝謝你！等你的好消息～' },
  ],
}
