// Instellingen die de gebruiker in de app kan aanpassen: opslag in localStorage en wijzigingen.
// Vorm, standaardwaarden en controle staan in utils/settings.ts.

const STORAGE_KEY = 'ai-settings'
let initialized = false

export function useSettings() {
  const settings = useState<Settings>('ai-settings', defaultSettings)

  if (import.meta.client && !initialized) {
    initialized = true
    try {
      settings.value = sanitizeSettings(JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}'))
    } catch {
      settings.value = defaultSettings()
    }
    watch(settings, v => localStorage.setItem(STORAGE_KEY, JSON.stringify(v)), { deep: true })
  }

  // Alles samengevoegd met de standaardwaarden: dit gebruikt de rest van de app
  const resolved = computed(() => {
    const s = settings.value
    return {
      topics: s.topics.map(t => resolveTopic(t, s.customCurses)),
      intensity: { ...defaultIntensity, ...s.intensity },
      appearance: { ...defaultAppearance, ...s.appearance }
    }
  })

  const topicConfig = (id: string) => settings.value.topics.find(t => t.id === id)

  // ----- Onderwerpen beheren -----

  function addTopic(name: string): string | null {
    const clean = name.trim().slice(0, 40)
    if (!clean || settings.value.topics.length >= MAX_TOPICS) return null
    const id = `t-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`
    settings.value.topics.push({ id, name: clean, texts: {}, curses: {} })
    return id
  }

  function removeTopic(id: string) {
    if (settings.value.topics.length <= 1) return
    settings.value.topics = settings.value.topics.filter(t => t.id !== id)
  }

  function moveTopic(id: string, direction: -1 | 1) {
    const list = [...settings.value.topics]
    const i = list.findIndex(t => t.id === id)
    const j = i + direction
    if (i < 0 || j < 0 || j >= list.length) return
    ;[list[i], list[j]] = [list[j]!, list[i]!]
    settings.value.topics = list
  }

  function setTopicName(id: string, name: string) {
    const t = topicConfig(id)
    if (!t) return
    const clean = name.slice(0, 40)
    const builtIn = builtInTopics.find(b => b.id === id)
    if (builtIn && (!clean.trim() || clean === builtIn.name)) delete t.name
    else if (clean.trim()) t.name = clean
  }

  function setTopicIcon(id: string, icon: string) {
    const t = topicConfig(id)
    if (!t || !topicIcons.includes(icon)) return
    if (icon === topicDefaults(t).icon) delete t.icon
    else t.icon = icon
  }

  function setTopicEmoji(id: string, text: string) {
    const t = topicConfig(id)
    if (!t) return
    const emoji = splitEmoji(text)
    if (!emoji.length || sameList(emoji, topicDefaults(t).emoji)) delete t.emoji
    else t.emoji = emoji
  }

  // Terug naar de standaard; een eigen onderwerp houdt zijn naam
  function resetTopic(id: string) {
    const t = topicConfig(id)
    if (!t) return
    const builtIn = builtInTopics.some(b => b.id === id)
    const fresh: TopicConfig = { id, texts: {}, curses: {} }
    if (!builtIn) fresh.name = t.name
    settings.value.topics = settings.value.topics.map(x => (x.id === id ? fresh : x))
  }

  // Alle onderwerpen terug naar AI, Product owner, Backlog
  function resetTopics() {
    settings.value.topics = defaultTopicConfigs()
  }

  // ----- Microfoonwoorden per onderwerp -----

  function setWords(id: string, words: string[]) {
    const t = topicConfig(id)
    if (!t) return
    const clean = cleanWords(words)
    if (sameList(clean, topicDefaults(t).words)) delete t.words
    else t.words = clean
  }

  function addWord(id: string, word: string) {
    const t = topicConfig(id)
    const w = normalizeTranscript(word).slice(0, SETTINGS_LIMITS.text)
    if (!t || !w) return
    const current = t.words ?? topicDefaults(t).words
    if (!current.includes(w) && current.length < SETTINGS_LIMITS.words) setWords(id, [...current, w])
  }

  function removeWord(id: string, word: string) {
    const t = topicConfig(id)
    if (!t) return
    setWords(
      id,
      (t.words ?? topicDefaults(t).words).filter(w => w !== word)
    )
  }

  function resetWords(id: string) {
    const t = topicConfig(id)
    if (t) delete t.words
  }

  // ----- Vloeken per onderwerp -----

  function setCurse(id: string, key: string, patch: CurseOverride) {
    const t = topicConfig(id)
    if (!t) return
    const current = { ...t.curses[key], ...patch }
    const base = curseCatalog(settings.value.customCurses).find(c => c.key === key)
    if (!base) return
    // Terug naar standaard? Dan de override opruimen
    if (current.at === base.at) delete current.at
    if (current.enabled === true) delete current.enabled
    const next = { ...t.curses }
    if (Object.keys(current).length) next[key] = current
    else delete next[key]
    t.curses = next
  }

  function resetCurses(id: string) {
    const t = topicConfig(id)
    if (t) t.curses = {}
  }

  // ----- Eigen vloeken -----

  function addCustomCurse(): string | null {
    if (settings.value.customCurses.length >= MAX_CUSTOM_CURSES) return null
    const c = newCustomCurse()
    settings.value.customCurses.push(c)
    return c.id
  }

  function duplicateCustomCurse(id: string): string | null {
    const src = settings.value.customCurses.find(c => c.id === id)
    if (!src || settings.value.customCurses.length >= MAX_CUSTOM_CURSES) return null
    const copy: CustomCurse = {
      ...structuredClone(toRaw(src)),
      id: newCustomCurse().id,
      name: `${src.name} (kopie)`.slice(0, 40)
    }
    settings.value.customCurses.push(copy)
    return copy.id
  }

  // Ook de drempels/aan-uit per onderwerp opruimen
  function removeCustomCurse(id: string) {
    settings.value.customCurses = settings.value.customCurses.filter(c => c.id !== id)
    for (const t of settings.value.topics) {
      if (t.curses[id]) {
        const next = { ...t.curses }
        delete next[id]
        t.curses = next
      }
    }
  }

  function addEffect(curseId: string, type: EffectType) {
    const c = settings.value.customCurses.find(x => x.id === curseId)
    if (c && c.effects.length < MAX_EFFECTS) c.effects.push(newEffect(type))
  }

  function removeEffect(curseId: string, index: number) {
    const c = settings.value.customCurses.find(x => x.id === curseId)
    if (c) c.effects.splice(index, 1)
  }

  // ----- Teksten per onderwerp -----

  // Leeg of gelijk aan de standaard = terug naar standaard
  function setText(id: string, key: TextStringKey, value: string) {
    const t = topicConfig(id)
    if (!t) return
    const v = value.slice(0, SETTINGS_LIMITS.text)
    const texts = { ...t.texts }
    if (!v.trim() || v === topicDefaults(t).texts[key]) delete texts[key]
    else texts[key] = v
    t.texts = texts
  }

  function setTextList(id: string, key: TextListKey, value: string[]) {
    const t = topicConfig(id)
    if (!t) return
    const v = value
      .map(x => x.trim().slice(0, SETTINGS_LIMITS.text))
      .filter(Boolean)
      .slice(0, SETTINGS_LIMITS.list)
    const texts = { ...t.texts }
    if (!v.length || sameList(v, topicDefaults(t).texts[key])) delete texts[key]
    else texts[key] = v
    t.texts = texts
  }

  function resetTexts(id: string) {
    const t = topicConfig(id)
    if (t) t.texts = {}
  }

  // ----- Globaal -----

  function setIntensity(key: keyof Intensity, value: number) {
    const { min, max } = intensityLimits[key]
    const intensity = { ...settings.value.intensity }
    if (value === defaultIntensity[key]) delete intensity[key]
    else intensity[key] = clampNumber(value, min, max)
    settings.value.intensity = intensity
  }

  function setAppearance<K extends keyof Appearance>(key: K, value: Appearance[K]) {
    const appearance = { ...settings.value.appearance }
    if (value === defaultAppearance[key]) delete appearance[key]
    else appearance[key] = value
    settings.value.appearance = appearance
  }

  const resetIntensity = () => {
    settings.value.intensity = {}
  }
  const resetAppearance = () => {
    settings.value.appearance = {}
  }
  const resetMic = () => {
    settings.value.mic = defaultSettings().mic
  }
  const resetAll = () => {
    settings.value = defaultSettings()
  }

  function replaceAll(raw: unknown) {
    settings.value = sanitizeSettings(raw)
  }

  return {
    settings,
    resolved,
    addTopic,
    removeTopic,
    moveTopic,
    setTopicName,
    setTopicIcon,
    setTopicEmoji,
    resetTopic,
    resetTopics,
    setWords,
    addWord,
    removeWord,
    resetWords,
    setCurse,
    resetCurses,
    addCustomCurse,
    duplicateCustomCurse,
    removeCustomCurse,
    addEffect,
    removeEffect,
    setText,
    setTextList,
    resetTexts,
    setIntensity,
    setAppearance,
    resetIntensity,
    resetAppearance,
    resetMic,
    resetAll,
    replaceAll
  }
}
