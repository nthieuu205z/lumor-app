// @vitest-environment jsdom
import { act, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { expect, it, vi } from 'vitest'
import { NhapTien } from './NhapTien'

it('keeps Vietnamese display, canonical value, caret and invalid drafts separate', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  const host = document.createElement('div')
  document.body.append(host)
  const root = createRoot(host)
  function Fixture() {
    const [value, setValue] = useState('300.00')
    return <><NhapTien aria-label="Tiền" value={value} onValueChange={setValue} decimal min={0} max={1000000} /><output>{value}</output></>
  }
  try {
    await act(async () => root.render(<Fixture />))
    const input = host.querySelector('input')!
    input.focus()
    const check = (display: string, canonical: string, valid = true) => {
      expect(input.value).toBe(display)
      expect(host.querySelector('output')!.textContent).toBe(canonical)
      expect(input.checkValidity()).toBe(valid)
    }
    const edit = (value: string, caret = value.length, inputType = 'insertFromPaste', data?: string) => act(async () => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, value)
      input.setSelectionRange(caret, caret)
      input.dispatchEvent(new InputEvent('input', { bubbles: true, inputType, data }))
    })
    check('300,00', '300.00')
    await edit('300000', 6, 'insertText', '0')
    check('300.000', '300000')
    await edit('3900.000', 2, 'insertText', '9')
    check('3.900.000', '3900000', false)
    expect(input.selectionStart).toBe(3)
    await edit('300.000 đ'); check('300.000', '300000')
    await edit('300000', 3, 'deleteContentBackward'); check('30.000', '30000')
    expect(input.selectionStart).toBe(2)
    await edit('3.250,50 ₫'); check('3.250,50', '3250.50')
    for (const invalid of ['12.34.567', '300.00', '3e5', '1x', '3.250,501', '3.250,,5', '₫ 1']) {
      await edit(invalid); check(invalid, '3250.50', false)
      expect(input.getAttribute('aria-invalid')).toBe('true')
    }
    await edit(''); check('', '')
    await edit('0'); check('0', '0')
    await edit('1.000.000'); check('1.000.000', '1000000')
    await edit('1.000.000,01'); check('1.000.000,01', '1000000.01', false)
  } finally {
    await act(async () => root.unmount()); host.remove(); vi.unstubAllGlobals()
  }
})
