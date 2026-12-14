<script setup lang="ts">
import type {
  Client,
  ClientDetail,
  ClientFormPayload,
  Interaction,
  InteractionFormPayload,
  InteractionType,
  Reminder,
  ReminderSheetPayload
} from '~/types/crm'
import type { NativeAction } from '~/types/tma'
import { clientAvatarColor, clientInitials } from '~/utils/client'
import { formatLongDate } from '~/utils/datetime'
import { generateId } from '~/utils/id'
import { formatReminderTime } from '~/utils/reminder'

type TimelineFilter = 'all' | InteractionType

const { t, errorText, language } = useI18n()
const { call } = useServerlessApi()
const { workspace, refresh } = useWorkspace()
const { showBackButton, hapticNotification, hapticSelection, showConfirm }
  = useTelegram()
const { show: toast } = useCrmToast()
const { clear: clearDraft } = useDrafts()
const route = useRoute()
const router = useRouter()

const id = computed(() => String(route.params.id))

const uid = Math.random().toString(36).slice(2, 10)
const clientSheetTitleId = `client-sheet-title-${uid}`
const actionsTitleId = `actions-sheet-title-${uid}`
const confirmTitleId = `confirm-sheet-title-${uid}`

const client = ref<Client | null>(null)
const interactions = ref<Interaction[]>([])
const reminders = ref<Reminder[]>([])
const timezone = computed(() => workspace.value?.settings.timezone || 'UTC')
const loading = ref(true)
const errorCode = ref('')
const loadError = ref('')

const timelineFilter = ref<TimelineFilter>('all')
const timelineQuery = ref('')
const timelineSearchOpen = ref(false)
const timelineSearchInput = ref<{ inputRef?: HTMLInputElement | null } | null>(
  null
)
const lastAddedId = ref<string | null>(null)

const showComposer = ref(false)
const composerMode = ref<'new' | 'edit'>('new')
const editingInteraction = ref<Interaction | null>(null)
const interactionSaving = ref(false)
const interactionError = ref('')
const composerCanSave = ref(false)
const composerRef = ref<{
  submit: () => void
  requestClose: () => void
} | null>(null)

const showActions = ref(false)
const actionsFor = ref<Interaction | null>(null)
const showConfirmDelete = ref(false)
const confirmDeleteTarget = ref<Interaction | null>(null)
const interactionDeleting = ref(false)

const showReminderSheet = ref(false)
const editingReminder = ref<Reminder | null>(null)
const reminderSaving = ref(false)
const reminderError = ref('')
const reminderSheetRef = ref<{ submit: () => void } | null>(null)

const showClientSheet = ref(false)
const clientSaving = ref(false)
const archiving = ref(false)
const deletingClient = ref(false)
const clientFormRef = ref<{ submit: () => void } | null>(null)

const timelineFilters: Array<{ value: TimelineFilter, labelKey: string }> = [
  { value: 'all', labelKey: 'timeline.all' },
  { value: 'note', labelKey: 'timeline.notes' },
  { value: 'call', labelKey: 'timeline.calls' },
  { value: 'message', labelKey: 'timeline.messages' },
  { value: 'meeting', labelKey: 'timeline.meetings' }
]

const initialForm = computed<ClientFormPayload | null>(() => {
  if (!client.value) return null
  const c = client.value
  return {
    name: c.name,
    tgUsername: c.tgUsername,
    phone: c.phone,
    source: c.source,
    stage: c.stage,
    tags: [...c.tags]
  }
})

const profileMeta = computed(() => {
  const c = client.value
  if (!c) return ''
  const parts: string[] = []
  if (c.tgUsername) parts.push(`@${c.tgUsername}`)
  if (c.phone) parts.push(c.phone)
  if (!parts.length && c.source) parts.push(c.source)
  return parts.join(' · ')
})

const filteredInteractions = computed(() => {
  const q = timelineQuery.value.trim().toLowerCase()
  return interactions.value.filter((item) => {
    if (timelineFilter.value !== 'all' && item.type !== timelineFilter.value)
      return false
    if (!q) return true
    const haystack = `${item.text} ${t(`type.${item.type}`)}`.toLowerCase()
    return haystack.includes(q)
  })
})

