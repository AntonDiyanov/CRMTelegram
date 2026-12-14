<script setup lang="ts">
import type { NativeAction } from '~/types/tma'

const props = defineProps<{
  main?: NativeAction | null
  secondary?: NativeAction | null
}>()

const { getWebApp, isTelegramAvailable, telegramAvailable } = useTelegram()

const webApp = getWebApp()
const mainButton = webApp?.MainButton
const secondaryButton = webApp?.SecondaryButton
const supportsSecondary
  = Boolean(secondaryButton) && (webApp?.isVersionAtLeast?.('7.10') ?? true)

const native = computed(() => telegramAvailable.value && Boolean(mainButton))

const handleMainClick = () => {
  const action = props.main
  if (!action || action.disabled || action.loading) return
  void action.onClick()
}

const handleSecondaryClick = () => {
  const action = props.secondary
  if (!action || action.disabled || action.loading) return
  void action.onClick()
}

const applyButton = (
  button: typeof mainButton,
  action: NativeAction | null | undefined,
  extraParams: Record<string, unknown> = {}
) => {
  if (!button) return
  try {
    if (!action) {
      button.hide?.()
      return
    }
    const active = !action.disabled && !action.loading
    if (typeof button.setParams === 'function') {
      button.setParams({
        text: action.label,
        is_active: active,
        is_visible: true,
        ...extraParams
      })
    } else {
      button.setText?.(action.label)
      if (active) button.enable?.()
      else button.disable?.()
    }
    button.show?.()
    if (action.loading) button.showProgress?.(false)
    else button.hideProgress?.()
  } catch {
    // Ignore native button state errors on older clients.
  }
}

const sync = () => {
  if (!native.value) return
  applyButton(mainButton, props.main)
  if (supportsSecondary) {
    applyButton(secondaryButton, props.secondary, { position: 'left' })
  } else {
    secondaryButton?.hide?.()
  }
}

let attached = false

const attach = () => {
  if (attached || !native.value) return
  mainButton?.onClick?.(handleMainClick)
  if (supportsSecondary) secondaryButton?.onClick?.(handleSecondaryClick)
  attached = true
}

const detach = () => {
  if (!attached) return
  mainButton?.offClick?.(handleMainClick)
  secondaryButton?.offClick?.(handleSecondaryClick)
  mainButton?.hide?.()
  secondaryButton?.hide?.()
  attached = false
}

onMounted(() => {
  telegramAvailable.value = isTelegramAvailable()
  attach()
  sync()
})

watch(
  [native, () => props.main, () => props.secondary],
  () => {
    if (native.value) {
      attach()
      sync()
    } else {
      detach()
    }
  },
  { deep: true }
)

onBeforeUnmount(detach)
</script>

<template>
  <div
    v-if="!native && (props.main || props.secondary)"
    class="crm-action-bar"
  >
    <div
      class="crm-action-bar-inner"
      :class="{ 'crm-action-bar-inner-two': props.secondary && props.main }"
    >
      <UButton
        v-if="props.secondary"
        :label="props.secondary.label"
        :icon="props.secondary.icon"
        :disabled="props.secondary.disabled || props.secondary.loading"
        :loading="props.secondary.loading"
        color="neutral"
        variant="soft"
        size="lg"
        block
        class="min-h-11 rounded-xl font-semibold"
        @click="props.secondary.onClick"
      />
      <UButton
        v-if="props.main"
        :label="props.main.label"
        :icon="props.main.icon"
        :disabled="props.main.disabled || props.main.loading"
        :loading="props.main.loading"
        color="primary"
        variant="solid"
        size="lg"
        block
        class="min-h-11 rounded-xl font-semibold"
        @click="props.main.onClick"
      />
    </div>
  </div>
</template>
