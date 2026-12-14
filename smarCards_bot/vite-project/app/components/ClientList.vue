<script setup lang="ts">
import type { ClientListItem } from '~/types/crm'
import { clientAvatarColor, clientInitials } from '~/utils/client'
import { formatClock, formatShortDate, isSameLocalDay } from '~/utils/datetime'

const props = withDefaults(
  defineProps<{
    clients: ClientListItem[]
    timezone?: string
  }>(),
  {
    timezone: 'UTC'
  }
)

const { t, language } = useI18n()

const tz = computed(() => props.timezone || 'UTC')

const preview = (client: ClientListItem) => {
  const last = client.lastInteraction
  if (last) return `${t(`type.${last.type}`)}: ${last.text}`
  return (
    client.phone
    || (client.tgUsername ? `@${client.tgUsername}` : '')
    || client.source
    || t('clients.noPreview')
  )
}

const stageColor = (client: ClientListItem) =>
  client.stage === 'contact' || client.stage === 'won' ? 'success' : 'neutral'

const dueMeta = (client: ClientListItem): { kind: string, label: string } => {
  const now = new Date()
  const reminder = client.nextReminder
  if (reminder) {
    const due = new Date(reminder.dueAt)
    if (!Number.isNaN(due.getTime())) {
      if (due.getTime() < now.getTime()) {
        const days = Math.max(
          1,
          Math.floor((now.getTime() - due.getTime()) / (24 * 60 * 60 * 1000))
        )
        return {
          kind: 'overdue',
          label: t('clients.overdueDays', { days })
        }
      }
      if (isSameLocalDay(due, now, tz.value)) {
        return {
          kind: 'normal',
          label: formatClock(due, tz.value, language.value)
        }
      }
      return {
        kind: 'normal',
        label: formatShortDate(due, tz.value, language.value)
      }
    }
  }
  const last = client.lastInteraction
  if (last) {
    const at = new Date(last.occurredAt)
    if (!Number.isNaN(at.getTime())) {
      if (isSameLocalDay(at, now, tz.value)) {
        return {
          kind: 'normal',
          label: formatClock(at, tz.value, language.value)
        }
      }
      return {
        kind: 'normal',
        label: formatShortDate(at, tz.value, language.value)
      }
    }
  }
  const updated = new Date(client.updatedAt)
  return {
    kind: 'normal',
    label: Number.isNaN(updated.getTime())
      ? ''
      : formatShortDate(updated, tz.value, language.value)
  }
}
</script>

<template>
  <div class="crm-card crm-list">
    <NuxtLink
      v-for="client in props.clients"
      :key="client.id"
      :to="`/clients/${client.id}`"
      class="crm-client-row"
    >
      <UAvatar
        :text="clientInitials(client.name)"
        :color="clientAvatarColor(client.id || client.name)"
        size="xl"
        :ui="{ root: 'border-2 border-default shadow-sm' }"
      />

      <span class="crm-row-body">
        <span class="crm-row-name crm-ellipsis">{{ client.name }}</span>
        <span class="crm-row-preview">{{ preview(client) }}</span>
        <span class="crm-row-badges">
          <UBadge
            :label="t(`stage.${client.stage}`)"
            :color="stageColor(client)"
            variant="soft"
            size="sm"
            :ui="{ base: 'rounded-full px-1.5 py-0 text-[10px] font-bold' }"
          />
          <UBadge
            v-if="client.archived"
            :label="t('clients.archivedBadge')"
            color="warning"
            variant="soft"
            size="sm"
            :ui="{ base: 'rounded-full px-1.5 py-0 text-[10px] font-bold' }"
          />
        </span>
      </span>

      <span class="crm-row-meta">
        <UBadge
          v-if="dueMeta(client).kind === 'overdue'"
          :label="dueMeta(client).label"
          color="error"
          variant="soft"
          size="sm"
          :ui="{ base: 'rounded-full px-1.5 py-0 text-[10px] font-bold' }"
        />
        <span
          v-else
          class="crm-tiny crm-muted"
        >{{
          dueMeta(client).label
        }}</span>
      </span>
    </NuxtLink>
  </div>
</template>
