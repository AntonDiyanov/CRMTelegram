<script setup lang="ts">
const props = withDefaults(
  defineProps<{
    open: boolean
    labelledBy?: string
    role?: 'dialog' | 'alertdialog'
    busy?: boolean
    closeOnScrim?: boolean
  }>(),
  {
    labelledBy: '',
    role: 'dialog',
    busy: false,
    closeOnScrim: true
  }
)

const emit = defineEmits<{
  close: []
}>()

const requestClose = () => {
  if (props.busy || !props.closeOnScrim) return
  emit('close')
}

const contentProps = computed(
  () =>
    ({
      'role': props.role,
      'aria-modal': true,
      ...(props.labelledBy ? { 'aria-labelledby': props.labelledBy } : {})
    }) as unknown as { onOpenAutoFocus?: (event: Event) => void }
)
</script>

<template>
  <USlideover
    :open="props.open"
    side="bottom"
    :dismissible="props.closeOnScrim && !props.busy"
    :close="false"
    :content="contentProps"
    :ui="{
      overlay: 'fixed inset-0 z-50 bg-inverted/45 dark:bg-black/60',
      content:
        'crm-sheet-panel fixed inset-x-0 z-50 mx-auto flex w-full max-w-[520px] flex-col rounded-t-[20px] border-t border-default bg-default shadow-2xl focus:outline-none sm:ring-0',
      body: 'flex-1 overflow-y-auto px-3.5 pb-3.5 pt-2'
    }"
    @update:open="
      (value) => {
        if (!value) requestClose();
      }
    "
  >
    <template #body>
      <div class="flex flex-col gap-2.5">
        <slot />
      </div>
    </template>
  </USlideover>
</template>
