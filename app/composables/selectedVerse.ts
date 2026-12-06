import type { InjectionKey, Ref } from 'vue'

/** The verse tapped on a Mushaf page; its words take the same colour a mouse hover gives */
export const SELECTED_VERSE_KEY: InjectionKey<Readonly<Ref<string | null>>> = Symbol('selectedVerse')

/** Set by a Mushaf page so its words take their Hafazan block colours; other word lists stay plain */
export const HIFZ_PAGE_KEY: InjectionKey<boolean> = Symbol('hifzPage')
