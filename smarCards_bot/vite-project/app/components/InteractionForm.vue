<script setup lang="ts">
import type {
  Interaction,
  InteractionFormPayload,
  InteractionType
} from '~/types/crm'

const props = withDefaults(
  defineProps<{
    initial?: Interaction | null
    pending?: boolean
    hideActions?: boolean
  }>(),
  {
    initial: null,
    pending: false,
    hideActions: false
  }
)

const emit = defineEmits<{
  submit: [payload: InteractionFormPayload]
  cancel: []
}>()

const { t } = useI18n()

const TYPES: InteractionType[] = ['note', 'call', 'message', 'meeting']
const TEXT_LIMIT = 4000

const pad = (value: number) => String(value).padStart(2, '0')

const toLocalInput = (date: Date) => {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}

const type = ref<InteractionType>('note')
const text = ref('')
const occurredInput = ref(toLocalInput(new Date()))

const errors = reactive({
  type: '',
  text: '',
  occurredAt: ''
})

const typeOptions = computed(() =>
  TYPES.map(value => ({
    label: t(`type.${value}`),
    value
  }))
)

const remaining = computed(() => Math.max(0, TEXT_LIMIT - text.value.length))

watch(
  () => props.initial,
  (value) => {
    errors.type = ''
    errors.text = ''
    errors.occurredAt = ''
    if (value) {
      type.value = value.type
      text.value = value.text
      occurredInput.value = toLocalInput(new Date(value.occurredAt))
    } else {
      type.value = 'note'
      text.value = ''
      occurredInput.value = toLocalInput(new Date())
    }
  },
  { immediate: true }
)

watch(type, () => {
  errors.type = ''
})
watch(text, () => {
  errors.text = ''
})
watch(occurredInput, () => {
  errors.occurredAt = ''
})

const onSubmit = () => {
  errors.type = ''
  errors.text = ''
  errors.occurredAt = ''

  if (!TYPES.includes(type.value)) {
    errors.type = t('interactions.errors.type')
  }

  const trimmedText = text.value.trim()
  if (trimmedText.length < 1 || trimmedText.length > TEXT_LIMIT) {
    errors.text = t('interactions.errors.text')
  }

  const parsed = occurredInput.value ? new Date(occurredInput.value) : null
  if (!parsed || Number.isNaN(parsed.getTime())) {
    errors.occurredAt = t('interactions.errors.occurredAt')
  } else if (parsed.getTime() > Date.now()) {
    errors.occurredAt = t('interactions.errors.occurredAt')
  }

  if (Object.values(errors).some(Boolean)) return

  emit('submit', {
    type: type.value,
    text: trimmedText,
    occurredAt: (parsed as Date).toISOString()
  })
}

defineExpose({ submit: onSubmit })
</script>

<template>
  <form
    class="flex flex-col gap-3"
    @submit.prevent="onSubmit"
  >
    <UFormField
      :label="t('interactions.type')"
      :error="errors.type || undefined"
    >
      <USelect
        v-model="type"
        :items="typeOptions"
        class="w-full"
      />
    </UFormField>

    <UFormField
      :label="t('interactions.text')"
      :error="errors.text || undefined"
      :hint="t('interactions.textLimit', { count: remaining })"
    >
      <UTextarea
        v-model="text"
        class="w-full"
        :placeholder="t('interactions.textPlaceholder')"
        :maxlength="TEXT_LIMIT"
        :rows="4"
      />
    </UFormField>

    <UFormField
      :label="t('interactions.occurredAt')"
      :error="errors.occurredAt || undefined"
    >
      <UInput
        v-model="occurredInput"
        type="datetime-local"
        class="w-full"
      />
    </UFormField>

    <div
      v-if="!hideActions"
      class="flex items-center gap-2"
    >
      <UButton
        type="submit"
        :label="t('interactions.save')"
        :loading="pending"
        :disabled="pending"
      />
      <UButton
        type="button"
        :label="t('interactions.cancel')"
        color="neutral"
        variant="ghost"
        :disabled="pending"
        @click="emit('cancel')"
      />
    </div>
  </form>
</template>
