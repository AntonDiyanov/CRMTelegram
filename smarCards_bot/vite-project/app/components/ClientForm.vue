<script setup lang="ts">
import type { ClientFormPayload, Stage } from '~/types/crm'

const props = withDefaults(
  defineProps<{
    initial?: ClientFormPayload | null
    pending?: boolean
    submitLabel?: string
    hideSubmit?: boolean
  }>(),
  {
    initial: null,
    pending: false,
    submitLabel: '',
    hideSubmit: false
  }
)

const emit = defineEmits<{
  submit: [payload: ClientFormPayload]
}>()

const { t } = useI18n()

const STAGES: Stage[] = [
  'lead',
  'contact',
  'meeting',
  'proposal',
  'won',
  'lost'
]

const name = ref('')
const tgUsername = ref('')
const phone = ref('')
const source = ref('')
const stage = ref<Stage>('lead')
const tags = ref<string[]>([])
const tagInput = ref('')

const errors = reactive({
  name: '',
  tgUsername: '',
  phone: '',
  source: '',
  stage: '',
  tags: ''
})

const resetErrors = () => {
  errors.name = ''
  errors.tgUsername = ''
  errors.phone = ''
  errors.source = ''
  errors.stage = ''
  errors.tags = ''
}

watch(
  () => props.initial,
  (value) => {
    if (value) {
      name.value = value.name
      tgUsername.value = value.tgUsername ?? ''
      phone.value = value.phone ?? ''
      source.value = value.source ?? ''
      stage.value = value.stage
      tags.value = [...value.tags]
    } else {
      name.value = ''
      tgUsername.value = ''
      phone.value = ''
      source.value = ''
      stage.value = 'lead'
      tags.value = []
    }
    tagInput.value = ''
    resetErrors()
  },
  { immediate: true }
)

watch(name, () => {
  errors.name = ''
})
watch(tgUsername, () => {
  errors.tgUsername = ''
})
watch(phone, () => {
  errors.phone = ''
})
watch(source, () => {
  errors.source = ''
})
watch(stage, () => {
  errors.stage = ''
})
watch(
  tags,
  () => {
    errors.tags = ''
  },
  { deep: true }
)

const stageOptions = computed(() =>
  STAGES.map(value => ({ label: t(`stage.${value}`), value }))
)

const buttonLabel = computed(() => props.submitLabel || t('common.save'))

const addTag = () => {
  const value = tagInput.value.trim()
  if (!value) return
  errors.tags = ''
  if (value.length > 50) {
    errors.tags = t('form.errors.tags')
    return
  }
  if (tags.value.includes(value)) {
    tagInput.value = ''
    return
  }
  if (tags.value.length >= 20) {
    errors.tags = t('form.errors.tags')
    return
  }
  tags.value.push(value)
  tagInput.value = ''
}

const removeTag = (tag: string) => {
  tags.value = tags.value.filter(item => item !== tag)
}

const validate = () => {
  resetErrors()
  const trimmedName = name.value.trim()
  if (trimmedName.length < 1 || trimmedName.length > 200) {
    errors.name = t('form.errors.name')
  }
  const username = tgUsername.value.trim().startsWith('@')
    ? tgUsername.value.trim().slice(1)
    : tgUsername.value.trim()
  if (username.length > 64) errors.tgUsername = t('form.errors.tgUsername')
  if (phone.value.trim().length > 64) errors.phone = t('form.errors.phone')
  if (source.value.trim().length > 200) errors.source = t('form.errors.source')
  if (!STAGES.includes(stage.value)) {
    errors.stage = t('form.errors.stage')
  }
  if (
    tags.value.length > 20
    || tags.value.some(tag => tag.length < 1 || tag.length > 50)
  ) {
    errors.tags = t('form.errors.tags')
  }
  return !Object.values(errors).some(Boolean)
}

const onSubmit = () => {
  if (!validate()) return
  emit('submit', {
    name: name.value.trim(),
    tgUsername: tgUsername.value.trim() ? tgUsername.value.trim() : null,
    phone: phone.value.trim() ? phone.value.trim() : null,
    source: source.value.trim() ? source.value.trim() : null,
    stage: stage.value,
    tags: [...tags.value]
  })
}

defineExpose({ submit: onSubmit })
</script>

