import { alignPinyinToChars, isHanChar } from '../speechPinyin'

interface RubyTextProps {
  chinese: string
  pinyin?: string
  className?: string
  showPinyin?: boolean
  unknownChars?: Iterable<string>
  showAllPinyin?: boolean
  'data-testid'?: string
}

export default function RubyText({
  chinese,
  pinyin,
  className = '',
  showPinyin = true,
  unknownChars,
  showAllPinyin = true,
  'data-testid': testId,
}: RubyTextProps) {
  const units = alignPinyinToChars(chinese, pinyin)
  const unknown = unknownChars ? new Set(unknownChars) : null

  return (
    <span className={`ruby-line${className ? ` ${className}` : ''}`} data-testid={testId ?? 'ruby-line'} lang="zh-CN">
      {units.map((unit, i) => {
        if (!isHanChar(unit.char)) {
          return (
            <ruby key={i} className="ruby-unit ruby-punct">
              <span className="ruby-han">{unit.char}</span>
              <rt className="ruby-py" aria-hidden="true">{'\u00a0'}</rt>
            </ruby>
          )
        }
        const show = showPinyin && (unknown ? showAllPinyin || unknown.has(unit.char) : true)
        return (
          <ruby key={i} className="ruby-unit">
            <span className="ruby-han">{unit.char}</span>
            <rt className="ruby-py">{show ? unit.pinyin : '\u00a0'}</rt>
          </ruby>
        )
      })}
    </span>
  )
}