const countText = computed(() => {
  const filtered = filteredInteractions.value.length
  const total = interactions.value.length
  return filtered === total
    ? String(filtered)
    : `${filtered} ${t('client.of')} ${total}`
})

const activeReminders = computed(() =>
  [...reminders.value]
    .filter(item => ['pending', 'snoozed', 'notified'].includes(item.status))
    .sort((a, b) => new Date(a.dueAt).getTime() - new Date(b.dueAt).getTime())
)

const nextReminder = computed(() => activeReminders.value[0] ?? null)

const nextActionText = computed(() => {
  const reminder = nextReminder.value
  if (!reminder) return t('client.noNextAction')
  return `${reminder.title} · ${formatReminderTime(reminder.dueAt, timezone.value)}`
})

const truncate = (value: string, max: number) =>
  value.length > max ? `${value.slice(0, max - 1).trimEnd()}…` : value

const load = async () => {
  loading.value = true
  errorCode.value = ''
  loadError.value = ''
  try {
    const result = await call<ClientDetail>('getClient', { id: id.value })
    client.value = result.client
    interactions.value = result.interactions
    reminders.value = result.reminders ?? []
  } catch (err) {
    const code = (err as { code?: string }).code || 'INTERNAL'
    errorCode.value = code
    loadError.value = errorText(code)
    client.value = null
    interactions.value = []
    reminders.value = []
  } finally {
    loading.value = false
  }
}

const refreshDetail = async () => {
  try {
    const result = await call<ClientDetail>('getClient', { id: id.value })
    client.value = result.client
    interactions.value = result.interactions
    reminders.value = result.reminders ?? []
  } catch {
    // Keep the last loaded state; mutations already reported errors.
  }
}

const refreshAfterReminder = async () => {
  await refreshDetail()
  try {
    await refresh()
  } catch {
    // Workspace counters refresh is best-effort.
  }
}

const goBack = () => {
  void router.push('/clients')
}

let cleanupBack: (() => void) | undefined

onMounted(async () => {
  cleanupBack = showBackButton(goBack)
  await load()
})

onBeforeUnmount(() => {
  cleanupBack?.()
})

/* Timeline UI */
const toggleTimelineSearch = async () => {
  timelineSearchOpen.value = !timelineSearchOpen.value
  if (!timelineSearchOpen.value) timelineQuery.value = ''
  await nextTick()
  if (timelineSearchOpen.value) timelineSearchInput.value?.inputRef?.focus()
}

const clearTimelineSearch = () => {
  timelineQuery.value = ''
  void nextTick(() => timelineSearchInput.value?.inputRef?.focus())
}

const setTimelineFilter = (value: TimelineFilter) => {
  if (timelineFilter.value === value) return
  timelineFilter.value = value
  hapticSelection()
}

const resetTimelineFilters = () => {
  timelineFilter.value = 'all'
  timelineQuery.value = ''
  void nextTick(() => {
    if (timelineSearchOpen.value)
      timelineSearchInput.value?.inputRef?.focus()
  })
}

/* Composer */
const openNewComposer = () => {
  editingInteraction.value = null
  composerMode.value = 'new'
  interactionError.value = ''
  showComposer.value = true
  showActions.value = false
  showConfirmDelete.value = false
  showClientSheet.value = false
}

const openEditComposer = (item: Interaction) => {
  editingInteraction.value = item
  composerMode.value = 'edit'
  interactionError.value = ''
  showComposer.value = true
  showActions.value = false
  showConfirmDelete.value = false
  showClientSheet.value = false
}

const closeComposer = () => {
  if (interactionSaving.value) return
  showComposer.value = false
  editingInteraction.value = null
  interactionError.value = ''
}

const onComposerCanSave = (value: boolean) => {
  composerCanSave.value = value
}

const triggerComposerSave = () => {
  composerRef.value?.submit()
}

