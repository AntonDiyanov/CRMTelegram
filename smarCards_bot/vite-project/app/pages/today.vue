<script setup lang="ts">
import type {
  ClientListResult,
  RecentNote,
  Reminder,
  ReminderSheetPayload,
  TodayResult
} from '~/types/crm'
import type { NativeAction } from '~/types/tma'
import {
  clientAvatarColor,
  clientInitials
} from '~/utils/client'
import { formatClock, formatShortDate, isSameLocalDay } from '~/utils/datetime'
import { generateId } from '~/utils/id'

const { t, errorText, language } = useI18n()
const { call } = useServerlessApi()
const { workspace, refresh: refreshWorkspace } = useWorkspace()
const { hapticNotification } = useTelegram()
const toast = useToast()
const router = useRouter()

const todayResult = ref<TodayResult | null>(null)
const loading = ref(true)
const refreshing = ref(false)
const errorCode = ref('')
const busyId = ref('')

const clients = ref<Array<{ id: string, name: string }>>([])
const showReminderSheet = ref(false)
const editingReminder = ref<Reminder | null>(null)
const reminderSaving = ref(false)
const reminderError = ref('')
const reminderSheetRef = ref<{ submit: () => void } | null>(null)

const timezone = computed(
  () =>
    todayResult.value?.timezone || workspace.value?.settings.timezone || 'UTC'
)
const todayList = computed(() => todayResult.value?.today ?? [])
const overdueList = computed(() => todayResult.value?.overdue ?? [])
const recentNotes = computed<RecentNote[]>(
  () => todayResult.value?.recentNotes ?? []
)

const formatNoteTime = (iso: string) => {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  if (isSameLocalDay(date, new Date(), timezone.value)) {
    return formatClock(date, timezone.value, language.value)
  }
  return formatShortDate(date, timezone.value, language.value)
}

const load = async () => {
  loading.value = todayResult.value === null
  errorCode.value = ''
  try {
    todayResult.value = await call<TodayResult>('getToday', {})
  } catch (err) {
    errorCode.value = (err as { code?: string }).code || 'INTERNAL'
  } finally {
    loading.value = false
  }
}

const refreshAll = async () => {
  await load()
  try {
    await refreshWorkspace()
  } catch {
    // Workspace counters refresh is best-effort.
  }
}

const onRefresh = async () => {
  if (refreshing.value) return
  refreshing.value = true
  try {
    await refreshAll()
  } finally {
    refreshing.value = false
  }
}

const reportError = (title: string, err: unknown) => {
  const code = (err as { code?: string }).code
  hapticNotification('error')
  toast.add({
    title,
    description: errorText(code),
    color: 'error'
  })
}

const onComplete = async (reminder: Reminder) => {
  if (busyId.value) return
  busyId.value = reminder.id
  try {
    await call<{ reminder: Reminder, applied: boolean }>('completeReminder', {
      id: reminder.id
    })
    hapticNotification('success')
    toast.add({ title: t('reminder.completeSuccess'), color: 'success' })
    await refreshAll()
  } catch (err) {
    reportError(t('common.error'), err)
  } finally {
    busyId.value = ''
  }
}

const onSnooze = async (reminder: Reminder, preset: '1d' | '3d' | '1w') => {
  if (busyId.value) return
  busyId.value = reminder.id
  try {
    await call<{ reminder: Reminder, applied: boolean }>('snoozeReminder', {
      id: reminder.id,
      preset
    })
    hapticNotification('success')
    toast.add({ title: t('reminder.snoozeSuccess'), color: 'success' })
    await refreshAll()
  } catch (err) {
    reportError(t('common.error'), err)
  } finally {
    busyId.value = ''
  }
}

const loadClients = async () => {
  try {
    const result = await call<ClientListResult>('listClients', {
      view: 'active'
    })
    clients.value = result.clients.map(client => ({
      id: client.id,
      name: client.name
    }))
  } catch {
    clients.value = []
  }
}

const openNewReminder = async () => {
  editingReminder.value = null
  reminderError.value = ''
  showReminderSheet.value = true
  if (!clients.value.length) await loadClients()
}

const onEdit = (reminder: Reminder) => {
  editingReminder.value = reminder
  reminderError.value = ''
  showReminderSheet.value = true
}

const closeReminderSheet = () => {
  if (reminderSaving.value) return
  showReminderSheet.value = false
  editingReminder.value = null
  reminderError.value = ''
}

const triggerReminderSave = () => {
  reminderSheetRef.value?.submit()
}

const onReminderSubmit = async (payload: ReminderSheetPayload) => {
  if (reminderSaving.value) return
  reminderSaving.value = true
  reminderError.value = ''
  try {
    if (editingReminder.value) {
      const input: Record<string, unknown> = {
        id: editingReminder.value.id,
        kind: payload.kind,
        title: payload.title
      }
      if (payload.dueAt) input.dueAt = payload.dueAt
      await call<{ reminder: Reminder }>('updateReminder', input)
      hapticNotification('success')
      toast.add({ title: t('reminder.updateSuccess'), color: 'success' })
    } else {
      await call<{ reminder: Reminder }>('saveReminder', {
        id: generateId(),
        clientId: payload.clientId,
        kind: payload.kind,
        title: payload.title,
        dueAt: payload.dueAt
      })
      hapticNotification('success')
      toast.add({ title: t('reminder.createSuccess'), color: 'success' })
    }
    showReminderSheet.value = false
    editingReminder.value = null
    await refreshAll()
  } catch (err) {
    reportError(t('common.error'), err)
    reminderError.value = errorText((err as { code?: string }).code)
  } finally {
    reminderSaving.value = false
  }
}

