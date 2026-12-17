// Geluidseffecten, helemaal zelf opgewekt met de Web Audio API: geen bestanden nodig.
// Staat standaard uit; aan te zetten in de balk onderaan of bij Instellingen.

export type SoundName = 'count' | 'mic' | 'undo' | 'curse' | 'trophy' | 'bingo'

let sharedCtx: AudioContext | null = null
let sharedMaster: GainNode | null = null

function audio() {
  if (!sharedCtx) {
    sharedCtx = new AudioContext()
    sharedMaster = sharedCtx.createGain()
    sharedMaster.connect(sharedCtx.destination)
  }
  // Browsers starten audio pas na een klik; daarna gewoon hervatten
  if (sharedCtx.state === 'suspended') void sharedCtx.resume()
  return { ctx: sharedCtx, master: sharedMaster! }
}

interface Note {
  freq: number
  start: number // seconden vanaf nu
  length: number
  type?: OscillatorType
  gain?: number
  slideTo?: number // toonhoogte aan het eind
  vibrato?: number // Hz
}

function play(notes: Note[], volume: number, lowpass?: number) {
  const { ctx, master } = audio()
  master.gain.value = volume
  const now = ctx.currentTime + 0.01
  let out: AudioNode = master
  if (lowpass) {
    const filter = ctx.createBiquadFilter()
    filter.type = 'lowpass'
    filter.frequency.value = lowpass
    filter.connect(master)
    out = filter
  }
  for (const n of notes) {
    const t0 = now + n.start
    const t1 = t0 + n.length
    const osc = ctx.createOscillator()
    const env = ctx.createGain()
    osc.type = n.type ?? 'sine'
    osc.frequency.setValueAtTime(n.freq, t0)
    if (n.slideTo) osc.frequency.exponentialRampToValueAtTime(n.slideTo, t1)
    if (n.vibrato) {
      const lfo = ctx.createOscillator()
      const depth = ctx.createGain()
      lfo.frequency.value = n.vibrato
      depth.gain.value = n.freq * 0.03
      lfo.connect(depth).connect(osc.frequency)
      lfo.start(t0)
      lfo.stop(t1)
    }
    // Korte aanzet en uitsterven, anders klikt het
    const peak = n.gain ?? 0.3
    env.gain.setValueAtTime(0.0001, t0)
    env.gain.exponentialRampToValueAtTime(peak, t0 + 0.012)
    env.gain.exponentialRampToValueAtTime(0.0001, t1)
    osc.connect(env).connect(out)
    osc.start(t0)
    osc.stop(t1 + 0.02)
  }
}

const sounds: Record<SoundName, { notes: Note[]; lowpass?: number }> = {
  // Kort "blip" omhoog
  count: { notes: [{ freq: 660, slideTo: 990, start: 0, length: 0.09, type: 'square', gain: 0.12 }] },
  // Belletje: grondtoon met boventoon
  mic: {
    notes: [
      { freq: 1318, start: 0, length: 0.6, gain: 0.25 },
      { freq: 2637, start: 0, length: 0.35, gain: 0.08 }
    ]
  },
  // Blip omlaag
  undo: { notes: [{ freq: 520, slideTo: 300, start: 0, length: 0.12, type: 'triangle', gain: 0.2 }] },
  // Treurige trombone: wah wah wah waaaah
  curse: {
    lowpass: 1400,
    notes: [
      { freq: 392, start: 0, length: 0.32, type: 'sawtooth', gain: 0.22 },
      { freq: 370, start: 0.36, length: 0.32, type: 'sawtooth', gain: 0.22 },
      { freq: 349, start: 0.72, length: 0.32, type: 'sawtooth', gain: 0.22 },
      { freq: 330, slideTo: 311, start: 1.08, length: 1.1, type: 'sawtooth', gain: 0.24, vibrato: 6 }
    ]
  },
  // Akkoordje omhoog
  trophy: {
    notes: [523, 659, 784, 1047].map((freq, i) => ({
      freq,
      start: i * 0.08,
      length: 0.5 + (i === 3 ? 0.4 : 0),
      type: 'triangle' as const,
      gain: 0.18
    }))
  },
  // Toeter: drie stoten met een vol akkoord
  bingo: {
    lowpass: 2600,
    notes: [0, 0.22, 0.44].flatMap((start, i) =>
      [440, 554, 659].map(freq => ({
        freq: freq * (i === 2 ? 1 : 0.99),
        start,
        length: i === 2 ? 0.7 : 0.17,
        type: 'sawtooth' as const,
        gain: 0.12
      }))
    )
  }
}

export function useSound() {
  const { settings } = useSettings()

  function playSound(name: SoundName, force = false) {
    if (!import.meta.client || (!settings.value.behavior.sound && !force)) return
    try {
      play(sounds[name].notes, settings.value.behavior.volume, sounds[name].lowpass)
    } catch {
      // Geen audio beschikbaar: dan maar stil
    }
  }

  const enabled = computed({
    get: () => settings.value.behavior.sound,
    set: (on: boolean) => {
      settings.value.behavior.sound = on
      if (on) playSound('count', true)
    }
  })

  return { play: playSound, enabled }
}
