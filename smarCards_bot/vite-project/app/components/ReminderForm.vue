<script setup lang="ts">
import type {
  Reminder,
  ReminderFormPayload,
  ReminderKind
} from '~/types/crm'
import {
  REMINDER_KINDS,
  REMINDER_PRESETS,
  fromLocalInputValue,
  presetDueAt,
  toLocalInputValue
} from '~/utils/reminder'

const props = withDefaults(
  defineProps<{
    initial?: Reminder | null
    pending?: boolean
    hideSubmit?: boolean
  }>(),
  {
    initial: null,
    pending: false,
    hideSubmit: false
  }
)

const emit = defineEmits<{
  submit: [payload: ReminderFormPayload]
}>()

const { t } = useI18n()

const KIND_ICONS: Record<ReminderKind, string> = {
  call: 'i-lucide-phone',
  message: 'i-lucide-message-circle',
  meeting: 'i-lucide-users',
  other: 'i-lucide-bell'
}

const isEdit = computed(() => Boolean(props.initial))

const kind = ref<ReminderKind>('call')
const title = ref('')
const dueInput = ref(toLocalInputValue(presetDueAt(3)))
const selectedPreset = ref<number | null>(3)
const dueDirty = ref(false)

const errors = reactive({
  kind: '',
  title: '',
  dueAt: ''
})

const resetErrors = () => {
  errors.kind = ''
  errors.title = ''
  errors.dueAt = ''
}

watch(
  () => props.initial,
  (value) => {
    resetErrors()
    if (value) {
      kind.value = value.kind
      title.value = value.title
      dueInput.value = toLocalInputValue(value.dueAt)
      selectedPreset.value = null
      dueDirty.value = false
    } else {
      kind.value = 'call'
      title.value = ''
      dueInput.value = toLocalInputValue(presetDueAt(3))
      selectedPreset.value = 3
      dueDirty.value = false
    }
  },
  { immediate: true }
)

watch(kind, () => {
  errors.kind = ''
})
watch(title, () => {
  errors.title = ''
})
watch(dueInput, () => {
  errors.dueAt = ''
})

const selectKind = (value: ReminderKind) => {
  kind.value = value
}

const selectPreset = (days: number) => {
  selectedPreset.value = days
  dueInput.value = toLocalInputValue(presetDueAt(days))
  dueDirty.value = true
}

const onDueInput = () => {
  selectedPreset.value = null
  dueDirty.value = true
}

const onSubmit = () => {
  resetErrors()

  if (!REMINDER_KINDS.includes(kind.value)) {
    errors.kind = t('reminder.errors.kind')
  }

  const trimmedTitle = title.value.trim()
  if (isEdit.value && trimmedTitle.length < 1) {
    errors.title = t('reminder.errors.title')
  } else if (trimmedTitle.length > 200) {
    errors.title = t('reminder.errors.title')
  }

  let dueIso: string | null | undefined
  if (!isEdit.value || dueDirty.value) {
    dueIso = fromLocalInputValue(dueInput.value)
    const dueMs = dueIso ? new Date(dueIso).getTime() : NaN
    if (
      !dueIso
      || Number.isNaN(dueMs)
      || dueMs <= Date.now()
    ) {
      errors.dueAt = t('reminder.errors.dueAt')
    }
  }

  if (errors.kind || errors.title || errors.dueAt) return

  const payload: ReminderFormPayload = {
    kind: kind.value,
    title: trimmedTitle
  }
  if (dueIso) payload.dueAt = dueIso
  emit('submit', payload)
}

defineExpose({ submit: onSubmit })
</script>

<template>
  <form
    class="flex flex-col gap-4"
    @submit.prevent="onSubmit"
  >
    <UFormField :label="t('reminder.presets')">
      <div class="flex flex-wrap gap-2">
        <UButton
          v-for="preset in REMINDER_PRESETS"
          :key="preset.days"
          type="button"
          size="sm"
          class="min-h-11 rounded-full"
          :color="selectedPreset === preset.days ? 'primary' : 'neutral'"
          :variant="selectedPreset === preset.days ? 'solid' : 'soft'"
          :label="t(preset.labelKey)"
          @click="selectPreset(preset.days)"
        />
      </div>
    </UFormField>

    <UFormField
      :label="t('reminder.customTime')"
      :error="errors.dueAt || undefined"
    >
      <UInput
        v-model="dueInput"
        type="datetime-local"
        class="w-full"
        @update:model-value="onDueInput"
      />
    </UFormField>

    <UFormField
      :label="t('reminder.kind')"
      :error="errors.kind || undefined"
    >
      <div class="flex flex-wrap gap-2">
        <UButton
          v-for="item in REMINDER_KINDS"
          :key="item"
          type="button"
          size="sm"
          class="min-h-11 rounded-full"
          :icon="KIND_ICONS[item]"
          :color="kind === item ? 'primary' : 'neutral'"
          :variant="kind === item ? 'solid' : 'soft'"
          :label="t(`reminder.kind.${item}`)"
          @click="selectKind(item)"
        />
      </div>
    </UFormField>

    <UFormField
      :label="t('reminder.title')"
      :error="errors.title || undefined"
    >
      <UInput
        v-model="title"
        class="w-full"
        :maxlength="200"
        :placeholder="t('reminder.titlePlaceholder')"
      />
    </UFormField>

    <UButton
      v-if="!hideSubmit"
      type="submit"
      :label="t('reminder.save')"
      :loading="pending"
      :disabled="pending"
      class="self-start"
    />
  </form>
</template>
