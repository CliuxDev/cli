// What both pages know: the days, their words, and the shape the hours are kept in.
export const DAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun']
export const KEY = 'hours'

export const WORDS = {
  en: {
    days: { mon: 'Monday', tue: 'Tuesday', wed: 'Wednesday', thu: 'Thursday', fri: 'Friday', sat: 'Saturday', sun: 'Sunday' },
    today: 'today',
    closed: 'Closed',
    empty: 'The opening hours are not here yet.',
    failed: 'The opening hours could not be loaded.',
  },
  tr: {
    days: { mon: 'Pazartesi', tue: 'Salı', wed: 'Çarşamba', thu: 'Perşembe', fri: 'Cuma', sat: 'Cumartesi', sun: 'Pazar' },
    today: 'bugün',
    closed: 'Kapalı',
    empty: 'Çalışma saatleri henüz girilmedi.',
    failed: 'Çalışma saatleri yüklenemedi.',
  },
}

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/

/** The stored hours, or null when there are none or they are not ours: { mon: { from, to } | null, … }. */
export function readHours(value) {
  if (value === null || typeof value !== 'object') return null
  const hours = {}
  for (const day of DAYS) {
    const one = value[day]
    hours[day] = one && TIME.test(one.from) && TIME.test(one.to) ? { from: one.from, to: one.to } : null
  }
  return hours
}
