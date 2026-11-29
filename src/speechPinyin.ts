import { pinyin } from 'pinyin-pro'

const HAN = /[\u4e00-\u9fff]/
const TONE_TO_BARE: Record<string, string> = {
  ā: 'a', á: 'a', ǎ: 'a', à: 'a',
  ē: 'e', é: 'e', ě: 'e', è: 'e', ê: 'e',
  ī: 'i', í: 'i', ǐ: 'i', ì: 'i',
  ō: 'o', ó: 'o', ǒ: 'o', ò: 'o',
  ū: 'u', ú: 'u', ǔ: 'u', ù: 'u',
  ǖ: 'v', ǘ: 'v', ǚ: 'v', ǜ: 'v',
  ü: 'v', Ü: 'v',
}

const INITIALS = ['zh', 'ch', 'sh', 'b', 'p', 'm', 'f', 'd', 't', 'n', 'l', 'g', 'k', 'h', 'j', 'q', 'x', 'r', 'z', 'c', 's', 'y', 'w']

/** Longest-first pinyin finals, including ü written as v or u after j/q/x/y. */
const FINALS = [
  'uang', 'ueng', 'iong', 'iang', 'üan', 'van',
  'iao', 'ian', 'uai', 'uan', 'ing', 'ong', 'ang', 'eng',
  'üe', 'ue', 'ün', 'vn',
  'ai', 'ao', 'an', 'ou', 'ei', 'en', 'er',
  'ia', 'ie', 'iu', 'in', 'ua', 'uo', 'ui', 'un', 've',
  'a', 'o', 'e', 'i', 'u', 'v', 'ü',
]

export function isHanChar(ch: string): boolean {
  return HAN.test(ch)
}

function barePinyin(s: string): string {
  let out = ''
  for (const ch of s) {
    const lower = ch.toLowerCase()
    out += TONE_TO_BARE[lower] ?? TONE_TO_BARE[ch] ?? lower
  }
  return out
}

function longestSyllableBareLen(bare: string): number {
  let best = 0
  for (const initial of ['', ...INITIALS]) {
    if (!bare.startsWith(initial)) continue
    const rest = bare.slice(initial.length)
    for (const fin of FINALS) {
      if (rest.startsWith(fin)) {
        const len = initial.length + fin.length
        if (len > best) best = len
      }
    }
  }
  return best
}

/** Split one concatenated pinyin word (e.g. Yīnwèi, zhǔbànfāng) into syllables. */
export function splitConcatenatedPinyin(word: string): string[] | null {
  if (!word) return []
  const bare = barePinyin(word)
  if (bare.length !== word.length) return null
  const syllables: string[] = []
  let i = 0
  while (i < word.length) {
    const len = longestSyllableBareLen(bare.slice(i))
    if (len <= 0) return null
    syllables.push(word.slice(i, i + len))
    i += len
  }
  return syllables
}

/**
 * Split a pinyin phrase into syllables, keeping capitalization and tone marks.
 * Apostrophes and punctuation are separators, not syllables.
 */
export function splitPinyinSyllables(pinyinText: string): string[] | null {
  const cleaned = pinyinText.replace(/\[[^\]]*\]/g, ' ').replace(/\([^)]*\)/g, ' ')
  const chunks = cleaned.split(/[^A-Za-zÜüǖǘǚǜāáǎàēéěèêīíǐìōóǒòūúǔù]+/).filter(Boolean)
  const out: string[] = []
  for (const chunk of chunks) {
    const parts = splitConcatenatedPinyin(chunk)
    if (!parts) return null
    out.push(...parts)
  }
  return out
}

function spokenUnitsFromLib(chinese: string): CharPinyinUnit[] {
  const han = Array.from(chinese).filter((c) => isHanChar(c)).join('')
  const pys = han
    ? (pinyin(han, { toneType: 'symbol', type: 'array', toneSandhi: true }) as string[])
    : []
  let i = 0
  return Array.from(chinese).map((ch) => {
    if (isHanChar(ch)) {
      const py = pys[i] ?? ''
      i += 1
      return { char: ch, pinyin: py }
    }
    return { char: ch, pinyin: '' }
  })
}

/** Spoken-tone pinyin for display (sandhi for 一 / 不 applied). */
export function spokenPinyin(chinese: string): string {
  if (!chinese.trim()) return ''
  const raw = pinyin(chinese, {
    toneType: 'symbol',
    toneSandhi: true,
    nonZh: 'consecutive',
  }) as string
  return raw.replace(/\s+([，。！？、：；,.!?;:”’'"\)])/g, '$1').replace(/([，。！？、：；,.!?;:“‘'"\(])\s+/g, '$1 ')
}

export function citationPinyin(chinese: string): string {
  if (!chinese.trim()) return ''
  return pinyin(chinese, {
    toneType: 'symbol',
    toneSandhi: false,
  }) as string
}

export function withSpokenPinyin<T extends { chinese: string; pinyin?: string }>(line: T): T & { pinyin: string } {
  return { ...line, pinyin: spokenPinyin(line.chinese) }
}

export type CharPinyinUnit = { char: string; pinyin: string }

/**
 * Map each character of `chinese` to a pinyin syllable.
 * Prefers `pinyinText` when its syllables line up one-to-one with the Han
 * characters; otherwise falls back to pinyin-pro with spoken-tone sandhi.
 * Punctuation and other non-Han characters get an empty pinyin string.
 */
export function alignPinyinToChars(chinese: string, pinyinText?: string): CharPinyinUnit[] {
  const fallback = spokenUnitsFromLib(chinese)
  const hanCount = fallback.filter((u) => isHanChar(u.char)).length
  const trimmed = pinyinText?.trim()
  if (trimmed) {
    const syllables = splitPinyinSyllables(trimmed)
    if (syllables && syllables.length === hanCount) {
      let i = 0
      return Array.from(chinese).map((ch) => {
        if (isHanChar(ch)) {
          const py = syllables[i] ?? ''
          i += 1
          return { char: ch, pinyin: py }
        }
        return { char: ch, pinyin: '' }
      })
    }
  }
  return fallback
}

/** Per-character spoken pinyin for a line (sandhi applied to the whole line). */
export function charPinyinUnits(chinese: string, pinyinText?: string): CharPinyinUnit[] {
  return alignPinyinToChars(chinese, pinyinText)
}
