<script setup lang="ts">
import type { Language, Settings, SettingsFormPayload } from '~/types/crm'

const props = withDefaults(
  defineProps<{
    settings: Settings
    pending?: boolean
    hideSubmit?: boolean
  }>(),
  {
    pending: false,
    hideSubmit: false
  }
)

const emit = defineEmits<{
  submit: [payload: SettingsFormPayload]
}>()

const { t } = useI18n()

const FALLBACK_TIMEZONES = [
  'UTC',
  'Europe/Moscow',
  'Europe/London',
  'Europe/Berlin',
  'Asia/Almaty',
  'Asia/Tokyo',
  'America/New_York',
  'America/Los_Angeles'
]

const TIME_RE = /^([01]\d|2[0-3]):([0-5]\d)$/

const language = ref<Language>(props.settings.language)
const timezone = ref(props.settings.timezone)
const quietEnabled = ref(props.settings.quietEnabled)
const quietStart = ref(props.settings.quietStart)
const quietEnd = ref(props.settings.quietEnd)

const errors = reactive({
  timezone: '',
  quietStart: '',
  quietEnd: '',
  quietEqual: ''
})

const timezoneField = ref<HTMLElement | null>(null)

const resetErrors = () => {
  errors.timezone = ''
  errors.quietStart = ''
  errors.quietEnd = ''
  errors.quietEqual = ''
}

watch(
  () => props.settings,
  (value) => {
    language.value = value.language
    timezone.value = value.timezone
    quietEnabled.value = value.quietEnabled
    quietStart.value = value.quietStart
    quietEnd.value = value.quietEnd
    resetErrors()
  },
  { deep: true }
)

watch(timezone, () => {
  errors.timezone = ''
})
watch(quietStart, () => {
  errors.quietStart = ''
  errors.quietEqual = ''
})
watch(quietEnd, () => {
  errors.quietEnd = ''
  errors.quietEqual = ''
})

const showTimezonePrompt = computed(() => timezone.value === 'UTC')

const focusTimezone = () => {
  const node = timezoneField.value
  if (!node) return
  node.scrollIntoView({ behavior: 'smooth', block: 'center' })
  const control = node.querySelector(
    'button, input, select'
  ) as HTMLElement | null
  control?.focus()
}

const languageOptions = computed(() => [
  { label: t('settings.languageRu'), value: 'ru' as Language },
  { label: t('settings.languageEn'), value: 'en' as Language }
])

const timezoneOptions = computed(() => {
  const intl = Intl as unknown as {
    supportedValuesOf?: (key: string) => string[]
  }
  const supported = intl.supportedValuesOf?.('timeZone')
  const base = supported && supported.length ? supported : FALLBACK_TIMEZONES
  const zones = new Set<string>(base)
  if (timezone.value) zones.add(timezone.value)
  return Array.from(zones)
    .sort()
    .map(zone => ({ label: zone, value: zone }))
})

const onSubmit = () => {
  resetErrors()
  let valid = true

  if (!timezone.value) {
    errors.timezone = t('settings.errors.timezone')
    valid = false
  } else {
    try {
      new Intl.DateTimeFormat('en', { timeZone: timezone.value })
    } catch {
      errors.timezone = t('settings.errors.timezone')
      valid = false
    }
  }

  const start = quietStart.value.trim()
  const end = quietEnd.value.trim()
  if (!TIME_RE.test(start)) {
    errors.quietStart = t('settings.errors.quietStart')
    valid = false
  }
  if (!TIME_RE.test(end)) {
    errors.quietEnd = t('settings.errors.quietEnd')
    valid = false
  }
  if (TIME_RE.test(start) && TIME_RE.test(end) && start === end) {
    errors.quietEqual = t('settings.errors.quietEqual')
    valid = false
  }
  if (!valid) return

  emit('submit', {
    language: language.value,
    timezone: timezone.value,
    quietEnabled: quietEnabled.value,
    quietStart: start,
    quietEnd: end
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
      :label="t('settings.language')"
      :ui="{ label: 'text-[11px] font-semibold text-muted' }"
    >
      <USelect
        id="settings-language"
        v-model="language"
        :items="languageOptions"
        class="w-full"
        :ui="{ base: 'min-h-11 rounded-xl bg-elevated text-sm' }"
      />
    </UFormField>

    <UAlert
      v-if="showTimezonePrompt"
      color="warning"
      variant="subtle"
      icon="i-lucide-globe"
      :title="t('settings.timezonePromptTitle')"
      :description="t('settings.timezonePromptText')"
      role="status"
      :actions="[
        {
          label: t('settings.timezonePromptAction'),
          color: 'warning',
          variant: 'soft',
          size: 'sm',
          onClick: focusTimezone
        }
      ]"
    />

    <div ref="timezoneField">
      <UFormField
        :label="t('settings.timezone')"
        :error="errors.timezone || undefined"
        :ui="{ label: 'text-[11px] font-semibold text-muted' }"
      >
        <USelect
          id="settings-timezone"
          v-model="timezone"
          :items="timezoneOptions"
          class="w-full"
          :aria-invalid="Boolean(errors.timezone)"
          :ui="{ base: 'min-h-11 rounded-xl bg-elevated text-sm' }"
        />
      </UFormField>
    </div>

    <div class="crm-settings-section crm-settings-separated">
      <span class="crm-field-label mb-0">{{ t("settings.quietHours") }}</span>
      <USwitch
        v-model="quietEnabled"
        :label="t('settings.quietEnabled')"
        :description="t('settings.quietHint')"
        :ui="{
          label: 'text-xs font-semibold text-highlighted',
          description: 'text-[10px] text-muted'
        }"
      />

      <div class="crm-grid-2">
        <UFormField
          :label="t('settings.quietStart')"
          :error="errors.quietStart || errors.quietEqual || undefined"
          :ui="{ label: 'text-[11px] font-semibold text-muted' }"
        >
          <UInput
            id="settings-quiet-start"
            v-model="quietStart"
            type="time"
            class="w-full"
            placeholder="23:00"
            :aria-invalid="Boolean(errors.quietStart || errors.quietEqual)"
            :ui="{ base: 'min-h-11 rounded-xl bg-elevated text-sm' }"
          />
        </UFormField>
        <UFormField
          :label="t('settings.quietEnd')"
          :error="
            errors.quietEnd || (errors.quietEqual && !errors.quietStart)
              ? errors.quietEnd || errors.quietEqual
              : undefined
          "
          :ui="{ label: 'text-[11px] font-semibold text-muted' }"
        >
          <UInput
            id="settings-quiet-end"
            v-model="quietEnd"
            type="time"
            class="w-full"
            placeholder="07:00"
            :aria-invalid="Boolean(errors.quietEnd || errors.quietEqual)"
            :ui="{ base: 'min-h-11 rounded-xl bg-elevated text-sm' }"
          />
        </UFormField>
      </div>
    </div>

    <UButton
      v-if="!props.hideSubmit"
      type="submit"
      :label="t('settings.save')"
      :loading="props.pending"
      :disabled="props.pending"
      size="lg"
      class="min-h-11 self-start rounded-xl px-4 font-semibold"
    />
  </form>
</template>
