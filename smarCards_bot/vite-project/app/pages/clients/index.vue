<script setup lang="ts">
import type { ClientListItem, ClientListResult } from '~/types/crm'
import type { NativeAction } from '~/types/tma'
import { isSameLocalDay } from '~/utils/datetime'

type ListFilter = 'all' | 'today' | 'overdue' | 'nocontact'

type SearchInputExposed = { inputRef?: HTMLInputElement | null }

const { t, errorText } = useI18n()
const { call } = useServerlessApi()
const { workspace } = useWorkspace()
const { hapticSelection } = useTelegram()
const router = useRouter()

const clients = ref<ClientListItem[]>([])
const total = ref(0)
const truncated = ref(false)
const loading = ref(false)
const errorCode = ref('')
const query = ref('')
const listFilter = ref<ListFilter>('all')
const searchInput = ref<SearchInputExposed | null>(null)

const timezone = computed(() => workspace.value?.settings.timezone || 'UTC')

const filters: Array<{ value: ListFilter, labelKey: string }> = [
  { value: 'all', labelKey: 'clients.filter.all' },
  { value: 'today', labelKey: 'clients.filter.today' },
  { value: 'overdue', labelKey: 'clients.filter.overdue' },
  { value: 'nocontact', labelKey: 'clients.filter.nocontact' }
]

const isOverdue = (client: ClientListItem) => {
  const reminder = client.nextReminder
  if (!reminder) return false
  const due = new Date(reminder.dueAt)
  if (Number.isNaN(due.getTime())) return false
  return due.getTime() < Date.now()
}

const isToday = (client: ClientListItem) => {
  const reminder = client.nextReminder
  if (!reminder) return false
  const due = new Date(reminder.dueAt)
  if (Number.isNaN(due.getTime())) return false
  if (due.getTime() < Date.now()) return false
  return isSameLocalDay(due, new Date(), timezone.value)
}

const isNoContact = (client: ClientListItem) => {
  const last = client.lastInteraction
  if (!last) return true
  const at = new Date(last.occurredAt)
  if (Number.isNaN(at.getTime())) return true
  return Date.now() - at.getTime() > 14 * 24 * 60 * 60 * 1000
}

const filteredClients = computed(() => {
  const q = query.value.trim().toLowerCase()
  return clients.value.filter((client) => {
    if (listFilter.value === 'today' && !isToday(client)) return false
    if (listFilter.value === 'overdue' && !isOverdue(client)) return false
    if (listFilter.value === 'nocontact' && !isNoContact(client)) return false
    if (!q) return true
    const last = client.lastInteraction
    const haystack = [
      client.name,
      client.tgUsername ?? '',
      client.phone ?? '',
      client.source ?? '',
      t(`stage.${client.stage}`),
      ...client.tags,
      last ? `${t(`type.${last.type}`)} ${last.text}` : ''
    ]
      .join(' ')
      .toLowerCase()
    return haystack.includes(q)
  })
})

const hasActiveFilters = computed(
  () => Boolean(query.value.trim()) || listFilter.value !== 'all'
)

const mainAction = computed<NativeAction>(() => ({
  label: t('clients.new'),
  icon: 'i-lucide-plus',
  onClick: () => router.push('/clients/new')
}))

const setListFilter = (value: ListFilter) => {
  if (listFilter.value === value) return
  listFilter.value = value
  hapticSelection()
}

const resetFilters = () => {
  query.value = ''
  listFilter.value = 'all'
  void nextTick(() => searchInput.value?.inputRef?.focus())
}

const clearQuery = () => {
  query.value = ''
  void nextTick(() => searchInput.value?.inputRef?.focus())
}

const load = async () => {
  loading.value = true
  errorCode.value = ''
  try {
    const result = await call<ClientListResult>('listClients', {
      view: 'all'
    })
    clients.value = result.clients
    total.value = result.total
    truncated.value = result.truncated
  } catch (err) {
    errorCode.value = (err as { code?: string }).code || 'INTERNAL'
    clients.value = []
    total.value = 0
    truncated.value = false
  } finally {
    loading.value = false
  }
}

onMounted(load)
</script>

<template>
  <div class="contents">
    <CrmHeader :title="t('nav.clients')">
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
      <CrmRootTabs active="clients" />

      <UInput
        ref="searchInput"
        v-model="query"
        type="search"
        size="md"
        icon="i-lucide-search"
        autocomplete="off"
        class="w-full"
        :placeholder="t('clients.searchPlaceholder')"
        :aria-label="t('clients.searchLabel')"
        :ui="{
          base: 'min-h-11 rounded-xl bg-elevated text-sm',
          leading: 'text-muted'
        }"
      >
        <template #trailing>
          <UButton
            v-if="query"
            icon="i-lucide-x"
            color="neutral"
            variant="ghost"
            size="xs"
            square
            class="rounded-lg"
            :aria-label="t('client.clearSearch')"
            @click="clearQuery"
          />
        </template>
      </UInput>

      <div
        class="crm-chips"
        role="group"
        :aria-label="t('clients.filterLabel')"
      >
        <UButton
          v-for="item in filters"
          :key="item.value"
          type="button"
          :label="t(item.labelKey)"
          :color="listFilter === item.value ? 'primary' : 'neutral'"
          :variant="listFilter === item.value ? 'soft' : 'soft'"
          size="sm"
          class="min-h-11 rounded-full px-3 text-[11.5px] font-semibold"
          :aria-pressed="listFilter === item.value"
          @click="setListFilter(item.value)"
        />
      </div>

      <div
        v-if="loading"
        class="flex items-center justify-center p-8 text-sm text-muted"
      >
        {{ t("common.loading") }}
      </div>

      <div
        v-else-if="errorCode"
        class="crm-empty-state"
      >
        <p>{{ errorText(errorCode) }}</p>
        <UButton
          :label="t('common.retry')"
          color="neutral"
          variant="soft"
          size="sm"
          class="min-h-11 rounded-xl"
          @click="load"
        />
      </div>

      <template v-else>
        <UAlert
          v-if="truncated"
          color="info"
          variant="subtle"
          :description="t('clients.truncated', { count: clients.length, total })"
        />

        <div
          v-if="!filteredClients.length"
          class="crm-empty-state"
        >
          <h3>
            {{
              hasActiveFilters
                ? t("clients.noMatchesTitle")
                : t("clients.emptyTitle")
            }}
          </h3>
          <p>
            <template v-if="query.trim()">
              {{ t("clients.noMatchesText", { query: query.trim() }) }}
            </template>
            <template v-else-if="listFilter !== 'all'">
              {{ t("clients.noFilterMatchesText") }}
            </template>
            <template v-else>
              {{ t("clients.emptyText") }}
            </template>
          </p>
          <UButton
            v-if="hasActiveFilters"
            variant="link"
            color="primary"
            size="sm"
            class="px-0"
            :label="t('clients.resetFilters')"
            @click="resetFilters"
          />
        </div>

        <ClientList
          v-else
          :clients="filteredClients"
          :timezone="timezone"
        />
      </template>

      <NativeActionBar :main="mainAction" />
    </div>
  </div>
</template>
