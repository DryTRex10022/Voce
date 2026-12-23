'use client'
import { createContext, useContext, useMemo } from 'react'
import { at, type Profile } from '@/lib/studio'
import translations from './translations.json'
export type Locale = NonNullable<Profile['locale']>
export const Language = createContext<Locale>('en')
export function formatter(locale: Locale) {
  const dict: Record<string, string[]> = translations
  function tr(key: string) {
    if (locale === 'en' || !Object.hasOwn(dict, key)) return key
    return dict[key][locale === 'ru' ? 0 : 1] || key
  }
  const fmt = (d: string, opts: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short' }) =>
    at(d).toLocaleDateString(locale === 'en' ? 'en-GB' : locale, { timeZone: 'UTC', ...opts })
  const fullDay = (d: string) => fmt(d, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
  const shortDay = (d: string) => fmt(d, { weekday: 'short' })
  const count = (n: number, singular: string, plural: string) =>
    locale === 'ru'
      ? n + ' ' + tr(plural + '.' + new Intl.PluralRules(locale).select(n))
      : n + ' ' + tr(n === 1 ? singular : plural)
  const duration = (m: number) => {
    const h = Math.floor(m / 60),
      r = m % 60
    return [
      h ? h + (locale === 'ru' ? ' ч' : locale === 'de' ? ' Std.' : 'h') : '',
      r || !h ? r + (locale === 'en' && h ? 'm' : ' ' + tr('min')) : '',
    ]
      .filter(Boolean)
      .join(' ')
  }
  return { duration, tr, fmt, fullDay, shortDay, count, locale }
}
export function useText() {
  const locale = useContext(Language)
  return useMemo(() => formatter(locale), [locale])
}
