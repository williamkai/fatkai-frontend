<script setup lang="ts">
import { GUEST_STATUS_LABEL } from '../constants'
import type { DateInviteGuestStatus } from '../types'

const props = defineProps<{
  status: DateInviteGuestStatus
}>()

const TAG_TYPE: Record<DateInviteGuestStatus, 'info' | 'primary' | 'success' | 'danger'> = {
  pending: 'info',
  responded: 'primary',
  confirmed: 'success',
  withdrawn: 'danger',
}

const label = computed(() => GUEST_STATUS_LABEL[props.status])
const tagType = computed(() => TAG_TYPE[props.status])
</script>

<template>
  <el-tag :type="tagType" size="small">{{ label }}</el-tag>
</template>
