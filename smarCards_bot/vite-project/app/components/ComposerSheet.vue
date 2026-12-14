<script setup lang="ts">
import type {
  Interaction,
  InteractionFormPayload,
  InteractionType
} from '~/types/crm'
import { toLocalInput } from '~/utils/datetime'

const props = withDefaults(
  defineProps<{
    open: boolean
    mode?: 'new' | 'edit'
    clientId: string
    clientName?: string
    initial?: Interaction | null
    pending?: boolean
    serverError?: string
  }>(),
  {
    mode: 'new',
    clientName: '',
    initial: null,
    pending: false,
    serverError: ''
  }
)

const emit = defineEmits<{
  'close': []
  'submit': [payload: InteractionFormPayload]
  'can-save': [canSave: boolean]
}>()

const { t } = useI18n()
const { hapticSelection, showConfirm } = useTelegram()
const { show: toast } = useCrmToast()
const { get: getDraft, save: saveDraft, clear: clearDraft } = useDrafts()

const TYPES: InteractionType[] = ['note', 'call', 'message', 'meeting']
const TEXT_LIMIT = 4000

const TYPE_ICONS: Record<InteractionType, string> = {
  note: 'i-lucide-notebook-pen',
  call: 'i-lucide-phone',
  message: 'i-lucide-message-square',
  meeting: 'i-lucide-calendar'
}

const uid = Math.random().toString(36).slice(2, 10)
const titleId = `composer-title-${uid}`
const typeLabelId = `composer-type-label-${uid}`
const textareaId = `composer-text-${uid}`
const metaId = `composer-meta-${uid}`
const errorId = `composer-error-${uid}`

const type = ref<InteractionType>('note')
const text = ref('')
const occurredMode = ref<'now' | 'custom'>('now')
const occurredValue = ref(toLocalInput(new Date()))
const maxLocal = ref(toLocalInput(new Date()))
const restored = ref(false)
const localError = ref('')
const snapshot = ref('')

const textareaRef = ref<{ textareaRef?: HTMLTextAreaElement | null } | null>(
  null
)
const occurredRef = ref<{ inputRef?: HTMLInputElement | null } | null>(null)

const displayError = computed(() => localError.value || props.serverError)

const currentSnapshot = () =>
  JSON.stringify({
    type: type.value,
    text: text.value,
    occurredMode: occurredMode.value,
    occurredValue: occurredValue.value
  })

const init = () => {
  localError.value = ''
  if (props.mode === 'edit' && props.initial) {
    type.value = props.initial.type
    text.value = props.initial.text
    occurredMode.value = 'custom'
    occurredValue.value = toLocalInput(new Date(props.initial.occurredAt))
    restored.value = false
  } else {
    const draft = getDraft(props.clientId)
    type.value = draft?.type ?? 'note'
    text.value = draft?.text ?? ''
    occurredMode.value = 'now'
    occurredValue.value = toLocalInput(new Date())
    restored.value = Boolean(draft && draft.text)
  }
  maxLocal.value = toLocalInput(new Date())
  snapshot.value = currentSnapshot()
}

const focusTextarea = async () => {
  await nextTick()
  const el
    = textareaRef.value?.textareaRef
      ?? document.getElementById(textareaId)
      ?? undefined
  el?.focus()
}

watch(
  () => props.open,
  async (isOpen) => {
    if (isOpen) {
      init()
      await focusTextarea()
    }
  }
)

watch(
  () => props.initial,
  (value) => {
    if (props.open && props.mode === 'edit' && value) init()
  }
)

watch([type, text], () => {
  if (!props.open || props.mode !== 'new') return
  if (text.value.trim()) {
    saveDraft(props.clientId, { type: type.value, text: text.value })
  } else {
    clearDraft(props.clientId)
  }
})

watch(text, () => {
  if (localError.value) localError.value = ''
})

watch(
  [text, () => props.open, () => props.pending],
  () => {
    emit(
      'can-save',
      props.open && text.value.trim().length > 0 && !props.pending
    )
  },
  { immediate: true }
)

const setType = (next: InteractionType) => {
  if (type.value === next) return
  hapticSelection()
  type.value = next
  localError.value = ''
}

const setOccurredMode = async (mode: 'now' | 'custom') => {
  if (occurredMode.value === mode) return
  hapticSelection()
  occurredMode.value = mode
  localError.value = ''
  if (mode === 'custom' && !occurredValue.value) {
    occurredValue.value = toLocalInput(new Date())
  }
  await nextTick()
  if (mode === 'custom') occurredRef.value?.inputRef?.focus()
  else textareaRef.value?.textareaRef?.focus()
}

const requestClose = async () => {
  if (props.pending) return
  if (props.mode === 'new') {
    if (text.value.trim()) {
      saveDraft(props.clientId, { type: type.value, text: text.value })
      toast(t('composer.draftSaved'))
    } else {
      clearDraft(props.clientId)
    }
    emit('close')
    return
  }
  if (currentSnapshot() !== snapshot.value) {
    const confirmed = await showConfirm(t('composer.editDiscardConfirm'))
    if (!confirmed) return
  }
  emit('close')
}

