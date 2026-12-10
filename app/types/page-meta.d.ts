declare module '#app' {
  interface PageMeta {
    bottomNav?: boolean
    /** The page draws its own sticky header, so the layout's AppHeader is skipped */
    readerHeader?: boolean
  }
}

export {}
