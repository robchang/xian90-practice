import { readFileSync } from 'node:fs'
import { describe, expect, test } from 'vitest'
import {
  alignPinyinToChars,
  splitPinyinSyllables,
  spokenPinyin,
} from './speechPinyin'

function hanPinyin(chinese: string, pinyinText?: string) {
  return alignPinyinToChars(chinese, pinyinText)
    .filter((u) => /[\u4e00-\u9fff]/.test(u.char))
    .map((u) => `${u.char}:${u.pinyin}`)
}

describe('splitPinyinSyllables', () => {
  test('splits concatenated words and apostrophes', () => {
    expect(splitPinyinSyllables("Yīnwèi tā xīnlǐ xiǎng de, bú shì zìjǐ")).toEqual([
      'Yīn', 'wèi', 'tā', 'xīn', 'lǐ', 'xiǎng', 'de', 'bú', 'shì', 'zì', 'jǐ',
    ])
    expect(splitPinyinSyllables("Xī'ān Shìbiàn")).toEqual(['Xī', 'ān', 'Shì', 'biàn'])
    expect(splitPinyinSyllables("Shí'èr yuè")).toEqual(['Shí', 'èr', 'yuè'])
    expect(splitPinyinSyllables("zhǔbànfāng")).toEqual(['zhǔ', 'bàn', 'fāng'])
    expect(splitPinyinSyllables('kàngRì')).toEqual(['kàng', 'Rì'])
    expect(splitPinyinSyllables('fādòngle')).toEqual(['fā', 'dòng', 'le'])
    expect(splitPinyinSyllables("shēn'ài")).toEqual(['shēn', 'ài'])
    expect(splitPinyinSyllables('Xuéliáng')).toEqual(['Xué', 'liáng'])
  })
})

describe('alignPinyinToChars', () => {
  test('places spoken tones for 不 and 一 above the right characters', () => {
    const line = '因为他心里想的，不是自己，而是国家和同胞。'
    const py = 'Yīnwèi tā xīnlǐ xiǎng de, bú shì zìjǐ, ér shì guójiā hé tóngbāo.'
    const map = Object.fromEntries(
      alignPinyinToChars(line, py).filter((u) => u.pinyin).map((u) => [u.char, u.pinyin]),
    )
    expect(map['不']).toBe('bú')
    expect(map['是']).toBe('shì')
    expect(map['因']).toBe('Yīn')
    expect(map['为']).toBe('wèi')
    expect(map['，']).toBeUndefined()
    expect(alignPinyinToChars(line, py).find((u) => u.char === '，')?.pinyin).toBe('')
    expect(alignPinyinToChars(line, py).find((u) => u.char === '。')?.pinyin).toBe('')

    expect(hanPinyin('一致抗日', 'yízhì kàng Rì')).toEqual(['一:yí', '致:zhì', '抗:kàng', '日:Rì'])
    expect(hanPinyin('一直', 'yìzhí')).toEqual(['一:yì', '直:zhí'])
    expect(hanPinyin('一岁', 'yí suì')).toEqual(['一:yí', '岁:suì'])
    expect(hanPinyin('不能', 'bù néng')).toEqual(['不:bù', '能:néng'])
    expect(hanPinyin('下一代', 'xià yí dài')).toEqual(['下:xià', '一:yí', '代:dài'])
  })

  test('falls back to pinyin-pro when the given pinyin cannot be aligned', () => {
    const units = alignPinyinToChars('不是自己', '???')
    expect(units.map((u) => u.pinyin)).toEqual(['bú', 'shì', 'zì', 'jǐ'])
    const annotated = alignPinyinToChars('一致', 'yízhì [dict. yīzhì]')
    expect(annotated.map((u) => `${u.char}:${u.pinyin}`)).toEqual(['一:yí', '致:zhì'])
  })

  test('uses pinyin-pro spoken sandhi when no pinyin string is given', () => {
    expect(hanPinyin('不怕死')).toEqual(['不:bú', '怕:pà', '死:sǐ'])
    expect(spokenPinyin('不怕死')).toMatch(/bú/i)
  })

  test('aligns every official speech line 1-to-1 with its syllables', () => {
    const lines = JSON.parse(readFileSync('public/data/speech.json', 'utf8')) as {
      chinese: string
      pinyin: string
    }[]
    for (const line of lines) {
      const units = alignPinyinToChars(line.chinese, line.pinyin)
      const han = units.filter((u) => /[\u4e00-\u9fff]/.test(u.char))
      expect(han.every((u) => u.pinyin), line.chinese).toBe(true)
      expect(splitPinyinSyllables(line.pinyin)?.length, line.pinyin).toBe(han.length)
    }
  })
})
