<template>
  <div>
    <NuxtRouteAnnouncer />
    <NuxtLayout>
      <NuxtPage />
    </NuxtLayout>
    <ClientOnly>
      <UpdateBar />
      <SignInToast />
      <LazySearchOverlay v-if="searchMounted" />
    </ClientOnly>
  </div>
</template>

<script setup lang="ts">
// Mounted here, not in a layout, so layout-less pages like the Mushaf reader get it too;
// mounted on first open so it adds nothing to the server render or the first load
const searchOverlay = useSearchOverlay()
const searchMounted = ref(false)
watch(searchOverlay.open, (open) => {
  if (open) searchMounted.value = true
})

useHead({
  htmlAttrs: {
    lang: 'th',
    dir: 'ltr',
  },
})

useSchemaOrg([
  defineWebSite({
    name: 'อัลกุรอานแปลไทย',
  }),
])
</script>
