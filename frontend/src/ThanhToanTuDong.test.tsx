// @vitest-environment jsdom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import ThanhToanTuDong from './ThanhToanTuDong'

declare global { var IS_REACT_ACT_ENVIRONMENT: boolean | undefined }
const json = (b: unknown, status = 200) => new Response(status === 204 ? null : JSON.stringify(b), { status, headers: { 'Content-Type': 'application/json' } })
const TRONG = { daCauHinh: false, cuoi4Client: null, cuoi4Api: null, cuoi4Checksum: null, tenTkNhan: null, cuoi4TkNhan: null, kiemTraLuc: null, webhookXacNhanLuc: null, mayChuSanSang: true }
const DA_LUU = { ...TRONG, daCauHinh: true, cuoi4Client: '1111', cuoi4Api: '2222', cuoi4Checksum: '3333', webhookUrl: 'https://lumor.id.vn/api/payos/webhook/abc' }
const KET_NOI = { ...DA_LUU, tenTkNhan: 'NGUYEN VAN A', cuoi4TkNhan: '8888', kiemTraLuc: '2026-12-12T03:02:00Z', webhookXacNhanLuc: '2026-12-12T03:02:10Z' }
const KHOA = { clientId: 'cid-SECRET-0001', apiKey: 'key-SECRET-0002', checksumKey: 'sum-SECRET-0003' }

let container: HTMLDivElement, root: Root, goi: Array<{ url: string; method: string; body: any }>
let tra: (url: string, method: string) => Response | undefined
let cauHinh: unknown
beforeEach(() => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true
  goi = []; tra = () => undefined; cauHinh = TRONG
  vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
    const method = init?.method ?? 'GET'
    goi.push({ url, method, body: init?.body ? JSON.parse(String(init.body)) : undefined })
    return tra(url, method) ?? (url === '/api/payos/cau-hinh' && method === 'GET' ? json(cauHinh) : json(null, 204))
  }))
  container = document.createElement('div'); document.body.append(container); root = createRoot(container)
})
afterEach(async () => { await act(async () => root.unmount()); container.remove(); vi.unstubAllGlobals() })

const mo = async () => { await act(async () => { root.render(<ThanhToanTuDong token="t" />) }); await vi.waitFor(() => expect(container.querySelector('[data-testid="thanh-toan-tu-dong"], .empty')).not.toBeNull()) }
const nut = (ten: string) => [...document.querySelectorAll('button')].find((b) => b.textContent?.trim() === ten) as HTMLButtonElement
const go = async (el: HTMLInputElement, v: string) => { await act(async () => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(el, v); el.dispatchEvent(new Event('input', { bubbles: true })) }) }
const o = (ten: string) => container.querySelector<HTMLInputElement>(`input[name="${ten}"]`)!
const dien = async () => { await go(o('payos-client-id'), KHOA.clientId); await go(o('payos-api-key'), KHOA.apiKey); await go(o('payos-checksum-key'), KHOA.checksumKey) }