const onInteractionSubmit = async (payload: InteractionFormPayload) => {
  if (interactionSaving.value) return
  interactionSaving.value = true
  interactionError.value = ''
  try {
    let saved: Interaction | null = null
    if (editingInteraction.value) {
      const result = await call<{ interaction: Interaction }>(
        'updateInteraction',
        {
          id: editingInteraction.value.id,
          type: payload.type,
          text: payload.text,
          occurredAt: payload.occurredAt
        }
      )
      saved = result.interaction
      hapticNotification('success')
      toast(t('interactions.updateSuccess'))
    } else {
      const result = await call<{ interaction: Interaction }>(
        'createInteraction',
        {
          id: generateId(),
          clientId: id.value,
          type: payload.type,
          text: payload.text,
          occurredAt: payload.occurredAt
        }
      )
      saved = result.interaction
      clearDraft(id.value)
      timelineFilter.value = 'all'
      timelineQuery.value = ''
      timelineSearchOpen.value = false
      hapticNotification('success')
      toast(t('interactions.createSuccess'))
    }
    const highlightId = saved?.id ?? editingInteraction.value?.id ?? null
    showComposer.value = false
    editingInteraction.value = null
    await refreshDetail()
    if (highlightId) {
      lastAddedId.value = highlightId
      setTimeout(() => {
        if (lastAddedId.value === highlightId) lastAddedId.value = null
      }, 900)
    }
  } catch (err) {
    const code = (err as { code?: string }).code
    interactionError.value = errorText(code)
    hapticNotification('error')
    toast(interactionError.value)
  } finally {
    interactionSaving.value = false
  }
}

/* Actions sheet */
const openActions = (item: Interaction) => {
  actionsFor.value = item
  showActions.value = true
  showConfirmDelete.value = false
}

const closeActions = () => {
  if (interactionDeleting.value) return
  showActions.value = false
  actionsFor.value = null
}

const editFromActions = () => {
  const item = actionsFor.value
  if (!item) return
  showActions.value = false
  openEditComposer(item)
}

const fallbackCopy = (value: string) => {
  try {
    const textarea = document.createElement('textarea')
    textarea.value = value
    textarea.setAttribute('readonly', '')
    textarea.style.position = 'fixed'
    textarea.style.opacity = '0'
    document.body.appendChild(textarea)
    textarea.select()
    document.execCommand('copy')
    document.body.removeChild(textarea)
  } catch {
    // Clipboard fallback is best-effort.
  }
}

const copyFromActions = async () => {
  const item = actionsFor.value
  if (!item) return
  try {
    if (
      navigator.clipboard
      && typeof navigator.clipboard.writeText === 'function'
    ) {
      await navigator.clipboard.writeText(item.text)
    } else {
      fallbackCopy(item.text)
    }
  } catch {
    fallbackCopy(item.text)
  }
  toast(t('actions.copied'))
  closeActions()
}

const askDelete = () => {
  if (!actionsFor.value) return
  confirmDeleteTarget.value = actionsFor.value
  showActions.value = false
  showConfirmDelete.value = true
}

const cancelDelete = () => {
  if (interactionDeleting.value) return
  showConfirmDelete.value = false
  if (confirmDeleteTarget.value) {
    actionsFor.value = confirmDeleteTarget.value
    showActions.value = true
  }
}

const confirmDelete = async () => {
  const item = confirmDeleteTarget.value
  if (!item || interactionDeleting.value) return
  interactionDeleting.value = true
  try {
    await call<{ deleted: boolean }>('deleteInteraction', { id: item.id })
    hapticNotification('success')
    toast(t('actions.deleteSuccess'))
    showConfirmDelete.value = false
    actionsFor.value = null
    confirmDeleteTarget.value = null
    await refreshDetail()
  } catch (err) {
    const code = (err as { code?: string }).code
    hapticNotification('error')
    toast(errorText(code))
  } finally {
    interactionDeleting.value = false
  }
}

/* Reminder sheet */
const openNewReminder = () => {
  editingReminder.value = null
  reminderError.value = ''
  showReminderSheet.value = true
  showActions.value = false
  showConfirmDelete.value = false
  showClientSheet.value = false
}

