<script setup lang="ts">
const { t } = useI18n()

onMounted(() => {
  void navigateTo('/clients', { replace: true })
})
</script>

<template>
  <div class="flex items-center justify-center p-8 text-sm text-muted">
    {{ t("common.loading") }}
  </div>
</template>
