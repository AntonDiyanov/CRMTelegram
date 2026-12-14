<script setup lang="ts">
import type { Interaction, InteractionType } from '~/types/crm'
import { dayKey, formatClock, formatDayLabel } from '~/utils/datetime'

const props = withDefaults(
  defineProps<{
    interactions: Interaction[]
    timezone?: string
    lastAddedId?: string | null
  }>(),
  {
    timezone: 'UTC',
    lastAddedId: null
  }
)

const emit = defineEmits<{
  action: [interaction: Interaction]
}>()

const { t, language } = useI18n()

const rootRef = ref<HTMLElement | null>(null)
const expanded = ref<Set<string>>(new Set())

const TYPE_ICONS: Record<InteractionType, string> = {
  note: 'i-lucide-notebook-pen',
  call: 'i-lucide-phone',
  message: 'i-lucide-message-square',
  meeting: 'i-lucide-calendar'
}

const tz = computed(() => props.timezone || 'UTC')

const typeIcon = (type: InteractionType) =>
  TYPE_ICONS[type] ?? 'i-lucide-circle'

const time = (iso: string) => {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  return formatClock(date, tz.value, language.value)
}

const isLong = (item: Interaction) => item.text.length > 180

const isClamped = (item: Interaction) =>
  isLong(item) && !expanded.value.has(item.id)

const toggleExpand = async (id: string) => {
  const next = new Set(expanded.value)
  if (next.has(id)) next.delete(id)
  else next.add(id)
  expanded.value = next
  await nextTick()
  const button = rootRef.value?.querySelector<HTMLElement>(
    `[data-expand-id="${id}"]`
  )
  button?.focus()
}

const groups = computed(() => {
  const sorted = [...props.interactions].sort(
    (a, b) =>
      new Date(b.occurredAt).getTime() - new Date(a.occurredAt).getTime()
  )
  const map = new Map<
    string,
    { key: string, label: string, items: Interaction[] }
  >()
  for (const item of sorted) {
    const date = new Date(item.occurredAt)
    if (Number.isNaN(date.getTime())) continue
    const key = dayKey(date, tz.value)
    const group = map.get(key)
    if (group) {
      group.items.push(item)
    } else {
      map.set(key, {
        key,
        label: formatDayLabel(
          date,
          tz.value,
          language.value,
          t('dashboard.today'),
          t('timeline.yesterday')
        ),
        items: [item]
      })
    }
  }
  return Array.from(map.values())
})
</script>

<template>
  <div
    ref="rootRef"
    class="crm-timeline-groups"
  >
    <section
      v-for="group in groups"
      :key="group.key"
      class="crm-day-group"
    >
      <div class="crm-day-label">
        {{ group.label }}
      </div>

      <div class="crm-timeline">
        <article
          v-for="item in group.items"
          :key="item.id"
          class="crm-bubble"
          :class="[
            item.type === 'note' ? 'crm-bubble-right' : 'crm-bubble-left',
            { 'crm-bubble-just-added': props.lastAddedId === item.id }
          ]"
          :data-id="item.id"
        >
          <div class="crm-bubble-head">
            <span class="crm-bubble-type">
              <UIcon
                :name="typeIcon(item.type)"
                class="size-3.5"
                aria-hidden="true"
              />
              {{ t(`type.${item.type}`) }}
            </span>
            <UButton
              icon="i-lucide-more-horizontal"
              color="neutral"
              variant="ghost"
              size="sm"
              square
              class="-my-2 -mr-2 size-11 rounded-xl"
              :aria-label="
                t('interactions.actionsLabel', { type: t(`type.${item.type}`) })
              "
              @click="emit('action', item)"
            />
          </div>

          <p
            class="crm-bubble-text"
            :class="{ 'crm-bubble-text-clamped': isClamped(item) }"
          >
            {{ item.text }}
          </p>

          <UButton
            v-if="isLong(item)"
            type="button"
            variant="link"
            color="primary"
            size="xs"
            class="justify-start px-0"
            :data-expand-id="item.id"
            :label="
              expanded.has(item.id)
                ? t('common.collapse')
                : t('common.showMore')
            "
            @click="toggleExpand(item.id)"
          />

          <span class="crm-bubble-time">
            {{ time(item.occurredAt) }}
          </span>
        </article>
      </div>
    </section>
  </div>
</template>
