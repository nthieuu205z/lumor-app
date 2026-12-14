// @vitest-environment jsdom

import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import DichVuVaKy from './DichVuVaKy'

declare global {
  var IS_REACT_ACT_ENVIRONMENT: boolean | undefined
}

const json = (body: unknown) => new Response(JSON.stringify(body), { status: 200, headers: { 'Content-Type': 'application/json' } })

describe('DichVuVaKy', () => {
  let root: Root
  let container: HTMLDivElement
  const calls: { url: string; method?: string; body?: string }[] = []

  beforeEach(() => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true
    container = document.createElement('div')
    document.body.appendChild(container)
    calls.length = 0
    vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input)
      calls.push({ url, method: init?.method, body: init?.body as string | undefined })
      if (init?.method === 'POST') return json({ id: 8 })
      if (url.startsWith('/api/dich-vu/1/')) return json([])
      if (url === '/api/toa-nha') return json([{ id: 3, ten: 'An Nhiên' }])
      if (url === '/api/toa-nha/3/dich-vu') return json([
        { id: 1, toaNhaId: 3, ten: 'Điện sinh hoạt', cachTinh: 'THEO_CHI_SO', cheDoGia: 'BAC_THANG', donVi: 'kWh', laDien: true, dangSuDung: true },
        { id: 2, toaNhaId: 3, ten: 'Internet Wifi', cachTinh: 'CO_DINH', cheDoGia: 'CO_DINH', donVi: 'Phòng', laDien: false, dangSuDung: false },
      ])

      if (url === '/api/dich-vu/2/bang-gia') return json([{ id: 5, donGia: '100000', ngayHieuLuc: '2026-01-01', dangApDung: true }])
      if (url === '/api/dich-vu/2/bac-thang') return json([])
      throw new Error(`Unexpected fetch: ${url}`)
    }))
  })

  afterEach(async () => {
    await act(async () => root.unmount())
    container.remove()
    vi.unstubAllGlobals()
  })

  async function mount() {
    await act(async () => { root = createRoot(container); root.render(<DichVuVaKy token="t" />) })
    await vi.waitFor(() => expect(container.textContent).toContain('Internet Wifi'))
  }

  it('chỉ tải danh sách dịch vụ khi mở màn, không hiện form hoặc tải kỳ tính tiền', async () => {
    await mount()
    const text = container.textContent ?? ''
    expect(text).toContain('Điện sinh hoạt')
    expect(text).toContain('Theo chỉ số')
    expect(text).toContain('Bậc thang')
    expect(text).toContain('Ngừng sử dụng')
    expect(text).not.toContain('Mở tháng tính tiền')
    expect(container.querySelector('form, dialog')).toBeNull()
    expect(calls.some(({ url }) => url.includes('/ky-thanh-toan'))).toBe(false)
    expect(calls.every((c) => !c.method || c.method === 'GET')).toBe(true)
  })

  it('chỉ mở form khi bấm Thêm dịch vụ và bỏ bản nháp khi huỷ', async () => {
    await mount()
    const them = Array.from(container.querySelectorAll('button')).find((b) => b.textContent === 'Thêm dịch vụ')!
    await act(async () => { them.click() })
    const dialog = container.querySelector('dialog[open]')!
    const ten = dialog.querySelector<HTMLInputElement>('input[required]:not([type])')!
    expect(ten.value).toBe('')
    await act(async () => { Array.from(dialog.querySelectorAll('button')).find((b) => b.textContent === 'Internet')!.click() })
    expect(ten.value).toBe('Internet Wifi')
    await act(async () => { dialog.querySelector<HTMLButtonElement>('button[aria-label="Đóng"]')!.click() })
    expect(container.querySelector('dialog')).toBeNull()
    await act(async () => { them.click() })
    expect(container.querySelector<HTMLInputElement>('dialog input[required]:not([type])')?.value).toBe('')
    expect(calls.every((c) => !c.method || c.method === 'GET')).toBe(true)
  })

  it.each([['3.250,50 ₫', 'bac-thang', 'giaBanLeBinhQuan', '3250.50'], ['300.000 đ', 'bang-gia', 'donGia', '300000']])('lưu %s đúng giá chuẩn', async (value, path, key, expected) => {
    await mount()
    const tiered = path === 'bac-thang'
    const edit = [...container.querySelectorAll('button')].filter((b) => b.textContent?.includes('Sửa dịch vụ và giá'))[tiered ? 0 : 1]
    await act(async () => edit.click())
    const form = [...container.querySelectorAll('form')].find((f) => f.textContent?.includes('Lưu phiên bản giá'))!
    const amount = form.querySelectorAll('input')[1]
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(amount, value)
      amount.dispatchEvent(new Event('input', { bubbles: true }))
    })
    if (tiered) expect(form.querySelectorAll('input[type="number"]')).toHaveLength(3)
    await act(async () => { form.querySelector<HTMLButtonElement>('button[type=submit]')!.click() })
    const post = calls.find((c) => c.method === 'POST')
    expect(post?.url).toBe(`/api/dich-vu/${tiered ? 1 : 2}/${path}`)
    expect(JSON.parse(post!.body!)[key]).toBe(expected)
  })

  it('bấm "Sửa dịch vụ và giá" nạp form sửa và bảng giá đang áp dụng', async () => {
    await mount()
    const nut = Array.from(container.querySelectorAll('button')).filter((b) => b.textContent?.includes('Sửa dịch vụ và giá'))[1]
    await act(async () => { nut.click() })
    await vi.waitFor(() => expect(container.textContent).toContain('Đang áp dụng'))
    expect(container.textContent).toContain('Sửa dịch vụ')
    expect(container.textContent).toContain('100000 đồng')
    expect(container.querySelector<HTMLInputElement>('dialog[open] input[required]:not([type])')?.value).toBe('Internet Wifi')
  })
})
