/** IndexNow ownership proof: /{key}.txt answers with the key itself; with no key set nothing is served */
export default defineEventHandler((event) => {
  const key = useRuntimeConfig(event).indexnowKey
  if (!key || getRequestURL(event).pathname !== `/${key}.txt`) return
  setResponseHeader(event, 'content-type', 'text/plain; charset=utf-8')
  return key
})
