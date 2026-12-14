<script setup lang="ts">
import type { Settings, SettingsFormPayload } from '~/types/crm'
import type { NativeAction } from '~/types/tma'

const { t, errorText, setLanguage } = useI18n()
const { call } = useServerlessApi()
const { refresh } = useWorkspace()
const { showBackButton, hapticNotification } = useTelegram()
const toast = useToast()
const router = useRouter()

const settings = ref<Settings | null>(null)
const loading = ref(true)
const saving = ref(false)
const loadError = ref('')
const formRef = ref<{ submit: () => void } | null>(null)

const goBack = () => {
  if (typeof window !== 'undefined' && window.history.length > 1) {
    router.back()
  } else {
    void router.push('/clients')
  }
}

const mainAction = computed<NativeAction>(() => ({
  label: t('common.save'),
  loading: saving.value,
  disabled: loading.value || !settings.value,
  onClick: () => formRef.value?.submit()
}))

const load = async () => {
  loading.value = true
  loadError.value = ''
  try {
    const result = await call<{ settings: Settings }>('getSettings', {})
    settings.value = result.settings
    setLanguage(result.settings.language)
  } catch (err) {
    loadError.value = errorText((err as { code?: string }).code)
  } finally {
    loading.value = false
  }
}

let cleanupBack: (() => void) | undefined

onMounted(() => {
  cleanupBack = showBackButton(goBack)
  void load()
})

onBeforeUnmount(() => {
  cleanupBack?.()
})

const onSubmit = async (payload: SettingsFormPayload) => {
  if (saving.value) return
  saving.value = true
  try {
    const result = await call<{ settings: Settings }>('saveSettings', {
      language: payload.language,
      timezone: payload.timezone,
      quietEnabled: payload.quietEnabled,
      quietStart: payload.quietStart,
      quietEnd: payload.quietEnd
    })
    settings.value = result.settings
    setLanguage(result.settings.language)
    try {
      await refresh()
    } catch {
      // Workspace refresh is best-effort; settings were saved.
    }
    hapticNotification('success')
    toast.add({ title: t('settings.saveSuccess'), color: 'success' })
  } catch (err) {
    const code = (err as { code?: string }).code
    hapticNotification('error')
    toast.add({
      title: t('settings.saveError'),
      description: errorText(code),
      color: 'error'
    })
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <div class="contents">
    <CrmHeader
      :title="t('settings.title')"
      back
      :back-label="t('common.back')"
      @back="goBack"
    />

    <div class="crm-screen">
      <div
        v-if="loading"
        class="flex items-center justify-center p-6 text-sm text-muted"
      >
        {{ t("common.loading") }}
      </div>

      <div
        v-else-if="loadError"
        class="crm-card flex flex-col items-start gap-3 p-4"
      >
        <UAlert
          color="error"
          variant="subtle"
          icon="i-lucide-circle-alert"
          :description="loadError"
          class="w-full"
        />
        <UButton
          :label="t('common.retry')"
          icon="i-lucide-refresh-cw"
          size="lg"
          class="min-h-11 rounded-xl font-semibold"
          @click="load"
        />
      </div>

      <div
        v-else-if="settings"
        class="crm-card p-4"
      >
        <SettingsForm
          ref="formRef"
          hide-submit
          :settings="settings"
          :pending="saving"
          @submit="onSubmit"
        />
      </div>

      <NativeActionBar :main="mainAction" />
    </div>
  </div>
</template>