describe('màn Thanh toán tự động (chỉ Chủ)', () => {
  it('chưa cấu hình: trạng thái rỗng, 3 ô password autocomplete=off, cảnh báo kênh riêng, hướng dẫn my.payos.vn; Lưu bị chặn tới khi đủ khoá', async () => {
    await mo()
    expect(container.textContent).toContain('Chưa cấu hình')
    expect(container.textContent).toContain('Nên tạo kênh payOS riêng cho Lumor')
    expect(container.textContent).toContain('Kiểm tra kết nối sẽ đặt webhook')
    expect(container.textContent).toContain('my.payos.vn')
    for (const n of ['payos-client-id', 'payos-api-key', 'payos-checksum-key']) { expect(o(n).type).toBe('password'); expect(o(n).getAttribute('autocomplete')).toBe('off') }
    expect(nut('Kiểm tra kết nối')).toBeUndefined()
    expect(nut('Lưu').getAttribute('aria-disabled')).toBe('true')
    await go(o('payos-client-id'), 'x')
    expect(nut('Lưu').getAttribute('aria-disabled')).toBe('true')
  })

  it('Lưu: PUT đúng 3 khoá, ô nhập bị xoá, khoá đầy đủ không còn trong DOM; trang chỉ có •••• + 4 ký tự cuối', async () => {
    await mo(); await dien()
    cauHinh = DA_LUU
    await act(async () => { container.querySelector('form')!.requestSubmit() })
    await vi.waitFor(() => expect(container.querySelector('[data-ttd-client]')).not.toBeNull())
    expect(goi.find((g) => g.method === 'PUT')).toMatchObject({ url: '/api/payos/cau-hinh', body: KHOA })
    for (const n of ['payos-client-id', 'payos-api-key', 'payos-checksum-key']) expect(o(n).value).toBe('')
    expect(container.querySelector('[data-ttd-client]')!.textContent).toBe('••••1111')
    expect(container.querySelector('[data-ttd-api]')!.textContent).toBe('••••2222')
    expect(container.querySelector('[data-ttd-checksum]')!.textContent).toBe('••••3333')
    for (const k of Object.values(KHOA)) { expect(document.body.innerHTML).not.toContain(k); expect(document.body.innerHTML).not.toContain(k.slice(0, -4)) }
    expect(container.textContent).toContain('Chưa kiểm tra kết nối')
    expect(container.querySelector('[data-ttd-webhook-url]')!.textContent).toContain('https://lumor.id.vn/api/payos/webhook/abc')
  })

  it('Kiểm tra kết nối thành công → Đã kết nối · TK nhận · Webhook đã xác nhận lúc', async () => {
    cauHinh = DA_LUU
    await mo()
    cauHinh = KET_NOI
    await act(async () => { nut('Kiểm tra kết nối').click() })
    await vi.waitFor(() => expect(container.textContent).toContain('Đã kết nối'))
    expect(goi.some((g) => g.method === 'POST' && g.url === '/api/payos/cau-hinh/kiem-tra')).toBe(true)
    expect(container.textContent).toContain('NGUYEN VAN A · ••••8888')
    expect(container.textContent).toMatch(/Đã xác nhận lúc 10:02/)
    expect(container.querySelector('[data-ttd-webhook-url]')).toBeNull()
  })

  it('Kiểm tra kết nối sai khoá → hiện lỗi của máy chủ, trạng thái vẫn chưa kết nối', async () => {
    cauHinh = DA_LUU
    await mo()
    tra = (u, m) => (m === 'POST' ? json({ thongBao: 'Sai client id / api key' }, 401) : undefined)
    await act(async () => { nut('Kiểm tra kết nối').click() })
    await vi.waitFor(() => expect(container.querySelector('[role="alert"]')?.textContent).toContain('Sai client id / api key'))
    expect(container.textContent).not.toContain('Đã kết nối')
  })

  it('Xoá cấu hình: phải qua ConfirmDialog; xác nhận mới DELETE, rồi về trạng thái chưa cấu hình', async () => {
    cauHinh = KET_NOI
    await mo()
    await act(async () => { nut('Xoá cấu hình').click() })
    expect(goi.some((g) => g.method === 'DELETE')).toBe(false)
    expect(document.querySelector('[role="dialog"]')!.textContent).toContain('Khách sẽ không thể thanh toán.')
    cauHinh = TRONG
    await act(async () => { [...document.querySelectorAll('[role="dialog"] button')].find((b) => b.textContent === 'Xoá cấu hình')!.dispatchEvent(new MouseEvent('click', { bubbles: true })) })
    await vi.waitFor(() => expect(goi.some((g) => g.method === 'DELETE' && g.url === '/api/payos/cau-hinh')).toBe(true))
    await vi.waitFor(() => expect(container.textContent).toContain('Chưa cấu hình'))
  })

  it('403 → thông báo chỉ Chủ, không có form; lỗi khác → Thử lại tải lại được; máy chủ chưa sẵn sàng → chặn Lưu', async () => {
    tra = () => json({ thongBao: 'Không có quyền' }, 403)
    await mo()
    expect(container.textContent).toContain('Chỉ Chủ mới xem và sửa được phần này.')
    expect(container.querySelector('form')).toBeNull()
    await act(async () => root.unmount()); root = createRoot(container)
    tra = () => json({}, 500)
    await mo()
    expect(nut('Thử lại')).toBeDefined()
    tra = () => undefined; cauHinh = { ...TRONG, mayChuSanSang: false }
    await act(async () => { nut('Thử lại').click() })
    await vi.waitFor(() => expect(container.textContent).toContain('Máy chủ Lumor chưa bật payOS'))
    await dien()
    expect(nut('Lưu').getAttribute('aria-disabled')).toBe('true')
  })
})
