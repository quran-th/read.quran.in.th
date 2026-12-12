// The sitemap is a list for crawlers, not a page: Google still reads it as a sitemap but leaves it out of
// search results. Set here because @nuxtjs/robots drops `robots` route rules for this path at build time.
export default defineNitroPlugin((nitroApp) => {
  nitroApp.hooks.hook('beforeResponse', (event) => {
    if (event.path.split('?')[0] === '/sitemap.xml') setResponseHeader(event, 'x-robots-tag', 'noindex')
  })
})
