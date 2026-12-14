<script setup lang="ts">
import type { TabsItem } from '@nuxt/ui'

const props = defineProps<{
  active: 'clients' | 'today'
}>()

const { t } = useI18n()
const router = useRouter()

const items = computed<TabsItem[]>(() => [
  {
    label: t('nav.clients'),
    icon: 'i-lucide-users',
    value: 'clients'
  },
  {
    label: t('nav.today'),
    icon: 'i-lucide-calendar-clock',
    value: 'today'
  }
])

const onUpdate = (value: string | number) => {
  if (value === props.active) return
  void router.push(value === 'today' ? '/today' : '/clients')
}
</script>

<template>
  <UTabs
    :items="items"
    :model-value="props.active"
    :content="false"
    size="sm"
    color="neutral"
    class="w-full"
    :aria-label="t('nav.sections')"
    :ui="{
      root: 'gap-0',
      list: 'w-full rounded-xl bg-elevated p-0.5',
      indicator: 'hidden',
      trigger:
        'min-h-10 rounded-lg text-xs font-semibold text-muted data-[state=active]:bg-default data-[state=active]:text-highlighted data-[state=active]:shadow-sm',
      leadingIcon: 'size-4'
    }"
    @update:model-value="onUpdate"
  />
</template>
