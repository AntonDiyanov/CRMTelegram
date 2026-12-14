<script setup lang="ts">
useHead({
  meta: [
    {
      name: 'viewport',
      content: 'width=device-width, initial-scale=1, viewport-fit=cover'
    }
  ],
  link: [{ rel: 'icon', href: '/favicon.ico' }],
  htmlAttrs: {
    lang: 'ru'
  }
})

const { t, errorText } = useI18n()
const { workspace, loading, error, ensureLoaded } = useWorkspace()
const { telegramAvailable, initTelegram, showSettingsButton } = useTelegram()
const { message } = useCrmToast()
const router = useRouter()

const retry = async () => {
  await ensureLoaded()
}

let cleanupSettings: (() => void) | undefined

onMounted(async () => {
  initTelegram()
  if (telegramAvailable.value) {
    cleanupSettings = showSettingsButton(() => {
      void router.push('/settings')
    })
  }
  await ensureLoaded()
})

onBeforeUnmount(() => {
  cleanupSettings?.()
})
</script>

<template>
  <UApp>
    <div class="crm-shell">
      <div
        v-if="error && !workspace"
        class="crm-screen crm-screen-centered"
      >
        <div class="crm-empty-state">
          <UAlert
            color="error"
            variant="subtle"
            icon="i-lucide-circle-alert"
            :description="errorText(error.code)"
            class="w-full"
          />
          <UButton
            :label="t('common.retry')"
            icon="i-lucide-refresh-cw"
            size="lg"
            class="min-h-11 rounded-xl font-semibold"
            :loading="loading"
            :disabled="loading"
            @click="retry"
          />
        </div>
      </div>

      <div
        v-else-if="!workspace"
        class="crm-screen crm-screen-centered"
      >
        <p class="crm-muted">
          {{ t("common.loading") }}
        </p>
      </div>

      <NuxtPage v-else />
    </div>

    <div
      class="crm-toast"
      :class="{ 'crm-toast-show': Boolean(message) }"
      role="status"
      aria-live="polite"
    >
      {{ message }}
    </div>
  </UApp>
</template>
