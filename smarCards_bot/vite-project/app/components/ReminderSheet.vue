<script setup lang="ts">
import type {
  Reminder,
  ReminderKind,
  ReminderSheetPayload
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
    open: boolean
    initial?: Reminder | null
    clientId?: string | null
    clientName?: string | null
    clients?: Array<{ id: string, name: string }> | null
    pending?: boolean
    serverError?: string
  }>(),
  {
    initial: null,
    clientId: null,
    clientName: null,
    clients: null,
    pending: false,
    serverError: ''
  }
)

const emit = defineEmits<{
  close: []
  submit: [payload: ReminderSheetPayload]
}>()

const { t } = useI18n()

const uid = Math.random().toString(36).slice(2, 10)
const titleId = `reminder-title-${uid}`
const titleInputId = `reminder-title-input-${uid}`
const dueInputId = `reminder-due-${uid}`
const clientSelectId = `reminder-client-${uid}`

const isEdit = computed(() => Boolean(props.initial))
const needsClientSelect = computed(
  () => !props.clientId && Array.isArray(props.clients)
)

const kind = ref<ReminderKind>('call')
const title = ref('')
const dueInput = ref(toLocalInputValue(presetDueAt(3)))
const selectedPreset = ref<number | null>(3)
const selectedClientId = ref('')
const dueDirty = ref(false)

const dueRef = ref<{ inputRef?: HTMLInputElement | null } | null>(null)
const titleRef = ref<{ inputRef?: HTMLInputElement | null } | null>(null)

const errors = reactive({
  client: '',
  kind: '',
  title: '',
  dueAt: ''
})

const clientItems = computed(() =>
  (props.clients || []).map(client => ({
    label: client.name,
    value: client.id
  }))
)

const resetErrors = () => {
  errors.client = ''
  errors.kind = ''
  errors.title = ''
  errors.dueAt = ''
}

const init = () => {
  resetErrors()
  if (props.initial) {
    kind.value = props.initial.kind
    title.value = props.initial.title
    dueInput.value = toLocalInputValue(props.initial.dueAt)
    selectedPreset.value = null
    dueDirty.value = false
  } else {
    kind.value = 'call'
    title.value = ''
    dueInput.value = toLocalInputValue(presetDueAt(3))
    selectedPreset.value = 3
    dueDirty.value = true
  }
  selectedClientId.value = ''
}

watch(
  () => props.open,
  (isOpen) => {
    if (isOpen) init()
  }
)

watch(
  () => props.initial,
  (value) => {
    if (props.open && value) init()
  }
)

const selectPreset = (days: number) => {
  selectedPreset.value = days
  dueInput.value = toLocalInputValue(presetDueAt(days))
  dueDirty.value = true
  errors.dueAt = ''
}

const onDueInput = () => {
  selectedPreset.value = null
  dueDirty.value = true
  errors.dueAt = ''
}

const setKind = (value: ReminderKind) => {
  kind.value = value
  errors.kind = ''
}

watch(title, () => {
  errors.title = ''
})

const submit = () => {
  if (props.pending) return
  resetErrors()

  const clientId = props.clientId || selectedClientId.value
  if (!clientId) {
    errors.client = t('reminder.errors.client')
  }

  if (!REMINDER_KINDS.includes(kind.value)) {
    errors.kind = t('reminder.errors.kind')
  }

  const trimmedTitle = title.value.trim()
  if (isEdit.value && trimmedTitle.length < 1) {
    errors.title = t('reminder.errors.title')
  } else if (trimmedTitle.length > 200) {
    errors.title = t('reminder.errors.title')
  }

  let dueIso: string | undefined
  if (!isEdit.value || dueDirty.value) {
    const parsed = fromLocalInputValue(dueInput.value)
    const dueMs = parsed ? new Date(parsed).getTime() : NaN
    if (!parsed || Number.isNaN(dueMs) || dueMs <= Date.now()) {
      errors.dueAt = t('reminder.errors.dueAt')
    } else {
      dueIso = parsed
    }
  }

  if (errors.client || errors.kind || errors.title || errors.dueAt) {
    void nextTick(() => {
      if (errors.client) {
        document.getElementById(clientSelectId)?.focus()
      } else if (errors.dueAt) {
        (dueRef.value?.inputRef ?? document.getElementById(dueInputId))?.focus()
      } else if (errors.title) {
        (titleRef.value?.inputRef ?? document.getElementById(titleInputId))?.focus()
      }
    })
    return
  }

  emit('submit', {
    clientId,
    kind: kind.value,
    title: trimmedTitle,
    ...(dueIso ? { dueAt: dueIso } : {})
  })
}