const openEditReminder = (reminder: Reminder) => {
  editingReminder.value = reminder
  reminderError.value = ''
  showReminderSheet.value = true
  showActions.value = false
  showConfirmDelete.value = false
  showClientSheet.value = false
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
      toast(t('reminder.updateSuccess'))
    } else {
      await call<{ reminder: Reminder }>('saveReminder', {
        id: generateId(),
        clientId: id.value,
        kind: payload.kind,
        title: payload.title,
        dueAt: payload.dueAt
      })
      hapticNotification('success')
      toast(t('reminder.createSuccess'))
    }
    showReminderSheet.value = false
    editingReminder.value = null
    await refreshAfterReminder()
  } catch (err) {
    const code = (err as { code?: string }).code
    reminderError.value = errorText(code)
    hapticNotification('error')
    toast(reminderError.value)
  } finally {
    reminderSaving.value = false
  }
}

const openNextAction = () => {
  const reminder = nextReminder.value
  if (reminder) openEditReminder(reminder)
  else openNewReminder()
}

/* Client profile sheet */
const openClientSheet = () => {
  showClientSheet.value = true
  showActions.value = false
  showConfirmDelete.value = false
  showReminderSheet.value = false
}

const closeClientSheet = () => {
  if (clientSaving.value || archiving.value || deletingClient.value) return
  showClientSheet.value = false
}

const triggerClientSave = () => {
  clientFormRef.value?.submit()
}

const onSaveClient = async (payload: ClientFormPayload) => {
  if (!client.value || clientSaving.value) return
  clientSaving.value = true
  try {
    const result = await call<{ client: Client }>('updateClient', {
      id: id.value,
      ...payload
    })
    client.value = result.client
    try {
      await refresh()
    } catch {
      // Workspace refresh is best-effort.
    }
    showClientSheet.value = false
    hapticNotification('success')
    toast(t('client.saveSuccess'))
  } catch (err) {
    const code = (err as { code?: string }).code
    hapticNotification('error')
    toast(errorText(code))
  } finally {
    clientSaving.value = false
  }
}

const toggleArchive = async () => {
  if (!client.value || archiving.value) return
  archiving.value = true
  const target = !client.value.archived
  try {
    const result = await call<{ client: Client }>('setClientArchived', {
      id: id.value,
      archived: target
    })
    client.value = result.client
    try {
      await refresh()
    } catch {
      // Workspace refresh is best-effort.
    }
    showClientSheet.value = false
    hapticNotification('success')
    toast(t(target ? 'client.archiveSuccess' : 'client.restoreSuccess'))
  } catch (err) {
    const code = (err as { code?: string }).code
    hapticNotification('error')
    toast(errorText(code))
  } finally {
    archiving.value = false
  }
}

const deleteClient = async () => {
  if (deletingClient.value) return
  const confirmed = await showConfirm(t('client.deleteConfirmText'))
  if (!confirmed) return
  deletingClient.value = true
  try {
    await call<{ deleted: boolean }>('deleteClient', {
      id: id.value,
      confirm: true
    })
    showClientSheet.value = false
    try {
      await refresh()
    } catch {
      // Workspace refresh is best-effort.
    }
    hapticNotification('success')
    toast(t('client.deleteSuccess'))
    await router.push('/clients')
  } catch (err) {
    const code = (err as { code?: string }).code
    hapticNotification('error')
    toast(errorText(code))
  } finally {
    deletingClient.value = false
  }
}

/* Bottom native actions */
const mainAction = computed<NativeAction | null>(() => {
  if (showActions.value || showConfirmDelete.value) return null
  if (showComposer.value) {
    return {
      label: interactionSaving.value
        ? t('composer.saving')
        : composerMode.value === 'edit'
          ? t('composer.saveEdit')
          : t('composer.saveNew'),
      loading: interactionSaving.value,
      disabled: interactionSaving.value || !composerCanSave.value,
      onClick: triggerComposerSave
    }
  }
  if (showReminderSheet.value) {
    return {
      label: t('reminder.save'),
      loading: reminderSaving.value,
      disabled: reminderSaving.value,
      onClick: triggerReminderSave
    }
  }
  if (showClientSheet.value) {
    return {
      label: t('common.save'),
      loading: clientSaving.value,
      disabled: clientSaving.value,
      onClick: triggerClientSave
    }
  }
  return {
    label: t('reminder.add'),
    icon: 'i-lucide-clock',
    onClick: openNewReminder
  }
})

