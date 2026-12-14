import { useId, useLayoutEffect, useRef, useState, type ChangeEvent, type InputHTMLAttributes } from 'react'
import { dinhDangTien } from '../core/format'
import { Input } from './Field'
import './NhapTien.css'

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, 'type' | 'value' | 'defaultValue' | 'onChange' | 'step'> & {
  value: string
  onValueChange: (value: string) => void
  decimal?: boolean
}

const canonical = /^\d+(?:\.\d{1,2})?$/
const message = 'Nhập số tiền hợp lệ bằng đồng.'
const maxVnd = 9999999999999.99 // NUMERIC(15,2) của các giá trị tiền trong API
const ungroup = (value: string) => value.replaceAll('.', '')

function display(value: string, decimal: boolean) {
  if (!canonical.test(value)) return value
  const [whole, fraction] = value.split('.')
  return `${dinhDangTien(whole)}${fraction === undefined || (!decimal && /^0+$/.test(fraction)) ? '' : `,${fraction}`}`
}

function parse(raw: string, decimal: boolean) {
  if (raw === '') return ''
  const match = /^(\d+|\d{1,3}(?:\.\d{3})+)(?:,(\d{1,2}))?(?:\s*[đ₫])?$/.exec(raw.trim())
  if (!match || (!decimal && match[2] !== undefined)) return null
  return `${ungroup(match[1]).replace(/^0+(?=\d)/, '')}${match[2] === undefined ? '' : `.${match[2]}`}`
}

export function kiemTraNhapTien(scope: ParentNode | null) {
  return scope?.querySelector<HTMLInputElement>('input[data-tien-invalid]')?.reportValidity() ?? true
}

export function NhapTien({ value, onValueChange, decimal = false, min, max, style, disabled, required, ...props }: Props) {
  const input = useRef<HTMLInputElement>(null)
  const errorId = useId()
  const [draft, setDraft] = useState<{ base: string; raw: string } | null>(null)
  const caret = useRef<number | null>(null)
  const invalidDraft = draft?.base === value ? draft : null
  const shown = invalidDraft?.raw ?? display(value, decimal)
  const amount = Number(value)
  const upper = Math.min(maxVnd, Number(max ?? maxVnd))
  const error = disabled ? null
    : invalidDraft || (value !== '' && (!canonical.test(value) || (!decimal && /\.\d*[1-9]/.test(value)) || !Number.isFinite(amount))) ? message
    : value !== '' && ((min != null && amount < Number(min)) || amount > upper) ? 'Số tiền nằm ngoài giới hạn cho ô này.' : null

  useLayoutEffect(() => {
    if (draft && !invalidDraft) setDraft(null)
    const element = input.current
    if (!element) return
    element.setCustomValidity(error ?? '')
    if (caret.current !== null) {
      if (element === document.activeElement) element.setSelectionRange(caret.current, caret.current)
      caret.current = null
    }
  })

  function change(event: ChangeEvent<HTMLInputElement>) {
    const element = event.currentTarget
    const native = event.nativeEvent as InputEvent
    let raw = element.value
    let end = element.selectionStart ?? raw.length
    if (!invalidDraft && (native.inputType?.startsWith('delete') || (native.inputType === 'insertText' && /^[\d,]$/.test(native.data ?? '')))) {
      end = ungroup(raw.slice(0, end)).length
      raw = ungroup(raw)
      // Backspacing over an automatic separator deletes the neighboring digit instead.
      if (native.inputType?.startsWith('delete') && element.value.length === shown.length - 1 && raw === ungroup(shown)) {
        const index = native.inputType === 'deleteContentBackward' ? end - 1 : end
        if (/\d/.test(raw[index] ?? '')) {
          raw = raw.slice(0, index) + raw.slice(index + 1)
          end = index
        }
      }
    }
    const parsed = parse(raw, decimal)
    if (parsed === null) {
      setDraft({ base: value, raw: element.value })
      return
    }
    const next = display(parsed, decimal)
    const remaining = ungroup(raw.slice(end)).replace(/\s*[đ₫]\s*$/, '').trimEnd().length
    let position = next.length
    for (let n = remaining; position > 0 && n > 0;) {
      if (next[--position] !== '.') n--
    }
    if (position > 0 && next[position - 1] === '.' && native.inputType?.startsWith('delete')) position--
    caret.current = position
    setDraft(null)
    onValueChange(parsed)
    // The parent can bail out when the canonical value didn't change.
    if (element.value !== next) element.value = next
    element.setSelectionRange(position, position)
  }

  return <span className="nhap-tien">
    <span className="nhap-tien-o">
      <Input {...props} ref={input} type="text" inputMode={decimal ? 'decimal' : 'numeric'} style={{ ...style, paddingInlineEnd: '2rem' }} disabled={disabled} required={required}
        value={shown} onChange={change} data-tien-invalid={error || (!disabled && required && value === '') ? '' : undefined}
        aria-invalid={error ? true : props['aria-invalid']} aria-describedby={[props['aria-describedby'], error ? errorId : null].filter(Boolean).join(' ') || undefined} />
      <span className="nhap-tien-don-vi" aria-hidden="true">đ</span>
    </span>
    {error ? <span className="error-text" id={errorId} role="alert">{error}</span> : null}
  </span>
}
