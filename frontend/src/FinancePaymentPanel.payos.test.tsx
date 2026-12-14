// @vitest-environment jsdom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import FinancePaymentPanel from './FinancePaymentPanel'

declare global { var IS_REACT_ACT_ENVIRONMENT: boolean | undefined }
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { 'Content-Type': 'application/json' } })
const YC = { id: 5, trangThai: 'CHO', soTien: '2000', qrCode: '000201010212', checkoutUrl: 'https://pay.payos.vn/x', hetHanLuc: new Date(Date.now() + 1_800_000).toISOString(), tenTkNhan: 'NGUYEN VAN A' }
let container: HTMLDivElement, root: Root, goi: Array<{ url: string; method: string; body?: string }>
let taoPayos: () => Response

beforeEach(() => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true
  goi = []; taoPayos = () => json(YC)
  vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
    goi.push({ url, method: init?.method ?? 'GET', body: init?.body as string | undefined })
    if (url === '/api/hoa-don/9/thanh-toan') return json({ hoaDonId: 9, hopDongId: 1, kyId: 4, toaNhaId: 2, giaoDich: [] })
    if (url === '/api/toa-nha/2/ky-thanh-toan/4/hoa-don/9/payos') return taoPayos()
    if (url === '/api/payos/yeu-cau/5') return json({ trangThai: 'CHO' })
    return json({}, 404)
  }))
  container = document.createElement('div'); document.body.append(container); root = createRoot(container)
})
afterEach(async () => { await act(async () => root.unmount()); container.remove(); vi.unstubAllGlobals() })

const mo = async () => {
  await act(async () => root.render(<FinancePaymentPanel token="t" hoaDonId={9} maHoaDon="HD-9" conLai="3250000.00" trangThai="DA_PHAT_HANH" />))
  await vi.waitFor(() => expect(container.querySelector('[data-payos]')).not.toBeNull())
}
const bam = async () => { await act(async () => { [...container.querySelectorAll('button')].find((b) => b.textContent === 'QR payOS')!.click() }); await act(async () => { await new Promise((r) => setTimeout(r, 30)) }) }

describe('Thu tiền: QR payOS của QL/Chủ', () => {
  it('số tiền mặc định = còn nợ; QL nhập số nhỏ hơn → POST đúng soTien, vẽ QR data: SVG', async () => {
    await mo()
    expect(container.querySelector<HTMLInputElement>('input[aria-label="Số tiền QR payOS"]')!.value).toBe('3.250.000')
    const o = container.querySelector<HTMLInputElement>('input[aria-label="Số tiền QR payOS"]')!
    const nhap = (value: string) => act(async () => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(o, value); o.dispatchEvent(new Event('input', { bubbles: true })) })
    for (const value of ['2.000,01', '3.250.001', '10.000.000.000.000', '0', '', '2.00']) {
      await nhap(value); await bam()
      expect(goi.filter((g) => g.method === 'POST')).toEqual([])
    }
    await nhap('2.000 đ')
    await bam()
    expect(JSON.parse(goi.find((g) => g.method === 'POST')!.body!)).toEqual({ soTien: '2000' })
    expect(container.querySelector('[data-payos] img[data-qr]')!.getAttribute('src')).toMatch(/^data:image\/svg\+xml/)
  })

  it('đơn giả lập trong ngăn thu không đưa người dùng sang trang payOS thật', async () => {
    taoPayos = () => json({ ...YC, giaLap: true, orderCode: 12345 })
    await mo(); await bam()
    expect(container.querySelector('[data-payos] img[data-qr]')?.getAttribute('alt')).toBe('Mã QR giả lập, không dùng để chuyển tiền')
    expect(container.querySelector('[data-payos]')?.textContent).toContain('Giả lập · Đơn #12345')
    expect(container.querySelector('[data-qr-payos-mo], a[href="https://pay.payos.vn/x"]')).toBeNull()
    expect(goi.filter(g => g.method === 'POST').map(g => g.url)).toEqual(['/api/toa-nha/2/ky-thanh-toan/4/hoa-don/9/payos'])
  })

  it('tổ chức chưa bật payOS (409 PAYOS_CHUA_CAU_HINH) → hiện lỗi, không fallback thu tay', async () => {
    taoPayos = () => json({ thongBao: 'PAYOS_CHUA_CAU_HINH' }, 409) // đúng dạng backend trả (ResponseStatusException)
    await mo(); await bam()
    expect(container.querySelector('[data-qr-payos-loi]')!.textContent).toContain('Tổ chức chưa bật thanh toán tự động (payOS)')
    expect(container.textContent).not.toMatch(/tiền mặt|ghi tay/i)
    expect(goi.filter(g => g.method === 'POST').map(g => g.url)).toEqual(['/api/toa-nha/2/ky-thanh-toan/4/hoa-don/9/payos'])
  })
})
