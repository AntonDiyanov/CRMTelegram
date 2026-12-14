<script setup lang="ts">
import type { Client, ClientFormPayload } from '~/types/crm'
import type { NativeAction } from '~/types/tma'

const { t, errorText } = useI18n()
const { call } = useServerlessApi()
const { refresh } = useWorkspace()
const { showBackButton, hapticNotification } = useTelegram()
const toast = useToast()
const router = useRouter()

const pending = ref(false)
const errorMessage = ref('')
const formRef = ref<{ submit: () => void } | null>(null)

const generateId = () => {
  if (
    typeof crypto !== 'undefined'
    && typeof crypto.randomUUID === 'function'
  ) {
    return crypto.randomUUID()
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (char) => {
    const random = Math.floor(Math.random() * 16)
    const value = char === 'x' ? random : (random & 0x3) | 0x8
    return value.toString(16)
  })
}

const goBack = () => {
  void router.push('/clients')
}

const mainAction = computed<NativeAction>(() => ({
  label: t('common.create'),
  loading: pending.value,
  onClick: () => formRef.value?.submit()
}))

const secondaryAction = computed<NativeAction>(() => ({
  label: t('common.cancel'),
  disabled: pending.value,
  onClick: goBack
}))

const onSubmit = async (payload: ClientFormPayload) => {
  if (pending.value) return
  pending.value = true
  errorMessage.value = ''
  const id = generateId()
  try {
    await call<{ client: Client }>('createClient', { id, ...payload })
    try {
      await refresh()
    } catch {
      // Dashboard refresh is best-effort; creation already succeeded.
    }
    hapticNotification('success')
    toast.add({ title: t('client.createSuccess'), color: 'success' })
    await router.push(`/clients/${id}`)
  } catch (err) {
    const code = (err as { code?: string }).code
    errorMessage.value = errorText(code)
    hapticNotification('error')
    toast.add({
      title: t('client.saveError'),
      description: errorMessage.value,
      color: 'error'
    })
  } finally {
    pending.value = false
  }
}

let cleanupBack: (() => void) | undefined

onMounted(() => {
  cleanupBack = showBackButton(goBack)
})

onBeforeUnmount(() => {
  cleanupBack?.()
})
</script>

<template>
  <div class="contents">
    <CrmHeader
      :title="t('client.newTitle')"
      back
      :back-label="t('common.back')"
      @back="goBack"
    />

    <div class="crm-screen">
      <UAlert
        v-if="errorMessage"
        color="error"
        variant="subtle"
        icon="i-lucide-circle-alert"
        :description="errorMessage"
      />

      <div class="crm-card p-4">
        <ClientForm
          ref="formRef"
          hide-submit
          :pending="pending"
          @submit="onSubmit"
        />
      </div>

      <NativeActionBar
        :main="mainAction"
        :secondary="secondaryAction"
      />
    </div>
  </div>
</template>