const onDelete = async (reminder: Reminder) => {
  if (busyId.value) return
  busyId.value = reminder.id
  try {
    await call<{ deleted: boolean }>('deleteReminder', { id: reminder.id })
    hapticNotification('success')
    toast.add({ title: t('reminder.deleteSuccess'), color: 'success' })
    await refreshAll()
  } catch (err) {
    reportError(t('common.error'), err)
  } finally {
    busyId.value = ''
  }
}

const mainAction = computed<NativeAction>(() => {
  if (showReminderSheet.value) {
    return {
      label: t('reminder.save'),
      loading: reminderSaving.value,
      disabled: reminderSaving.value,
      onClick: triggerReminderSave
    }
  }
  return {
    label: t('reminder.add'),
    icon: 'i-lucide-plus',
    onClick: () => {
      void openNewReminder()
    }
  }
})

const secondaryAction = computed<NativeAction | null>(() => {
  if (!showReminderSheet.value) return null
  return {
    label: t('common.cancel'),
    disabled: reminderSaving.value,
    onClick: closeReminderSheet
  }
})

onMounted(onRefresh)
</script>

<template>
  <div class="contents">
    <CrmHeader :title="t('nav.today')">
      <template #right>
        <UButton
          icon="i-lucide-settings"
          color="neutral"
          variant="ghost"
          size="lg"
          square
          class="rounded-xl"
          :aria-label="t('nav.settings')"
          @click="router.push('/settings')"
        />
      </template>
    </CrmHeader>

    <div class="crm-screen">
      <CrmRootTabs active="today" />

      <UAlert
        v-if="errorCode"
        color="error"
        variant="subtle"
        icon="i-lucide-circle-alert"
        :description="errorText(errorCode)"
        :actions="[
          {
            label: t('common.retry'),
            color: 'error',
            variant: 'soft',
            size: 'sm',
            loading: refreshing,
            onClick: onRefresh
          }
        ]"
      />

      <div
        v-if="loading"
        class="flex items-center justify-center p-8 text-sm text-muted"
      >
        {{ t("common.loading") }}
      </div>

      <template v-else-if="todayResult">
        <div class="crm-section-title">
          {{ t("reminder.overdueSection") }}
        </div>
        <ReminderList
          :reminders="overdueList"
          :timezone="timezone"
          :empty-text="t('today.overdueEmpty')"
          @complete="onComplete"
          @snooze="onSnooze"
          @edit="onEdit"
          @delete="onDelete"
        />

        <div class="crm-section-title">
          {{ t("reminder.todaySection") }}
        </div>
        <ReminderList
          :reminders="todayList"
          :timezone="timezone"
          :empty-text="t('today.todayEmpty')"
          @complete="onComplete"
          @snooze="onSnooze"
          @edit="onEdit"
          @delete="onDelete"
        />

        <div class="crm-section-title">
          {{ t("today.recentTitle") }}
        </div>
        <div
          v-if="recentNotes.length"
          class="crm-card crm-list"
        >
          <NuxtLink
            v-for="note in recentNotes.slice(0, 4)"
            :key="note.id"
            :to="`/clients/${note.clientId}`"
            class="crm-client-row"
          >
            <UAvatar
              :text="clientInitials(note.clientName || '?')"
              :color="clientAvatarColor(note.clientId || note.clientName || '?')"
              size="xl"
              :ui="{ root: 'border-2 border-default shadow-sm' }"
            />
            <span class="crm-row-body">
              <span class="crm-row-name crm-ellipsis">
                {{ note.clientName || t("client.fallbackTitle") }}
              </span>
              <span class="crm-row-preview">
                {{ t(`type.${note.type}`) }}: {{ note.text }}
              </span>
            </span>
            <span class="crm-row-meta">
              <span class="crm-tiny crm-muted">{{
                formatNoteTime(note.occurredAt)
              }}</span>
            </span>
          </NuxtLink>
        </div>
        <div
          v-else
          class="crm-empty-state"
        >
          <p>{{ t("today.recentEmpty") }}</p>
        </div>

        <ReminderSheet
          ref="reminderSheetRef"
          :open="showReminderSheet"
          :initial="editingReminder"
          :client-id="editingReminder?.clientId || null"
          :client-name="editingReminder?.clientName || null"
          :clients="clients"
          :pending="reminderSaving"
          :server-error="reminderError"
          @close="closeReminderSheet"
          @submit="onReminderSubmit"
        />
      </template>

      <NativeActionBar
        :main="mainAction"
        :secondary="secondaryAction"
      />
    </div>
  </div>
</template>
