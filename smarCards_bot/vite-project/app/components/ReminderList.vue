<script setup lang="ts">
import type { Reminder } from '~/types/crm'
import {
  clientAvatarColor,
  clientInitials
} from '~/utils/client'
import { formatReminderTime, isOverdue } from '~/utils/reminder'

const props = withDefaults(
  defineProps<{
    reminders: Reminder[]
    timezone?: string
    emptyText?: string
  }>(),
  {
    timezone: 'UTC',
    emptyText: ''
  }
)

const emit = defineEmits<{
  complete: [reminder: Reminder]
  snooze: [reminder: Reminder, preset: '1d' | '3d' | '1w']
  edit: [reminder: Reminder]
  delete: [reminder: Reminder]
}>()

const { t } = useI18n()

const KIND_ICONS: Record<string, string> = {
  call: 'i-lucide-phone',
  message: 'i-lucide-message-square',
  meeting: 'i-lucide-calendar',
  other: 'i-lucide-bell'
}

const kindIcon = (reminder: Reminder) =>
  KIND_ICONS[reminder.kind] || 'i-lucide-bell'

const overdue = (reminder: Reminder) => isOverdue(reminder)

const reminderName = (reminder: Reminder) =>
  reminder.clientName || reminder.title || '?'
</script>

<template>
  <div
    v-if="!props.reminders.length"
    class="crm-empty-state"
  >
    <p>{{ props.emptyText || t("reminder.empty") }}</p>
  </div>

  <div
    v-else
    class="crm-card crm-list"
  >
    <div
      v-for="reminder in props.reminders"
      :key="reminder.id"
      class="crm-reminder-block"
    >
      <NuxtLink
        :to="`/clients/${reminder.clientId}`"
        class="crm-client-row"
      >
        <UAvatar
          :text="clientInitials(reminderName(reminder))"
          :color="clientAvatarColor(reminder.clientId || reminderName(reminder))"
          size="xl"
          :ui="{ root: 'border-2 border-default shadow-sm' }"
        />
        <span class="crm-row-body">
          <span class="crm-row-name">{{ reminder.title }}</span>
          <span class="crm-row-preview">
            <UIcon
              :name="kindIcon(reminder)"
              class="inline size-3.5 align-[-2px]"
              aria-hidden="true"
            />
            <template v-if="reminder.clientName">
              {{ reminder.clientName }} ·
            </template>
            {{ formatReminderTime(reminder.dueAt, props.timezone) }}
            · {{ t(`reminder.kind.${reminder.kind}`) }}
          </span>
          <span
            v-if="overdue(reminder) || reminder.clientArchived"
            class="crm-row-badges"
          >
            <UBadge
              v-if="overdue(reminder)"
              :label="t('reminder.overdue')"
              color="error"
              variant="soft"
              size="sm"
              :ui="{ base: 'rounded-full px-1.5 py-0 text-[10px] font-bold' }"
            />
            <UBadge
              v-if="reminder.clientArchived"
              :label="t('clients.archivedBadge')"
              color="warning"
              variant="soft"
              size="sm"
              :ui="{ base: 'rounded-full px-1.5 py-0 text-[10px] font-bold' }"
            />
          </span>
        </span>
        <span class="crm-row-meta">
          <span class="crm-tiny crm-muted">{{
            formatReminderTime(reminder.dueAt, props.timezone)
          }}</span>
        </span>
      </NuxtLink>

      <div
        class="crm-chips crm-reminder-actions"
        role="group"
        :aria-label="t('reminder.actions')"
      >
        <UButton
          :label="t('reminder.done')"
          color="primary"
          variant="soft"
          size="xs"
          class="min-h-9 rounded-full px-3 text-[11px] font-semibold"
          @click="emit('complete', reminder)"
        />
        <UButton
          :label="t('reminder.snooze3dAction')"
          color="neutral"
          variant="soft"
          size="xs"
          class="min-h-9 rounded-full px-3 text-[11px] font-semibold"
          @click="emit('snooze', reminder, '3d')"
        />
        <UButton
          :label="t('reminder.edit')"
          color="neutral"
          variant="soft"
          size="xs"
          class="min-h-9 rounded-full px-3 text-[11px] font-semibold"
          @click="emit('edit', reminder)"
        />
        <UButton
          :label="t('reminder.delete')"
          color="error"
          variant="ghost"
          size="xs"
          class="min-h-9 rounded-full px-3 text-[11px] font-semibold"
          @click="emit('delete', reminder)"
        />
      </div>
    </div>
  </div>
</template>