const submit = () => {
  if (props.pending) return
  const trimmed = text.value.trim()
  if (!trimmed) {
    localError.value = t('composer.errorEmpty')
    void nextTick(() => textareaRef.value?.textareaRef?.focus())
    return
  }
  let occurredAt = new Date()
  if (occurredMode.value === 'custom') {
    const parsed = occurredValue.value ? new Date(occurredValue.value) : null
    if (!parsed || Number.isNaN(parsed.getTime())) {
      localError.value = t('composer.errorDate')
      void nextTick(() => occurredRef.value?.inputRef?.focus())
      return
    }
    if (parsed.getTime() > Date.now()) {
      localError.value = t('composer.errorFuture')
      void nextTick(() => occurredRef.value?.inputRef?.focus())
      return
    }
    occurredAt = parsed
  }
  localError.value = ''
  emit('submit', {
    type: type.value,
    text: trimmed,
    occurredAt: occurredAt.toISOString()
  })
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

    <div>
      <h2
        :id="titleId"
        class="crm-sheet-title"
      >
        {{
          props.mode === "edit"
            ? t("composer.editTitle")
            : t("composer.newTitle")
        }}
      </h2>
      <div class="crm-sheet-sub">
        {{ props.clientName }}
      </div>
    </div>

    <UAlert
      v-if="restored"
      color="primary"
      variant="subtle"
      icon="i-lucide-check"
      :description="t('composer.draftRestored')"
      :ui="{ description: 'text-[10.5px] font-semibold' }"
    />

    <div>
      <span
        :id="typeLabelId"
        class="crm-field-label"
      >{{
        t("composer.typeLabel")
      }}</span>
      <div
        class="crm-type-grid"
        role="group"
        :aria-labelledby="typeLabelId"
      >
        <UButton
          v-for="item in TYPES"
          :key="item"
          type="button"
          :icon="TYPE_ICONS[item]"
          :label="t(`type.${item}`)"
          :color="type === item ? 'primary' : 'neutral'"
          variant="soft"
          block
          class="min-h-[50px] flex-col gap-1 rounded-xl px-1 py-1 text-[10px] font-semibold"
          :aria-pressed="type === item"
          @click="setType(item)"
        />
      </div>
    </div>

    <div>
      <label
        class="crm-field-label"
        :for="textareaId"
      >{{
        t("composer.textLabel")
      }}</label>
      <UTextarea
        :id="textareaId"
        ref="textareaRef"
        v-model="text"
        :maxlength="TEXT_LIMIT"
        :rows="4"
        class="w-full"
        :placeholder="t('composer.textPlaceholder')"
        :aria-describedby="`${metaId} ${errorId}`"
        :ui="{ base: 'min-h-24 rounded-xl bg-elevated text-sm' }"
      />
      <div
        :id="metaId"
        class="crm-composer-meta"
      >
        <span>
          {{ text.trim() ? t("composer.draftStatus") : t("composer.hint") }}
        </span>
        <span>{{ text.length }} / {{ TEXT_LIMIT }}</span>
      </div>
    </div>

    <div>
      <span class="crm-field-label">{{ t("composer.timeLabel") }}</span>
      <div
        class="flex gap-0.5 rounded-[10px] bg-elevated p-[3px]"
        role="group"
        :aria-label="t('composer.timeLabel')"
      >
        <UButton
          type="button"
          color="neutral"
          :variant="occurredMode === 'now' ? 'soft' : 'ghost'"
          block
          class="min-h-10 flex-1 rounded-lg text-[11px] font-semibold"
          :ui="{
            base:
              occurredMode === 'now'
                ? 'bg-default text-highlighted shadow-sm'
                : ''
          }"
          :label="t('composer.timeNow')"
          :aria-pressed="occurredMode === 'now'"
          @click="setOccurredMode('now')"
        />
        <UButton
          type="button"
          color="neutral"
          :variant="occurredMode === 'custom' ? 'soft' : 'ghost'"
          block
          class="min-h-10 flex-1 rounded-lg text-[11px] font-semibold"
          :ui="{
            base:
              occurredMode === 'custom'
                ? 'bg-default text-highlighted shadow-sm'
                : ''
          }"
          :label="t('composer.timeCustom')"
          :aria-pressed="occurredMode === 'custom'"
          @click="setOccurredMode('custom')"
        />
      </div>
      <UInput
        v-if="occurredMode === 'custom'"
        ref="occurredRef"
        v-model="occurredValue"
        type="datetime-local"
        class="mt-2 w-full"
        :max="maxLocal"
        :aria-label="t('composer.datetimeLabel')"
        :aria-describedby="errorId"
        :ui="{ base: 'min-h-11 rounded-xl bg-elevated text-xs' }"
      />
    </div>

    <div
      :id="errorId"
      role="alert"
    >
      <UAlert
        v-if="displayError"
        color="error"
        variant="subtle"
        icon="i-lucide-circle-alert"
        :description="displayError"
        :ui="{ description: 'text-[11px] font-semibold' }"
      />
    </div>
  </CrmSheet>
</template>
