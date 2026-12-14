<script setup lang="ts">
const props = withDefaults(
  defineProps<{
    title: string
    back?: boolean
    backLabel?: string
  }>(),
  {
    back: false,
    backLabel: ''
  }
)

const emit = defineEmits<{
  back: []
}>()

const { t } = useI18n()
</script>

<template>
  <header class="crm-header">
    <div class="crm-header-inner">
      <div class="crm-header-left">
        <UButton
          v-if="props.back"
          icon="i-lucide-arrow-left"
          color="neutral"
          variant="ghost"
          size="lg"
          square
          class="rounded-xl"
          :aria-label="props.backLabel || t('common.back')"
          @click="emit('back')"
        />
      </div>
      <div class="crm-header-title">
        {{ props.title }}
      </div>
      <div class="crm-header-right">
        <slot name="right" />
      </div>
    </div>
  </header>
</template>
