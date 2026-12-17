// Meeting-modus: een lopende meeting en de laatste afgeronde meetings, bewaard in localStorage.

const STORAGE_KEY = 'ai-meetings'

let initialized = false

export function useMeeting() {
  const active = useState<Meeting | null>('meeting-active', () => null)
  const past = useState<Meeting[]>('meeting-past', () => [])
  // Net afgerond: het rapport hiervan wordt getoond
  const lastReport = useState<Meeting | null>('meeting-report', () => null)

  const trophies = useAchievements()

  if (import.meta.client && !initialized) {
    initialized = true
    try {
      const saved = sanitizeMeetings(JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null'))
      active.value = saved.active
      past.value = saved.past
    } catch {
      // Kapotte opslag: gewoon leeg beginnen
    }
    watch([active, past], ([a, p]) => localStorage.setItem(STORAGE_KEY, JSON.stringify({ active: a, past: p })), {
      deep: true
    })
  }

  function start(name: string) {
    if (active.value) return
    active.value = newMeeting(name)
    lastReport.value = null
  }

  function stop() {
    const m = active.value
    if (!m) return null
    const done: Meeting = { ...m, end: Date.now() }
    active.value = null
    past.value = [done, ...past.value].slice(0, MAX_PAST_MEETINGS)
    lastReport.value = done
    trophies.flag('meeting')
    if (!done.events.length && meetingDuration(done) >= CLEAN_MEETING_MS) trophies.flag('cleanMeeting')
    return done
  }

  function record(topicId: string) {
    if (active.value) active.value = addMeetingEvent(active.value, topicId)
  }

  function unrecord(topicId: string) {
    if (active.value) active.value = removeMeetingEvent(active.value, topicId)
  }

  function noteBingo() {
    if (active.value) active.value = { ...active.value, bingos: active.value.bingos + 1 }
  }

  function remove(id: string) {
    past.value = past.value.filter(m => m.id !== id)
    if (lastReport.value?.id === id) lastReport.value = null
  }

  return { active, past, lastReport, start, stop, record, unrecord, noteBingo, remove }
}