const requestClose = () => {
  if (props.pending) return
  emit('close')
}

defineExpose({ submit, requestClose })
</script>

<template>
  <CrmSheet
    :open="props.open"
    :busy="props.pending"
    :labelled-by="titleId"
    @close="requestClose"
  >
    <div class="crm-sheet-handle" />

    <div class="crm-row-between">
      <div>
        <h2
          :id="titleId"
          class="crm-sheet-title"
        >
          {{ isEdit ? t("reminder.editTitle") : t("reminder.newTitle") }}
        </h2>
        <div
          v-if="props.clientName"
          class="crm-sheet-sub"
        >
          {{ props.clientName }}
        </div>
      </div>
      <UButton
        icon="i-lucide-x"
        color="neutral"
        variant="ghost"
        size="lg"
        square
        class="rounded-xl"
        :aria-label="t('common.close')"
        :disabled="props.pending"
        @click="requestClose"
      />
    </div>

    <UAlert
      v-if="props.serverError"
      color="error"
      variant="subtle"
      icon="i-lucide-circle-alert"
      :description="props.serverError"
      :ui="{ description: 'text-[11px] font-semibold' }"
    />

    <UFormField
      v-if="needsClientSelect"
      :label="t('reminder.clientLabel')"
      :error="errors.client || undefined"
      :ui="{ label: 'text-[11px] font-semibold text-muted' }"
    >
      <USelect
        :id="clientSelectId"
        v-model="selectedClientId"
        :items="clientItems"
        :placeholder="t('reminder.clientPlaceholder')"
        class="w-full"
        :ui="{ base: 'min-h-11 rounded-xl bg-elevated' }"
      />
    </UFormField>

    <UFormField
      :label="t('reminder.presets')"
      :ui="{ label: 'text-[11px] font-semibold text-muted' }"
    >
      <div
        class="crm-chips"
        role="group"
        :aria-label="t('reminder.presets')"
      >
        <UButton
          v-for="preset in REMINDER_PRESETS"
          :key="preset.days"
          type="button"
          :label="t(preset.labelKey)"
          :color="selectedPreset === preset.days ? 'primary' : 'neutral'"
          variant="soft"
          size="xs"
          class="min-h-11 rounded-full px-3 text-[11px] font-semibold"
          :aria-pressed="selectedPreset === preset.days"
          @click="selectPreset(preset.days)"
        />
      </div>
    </UFormField>

    <UFormField
      :label="t('reminder.customTime')"
      :error="errors.dueAt || undefined"
      :ui="{ label: 'text-[11px] font-semibold text-muted' }"
    >
      <UInput
        :id="dueInputId"
        ref="dueRef"
        v-model="dueInput"
        type="datetime-local"
        class="w-full"
        :aria-invalid="Boolean(errors.dueAt)"
        :ui="{ base: 'min-h-11 rounded-xl bg-elevated text-xs' }"
        @input="onDueInput"
      />
    </UFormField>

    <UFormField
      :label="t('reminder.kind')"
      :error="errors.kind || undefined"
      :ui="{ label: 'text-[11px] font-semibold text-muted' }"
    >
      <div
        class="crm-type-grid"
        role="group"
        :aria-label="t('reminder.kind')"
      >
        <UButton
          v-for="item in REMINDER_KINDS"
          :key="item"
          type="button"
          :label="t(`reminder.kind.${item}`)"
          :color="kind === item ? 'primary' : 'neutral'"
          variant="soft"
          block
          class="min-h-[44px] rounded-xl px-1 text-[10px] font-semibold"
          :aria-pressed="kind === item"
          @click="setKind(item)"
        />
      </div>
    </UFormField>

    <UFormField
      :label="t('reminder.title')"
      :error="errors.title || undefined"
      :ui="{ label: 'text-[11px] font-semibold text-muted' }"
    >
      <UInput
        :id="titleInputId"
        ref="titleRef"
        v-model="title"
        maxlength="200"
        class="w-full"
        :placeholder="t('reminder.titlePlaceholder')"
        :aria-invalid="Boolean(errors.title)"
        :ui="{ base: 'min-h-11 rounded-xl bg-elevated text-sm' }"
      />
    </UFormField>

    <p class="crm-sheet-preview">
      {{ t("reminder.quietNotice") }}
    </p>
  </CrmSheet>
</template>
