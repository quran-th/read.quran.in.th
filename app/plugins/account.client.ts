import { useAccountStore } from '~/stores/accountStore'

// Asks quran-learn whose lists to show once the page has hydrated; libraryStore follows the answer
export default defineNuxtPlugin(() => {
  const account = useAccountStore()
  onNuxtReady(() => account.init())
})