<template>
  <form
    class="flex flex-col gap-4"
    @submit.prevent="onSubmit"
  >
    <UFormField
      :label="t('form.name')"
      :error="errors.name || undefined"
      :ui="{ label: 'text-[11px] font-semibold text-muted' }"
    >
      <UInput
        id="client-form-name"
        v-model="name"
        class="w-full"
        :placeholder="t('form.namePlaceholder')"
        maxlength="200"
        :aria-invalid="Boolean(errors.name)"
        :ui="{ base: 'min-h-11 rounded-xl bg-elevated text-sm' }"
      />
    </UFormField>

    <UFormField
      :label="t('form.tgUsername')"
      :error="errors.tgUsername || undefined"
      :ui="{ label: 'text-[11px] font-semibold text-muted' }"
    >
      <UInput
        id="client-form-username"
        v-model="tgUsername"
        class="w-full"
        :placeholder="t('form.tgUsernamePlaceholder')"
        maxlength="65"
        :aria-invalid="Boolean(errors.tgUsername)"
        :ui="{ base: 'min-h-11 rounded-xl bg-elevated text-sm' }"
      />
    </UFormField>

    <UFormField
      :label="t('form.phone')"
      :error="errors.phone || undefined"
      :ui="{ label: 'text-[11px] font-semibold text-muted' }"
    >
      <UInput
        id="client-form-phone"
        v-model="phone"
        type="tel"
        inputmode="tel"
        class="w-full"
        :placeholder="t('form.phonePlaceholder')"
        maxlength="64"
        :aria-invalid="Boolean(errors.phone)"
        :ui="{ base: 'min-h-11 rounded-xl bg-elevated text-sm' }"
      />
    </UFormField>

    <UFormField
      :label="t('form.source')"
      :error="errors.source || undefined"
      :ui="{ label: 'text-[11px] font-semibold text-muted' }"
    >
      <UInput
        id="client-form-source"
        v-model="source"
        class="w-full"
        :placeholder="t('form.sourcePlaceholder')"
        maxlength="200"
        :aria-invalid="Boolean(errors.source)"
        :ui="{ base: 'min-h-11 rounded-xl bg-elevated text-sm' }"
      />
    </UFormField>

    <UFormField
      :label="t('form.stage')"
      :error="errors.stage || undefined"
      :ui="{ label: 'text-[11px] font-semibold text-muted' }"
    >
      <USelect
        id="client-form-stage"
        v-model="stage"
        :items="stageOptions"
        class="w-full"
        :aria-invalid="Boolean(errors.stage)"
        :ui="{ base: 'min-h-11 rounded-xl bg-elevated text-sm' }"
      />
    </UFormField>

    <UFormField
      :label="t('form.tags')"
      :error="errors.tags || undefined"
      :help="t('form.tagsHint')"
      :ui="{
        label: 'text-[11px] font-semibold text-muted',
        help: 'text-[10px] text-dimmed'
      }"
    >
      <div class="flex items-center gap-2">
        <UInput
          id="client-form-tags"
          v-model="tagInput"
          class="flex-1"
          :placeholder="t('form.tagsPlaceholder')"
          maxlength="50"
          :ui="{ base: 'min-h-11 rounded-xl bg-elevated text-sm' }"
          @keydown.enter.prevent="addTag"
        />
        <UButton
          type="button"
          :label="t('form.tagsAdd')"
          color="neutral"
          variant="soft"
          class="min-h-11 rounded-xl px-3 font-semibold"
          @click="addTag"
        />
      </div>
      <div
        v-if="tags.length"
        class="crm-chips mt-2"
      >
        <UBadge
          v-for="tag in tags"
          :key="tag"
          color="neutral"
          variant="soft"
          size="sm"
          class="gap-1 rounded-full px-2 py-1 text-[11px] font-semibold"
        >
          {{ tag }}
          <button
            type="button"
            class="inline-grid size-5 place-items-center rounded-full text-muted transition-colors hover:bg-elevated hover:text-highlighted"
            :aria-label="`${t('common.delete')}: ${tag}`"
            @click="removeTag(tag)"
          >
            <UIcon
              name="i-lucide-x"
              class="size-3"
              aria-hidden="true"
            />
          </button>
        </UBadge>
      </div>
    </UFormField>

    <UButton
      v-if="!props.hideSubmit"
      type="submit"
      :label="buttonLabel"
      :loading="props.pending"
      :disabled="props.pending"
      size="lg"
      class="min-h-11 self-start rounded-xl px-4 font-semibold"
    />
  </form>
</template>