const secondaryAction = computed<NativeAction | null>(() => {
  if (showActions.value || showConfirmDelete.value) return null
  if (showComposer.value) {
    return {
      label: t('common.cancel'),
      disabled: interactionSaving.value,
      onClick: () => {
        void composerRef.value?.requestClose()
      }
    }
  }
  if (showReminderSheet.value) {
    return {
      label: t('common.cancel'),
      disabled: reminderSaving.value,
      onClick: closeReminderSheet
    }
  }
  if (showClientSheet.value) {
    return {
      label: t('common.cancel'),
      disabled: clientSaving.value || archiving.value || deletingClient.value,
      onClick: closeClientSheet
    }
  }
  return {
    label: t('client.addNote'),
    icon: 'i-lucide-notebook-pen',
    onClick: openNewComposer
  }
})
</script>

<template>
  <div class="contents">
    <CrmHeader
      :title="client?.name || t('client.fallbackTitle')"
      back
      @back="goBack"
    >
      <template #right>
        <UButton
          v-if="client"
          icon="i-lucide-more-horizontal"
          color="neutral"
          variant="ghost"
          size="lg"
          square
          class="rounded-xl"
          :aria-label="t('client.moreActions')"
          @click="openClientSheet"
        />
      </template>
    </CrmHeader>

    <div class="crm-screen">
      <div
        v-if="loading"
        class="flex items-center justify-center p-8 crm-muted"
      >
        {{ t("common.loading") }}
      </div>

      <div
        v-else-if="errorCode"
        class="crm-empty-state"
      >
        <p>
          {{ errorCode === "NOT_FOUND" ? t("client.notFound") : loadError }}
        </p>
        <UButton
          :to="'/clients'"
          :label="t('nav.clients')"
          color="neutral"
          variant="soft"
          size="sm"
          class="min-h-11 rounded-xl"
        />
      </div>

      <template v-else-if="client">
        <div class="crm-card crm-profile">
          <UAvatar
            :text="clientInitials(client.name)"
            :color="clientAvatarColor(client.id || client.name)"
            size="2xl"
            :ui="{ root: 'border-2 border-default shadow-sm' }"
          />

          <div class="crm-row-body">
            <span class="crm-profile-name">{{ client.name }}</span>
            <span
              v-if="profileMeta"
              class="crm-profile-meta"
            >{{
              profileMeta
            }}</span>
          </div>

          <UBadge
            :label="t(`stage.${client.stage}`)"
            color="success"
            variant="soft"
            size="sm"
            :ui="{ base: 'rounded-full px-1.5 py-0 text-[10px] font-bold' }"
          />
        </div>

        <div
          v-if="client.tags.length || client.archived"
          class="crm-chips crm-profile-tags"
        >
          <UBadge
            v-if="client.archived"
            :label="t('clients.archivedBadge')"
            color="warning"
            variant="soft"
            size="sm"
            :ui="{ base: 'rounded-full px-1.5 py-0 text-[10px] font-bold' }"
          />
          <UBadge
            v-for="tag in client.tags"
            :key="tag"
            :label="tag"
            color="neutral"
            variant="outline"
            size="sm"
            :ui="{ base: 'rounded-full px-2 py-0 text-[10px] font-semibold' }"
          />
        </div>

        <UButton
          block
          icon="i-lucide-notebook-pen"
          :label="t('client.quickNote')"
          color="neutral"
          variant="soft"
          size="lg"
          class="min-h-11 justify-start rounded-xl border border-dashed border-accented text-xs font-medium text-muted"
          @click="openNewComposer"
        />

        <div class="crm-toolbar">
          <div class="crm-toolbar-title">
            {{ t("interactions.title") }}
            <span class="crm-toolbar-count">{{ countText }}</span>
          </div>
          <UButton
            icon="i-lucide-search"
            color="neutral"
            variant="ghost"
            size="lg"
            square
            class="rounded-xl"
            :aria-label="
              timelineSearchOpen
                ? t('client.searchHide')
                : t('client.searchToggle')
            "
            :aria-expanded="timelineSearchOpen"
            @click="toggleTimelineSearch"
          />
        </div>

        <UInput
          v-if="timelineSearchOpen"
          ref="timelineSearchInput"
          v-model="timelineQuery"
          type="search"
          size="md"
          icon="i-lucide-search"
          autocomplete="off"
          class="w-full"
          :placeholder="t('client.searchPlaceholder')"
          :aria-label="t('client.searchLabel')"
          :ui="{
            base: 'min-h-11 rounded-xl bg-elevated text-sm',
            leading: 'text-muted'
          }"
        >
          <template #trailing>
            <UButton
              v-if="timelineQuery"
              icon="i-lucide-x"
              color="neutral"
              variant="ghost"
              size="xs"
              square
              class="rounded-lg"
              :aria-label="t('client.clearSearch')"
              @click="clearTimelineSearch"
            />
          </template>
        </UInput>

        <div
          class="crm-chips"
          role="group"
          :aria-label="t('client.filterLabel')"
        >
          <UButton
            v-for="item in timelineFilters"
            :key="item.value"
            type="button"
            :label="t(item.labelKey)"
            :color="timelineFilter === item.value ? 'primary' : 'neutral'"
            variant="soft"
            size="sm"
            class="min-h-11 rounded-full px-3 text-[11.5px] font-semibold"
            :aria-pressed="timelineFilter === item.value"
            @click="setTimelineFilter(item.value)"
          />
        </div>

        <div
          v-if="!interactions.length"
          class="crm-empty-state"
        >
          <h3>{{ t("interactions.emptyTitle") }}</h3>
          <p>{{ t("interactions.emptyText2") }}</p>
          <UButton
            :label="t('interactions.emptyCta')"
            color="primary"
            variant="soft"
            size="sm"
            class="min-h-11 rounded-xl font-semibold"
            @click="openNewComposer"
          />
        </div>

        <div
          v-else-if="!filteredInteractions.length"
          class="crm-empty-state"
        >
          <h3>{{ t("interactions.noResultsTitle") }}</h3>
          <p>{{ t("interactions.noResultsText") }}</p>
          <UButton
            :label="t('interactions.resetFilters')"
            color="neutral"
            variant="soft"
            size="sm"
            class="min-h-11 rounded-xl font-semibold"
            @click="resetTimelineFilters"
          />
        </div>

        <InteractionTimeline
          v-else
          :interactions="filteredInteractions"
          :timezone="timezone"
          :last-added-id="lastAddedId"
          @action="openActions"
        />

        <UButton
          block
          color="primary"
          variant="soft"
          size="lg"
          class="min-h-14 justify-between rounded-2xl px-3 py-2.5 text-left"
          :ui="{ label: 'flex-1' }"
          @click="openNextAction"
        >
          <span class="flex flex-col gap-0.5 text-left">
            <span class="crm-next-action-label block">
              {{ t("client.nextAction") }}
            </span>
            <span class="crm-next-action-value">{{ nextActionText }}</span>
          </span>
          <template #trailing>
            <UIcon
              name="i-lucide-clock"
              class="size-4 shrink-0"
              aria-hidden="true"
            />
          </template>
        </UButton>

        <ComposerSheet
          ref="composerRef"
          :open="showComposer"
          :mode="composerMode"
          :client-id="id"
          :client-name="client.name"
          :initial="editingInteraction"
          :pending="interactionSaving"
          :server-error="interactionError"
          @close="closeComposer"
          @can-save="onComposerCanSave"
          @submit="onInteractionSubmit"
        />

        <CrmSheet
          :open="showActions"
          :labelled-by="actionsTitleId"
          @close="closeActions"
        >
          <div class="crm-sheet-handle" />
          <template v-if="actionsFor">
            <div class="crm-row-between">
              <div>
                <h2
                  :id="actionsTitleId"
                  class="crm-sheet-title"
                >
                  {{ t(`type.${actionsFor.type}`) }}
                </h2>
                <div class="crm-sheet-sub">
                  {{
                    formatLongDate(
                      new Date(actionsFor.occurredAt),
                      timezone,
                      language
                    )
                  }}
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
                @click="closeActions"
              />
            </div>

            <p class="crm-sheet-preview">
              {{ truncate(actionsFor.text, 180) }}
            </p>

            <div class="crm-action-list">
              <UButton
                icon="i-lucide-pencil"
                :label="t('actions.edit')"
                color="neutral"
                variant="ghost"
                size="lg"
                block
                class="min-h-12 justify-start rounded-xl px-2.5 text-[13px] font-medium"
                @click="editFromActions"
              />
              <UButton
                icon="i-lucide-copy"
                :label="t('actions.copy')"
                color="neutral"
                variant="ghost"
                size="lg"
                block
                class="min-h-12 justify-start rounded-xl px-2.5 text-[13px] font-medium"
                @click="copyFromActions"
              />
              <UButton
                icon="i-lucide-trash-2"
                :label="t('actions.delete')"
                color="error"
                variant="ghost"
                size="lg"
                block
                class="min-h-12 justify-start rounded-xl px-2.5 text-[13px] font-medium"
                @click="askDelete"
              />
            </div>
          </template>
        </CrmSheet>

        <CrmSheet
          :open="showConfirmDelete"
          role="alertdialog"
          :busy="interactionDeleting"
          :labelled-by="confirmTitleId"
          @close="cancelDelete"
        >
          <div class="crm-sheet-handle" />
          <div class="crm-confirm-body">
            <div
              class="crm-confirm-icon"
              aria-hidden="true"
            >
              <UIcon
                name="i-lucide-trash-2"
                class="size-5"
              />
            </div>
            <h2
              :id="confirmTitleId"
              class="crm-sheet-title"
            >
              {{ t("actions.deleteTitle") }}
            </h2>
            <p class="crm-sheet-preview">
              {{
                t("actions.deleteText", {
                  text: truncate(confirmDeleteTarget?.text || "", 80)
                })
              }}
            </p>
            <div class="crm-confirm-actions">
              <UButton
                :label="t('common.cancel')"
                color="neutral"
                variant="soft"
                size="lg"
                block
                class="min-h-11 rounded-xl font-semibold"
                :disabled="interactionDeleting"
                @click="cancelDelete"
              />
              <UButton
                :label="t('actions.delete')"
                color="error"
                variant="solid"
                size="lg"
                block
                class="min-h-11 rounded-xl font-semibold"
                :loading="interactionDeleting"
                :disabled="interactionDeleting"
                @click="confirmDelete"
              />
            </div>
          </div>
        </CrmSheet>

        <ReminderSheet
          ref="reminderSheetRef"
          :open="showReminderSheet"
          :initial="editingReminder"
          :client-id="id"
          :client-name="client.name"
          :pending="reminderSaving"
          :server-error="reminderError"
          @close="closeReminderSheet"
          @submit="onReminderSubmit"
        />

        <CrmSheet
          :open="showClientSheet"
          :busy="clientSaving || archiving || deletingClient"
          :labelled-by="clientSheetTitleId"
          @close="closeClientSheet"
        >
          <div class="crm-sheet-handle" />
          <div class="crm-row-between">
            <div>
              <h2
                :id="clientSheetTitleId"
                class="crm-sheet-title"
              >
                {{ t("client.profileModalTitle") }}
              </h2>
              <div class="crm-sheet-sub">
                {{ t("client.profileSheetSub") }}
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
              :disabled="clientSaving || archiving || deletingClient"
              @click="closeClientSheet"
            />
          </div>

          <ClientForm
            ref="clientFormRef"
            hide-submit
            :initial="initialForm"
            :pending="clientSaving"
            @submit="onSaveClient"
          />

          <div class="crm-divider" />

          <div class="crm-action-list">
            <UButton
              :icon="
                client.archived
                  ? 'i-lucide-archive-restore'
                  : 'i-lucide-archive'
              "
              :label="
                client.archived ? t('client.restore') : t('client.archive')
              "
              color="neutral"
              variant="ghost"
              size="lg"
              block
              class="min-h-12 justify-start rounded-xl px-2.5 text-[13px] font-medium"
              :loading="archiving"
              :disabled="archiving || deletingClient"
              @click="toggleArchive"
            />
            <UButton
              icon="i-lucide-trash-2"
              :label="t('client.delete')"
              color="error"
              variant="ghost"
              size="lg"
              block
              class="min-h-12 justify-start rounded-xl px-2.5 text-[13px] font-medium"
              :loading="deletingClient"
              :disabled="deletingClient || archiving"
              @click="deleteClient"
            />
          </div>
        </CrmSheet>

        <NativeActionBar
          :main="mainAction"
          :secondary="secondaryAction"
        />
      </template>
    </div>
  </div>
</template>
