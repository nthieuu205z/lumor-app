// @vitest-environment jsdom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import FinancePaymentPanel from './FinancePaymentPanel'
import ExcelExportButton from './ExcelExportButton'
import InvoiceActions from './InvoiceActions'
import type { ThongTinHoaDonChiTiet } from './api'

let container: HTMLDivElement
let root: Root
beforeEach(() => { globalThis.IS_REACT_ACT_ENVIRONMENT = true; container = document.createElement('div'); document.body.appendChild(container); root = createRoot(container) })
afterEach(async () => { await act(async () => root.unmount()); container.remove(); vi.restoreAllMocks(); vi.unstubAllGlobals() })
const response = (value: unknown, status = 200) => new Response(value === undefined ? undefined : JSON.stringify(value), { status, headers: { 'Content-Type': 'application/json' } })
const ledger = { hoaDonId: 10, hopDongId: 11, toaNhaId: 1, kyId: 8, giaoDich: [{ id: 41, maBienLai: 'BL-41', soTien: '200000.00', loai: 'THANH_TOAN', hinhThuc: 'TIEN_MAT', ngayThu: '2026-11-04', lyDo: null, dieuChinhChoId: null }] }
const payment = { thanhToanId: 42, hoaDonId: 10, maBienLai: 'BL-42', soTien: '100000.25', hinhThuc: 'TIEN_MAT', loai: 'THANH_TOAN', ngayThu: '2026-11-04', tongTien: '500000.00', daThu: '300000.25', conLai: '199999.75', soTienThanhSoDu: '0.00', trangThai: 'DA_THU_MOT_PHAN' }

it('chỉ hiện QR payOS khi bật; chưa bật thì chặn thu và vẫn đọc được lịch sử cũ', async () => {
  const fetchMock = vi.fn(async (_url: string, _options?: RequestInit) => response(ledger))
  vi.stubGlobal('fetch', fetchMock)
  await act(async () => root.render(<FinancePaymentPanel token="token" hoaDonId={10} maHoaDon="HD-10" conLai="300000.00" trangThai="DA_PHAT_HANH" payosBat={false} laChu />))
  expect(container.querySelector('[data-tai-khoan-nhan]')).toBeNull()
  expect(container.querySelector('[data-payos-chua-bat]')?.textContent).toContain('Tổ chức chưa bật')
  expect(container.querySelector('form')).toBeNull()
  expect(container.textContent).toContain('Tiền mặt')
  expect(fetchMock.mock.calls.some(([, options]) => options?.method === 'POST')).toBe(false)
})
function setText(selector: string, value: string) {
  const element = container.querySelector(selector) as HTMLInputElement | HTMLTextAreaElement
  const prototype = element.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype
  Object.getOwnPropertyDescriptor(prototype, 'value')!.set!.call(element, value)
  element.dispatchEvent(new Event('input', { bubbles: true }))
}

it('settlement invoice (kyId null) creates its QR on the settlement endpoint without a body', async () => {
  const fetchMock = vi.fn(async (url: string, options?: RequestInit) => url === '/api/hop-dong/11/hoa-don-quyet-toan/10/payos' && options?.method === 'POST'
    ? response({ id: 5, trangThai: 'CHO', soTien: '300000.00', qrCode: '000201', checkoutUrl: 'https://pay.payos.vn/x', hetHanLuc: new Date(Date.now() + 1_800_000).toISOString(), tenTkNhan: 'A' })
    : url === '/api/payos/yeu-cau/5' ? response({ trangThai: 'CHO' }) : response({ ...ledger, kyId: null }))
  vi.stubGlobal('fetch', fetchMock)
  await act(async () => root.render(<FinancePaymentPanel token="token" hoaDonId={10} conLai="300000.00" trangThai="DA_PHAT_HANH" />))
  await act(async () => Array.from(container.querySelectorAll('button')).find((b) => b.textContent === 'QR payOS')!.click())
  await act(async () => { await new Promise((r) => setTimeout(r, 30)) })
  const post = fetchMock.mock.calls.find(([, options]) => options?.method === 'POST')
  expect(post?.[0]).toBe('/api/hop-dong/11/hoa-don-quyet-toan/10/payos')
  expect(post?.[1]?.body).toBeUndefined()
  expect(container.querySelector('form')).toBeNull()
})

it('FR-INV-14 counter entry requires a reason and keeps the original ledger entry', async () => {
  const fetchMock = vi.fn(async (url: string) => url.endsWith('/doi-ung') ? response({ ...payment, loai: 'DOI_UNG' }) : response(ledger))
  vi.stubGlobal('fetch', fetchMock)
  await act(async () => root.render(<FinancePaymentPanel token="token" hoaDonId={10} trangThai="DA_PHAT_HANH" />))
  await act(async () => Array.from(container.querySelectorAll('button')).find((button) => button.textContent === 'Lập đối ứng')!.click())
  await act(async () => { setText('[aria-label="Số tiền đối ứng"]', '50.000,50 đ'); setText('[aria-label="Lý do đối ứng"]', 'Ghi nhầm số tiền') })
  await act(async () => { setText('[aria-label="Số tiền đối ứng"]', '50.00') })
  await act(async () => container.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })))
  expect(fetchMock).not.toHaveBeenCalledWith('/api/thanh-toan/41/doi-ung', expect.anything())
  await act(async () => { setText('[aria-label="Số tiền đối ứng"]', '50.000,50 ₫') })
  await act(async () => container.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })))
  expect(fetchMock).toHaveBeenCalledWith('/api/thanh-toan/41/doi-ung', expect.objectContaining({ method: 'POST', body: JSON.stringify({ soTien: '50000.50', lyDo: 'Ghi nhầm số tiền' }) }))
  expect(container.textContent).toContain('BL-41')
})

it('FR-RPT-04 Excel download retains building, room and date filters', async () => {
  const fetchMock = vi.fn(async () => new Response('xlsx'))
  vi.stubGlobal('fetch', fetchMock)
  Object.defineProperty(URL, 'createObjectURL', { value: vi.fn(() => 'blob:test'), configurable: true })
  Object.defineProperty(URL, 'revokeObjectURL', { value: vi.fn(), configurable: true })
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
  await act(async () => root.render(<ExcelExportButton token="token" report="chi-phi-bao-tri" filters={{ toaNhaId: 7, phongId: 101, tuNgay: '2026-10-01', denNgay: '2026-10-31' }} />))
  await act(async () => container.querySelector('button')!.click())
  expect(fetchMock).toHaveBeenCalledWith('/api/bao-cao/chi-phi-bao-tri/xuat-excel?toaNhaId=7&phongId=101&tuNgay=2026-10-01&denNgay=2026-10-31', { headers: { Authorization: 'Bearer token' } })
})

it('FR-INV-06 replacement requires confirmation and calls the atomic replacement action', async () => {
  const fetchMock = vi.fn(async () => response({ hoaDonMoiId: 99 }))
  vi.stubGlobal('fetch', fetchMock)
  const invoice = { hoaDonId: 10, trangThai: 'DA_PHAT_HANH', maHoaDon: 'HD-10' } as ThongTinHoaDonChiTiet
  await act(async () => root.render(<InvoiceActions token="token" scope={{ toaNhaId: 1, kyId: 8, hoaDonId: 10 }} hoaDon={invoice} vaiTro="CHU" onChanged={() => {}} />))
  const replace = () => Array.from(container.querySelectorAll('button')).find((button) => button.textContent === 'Tạo hoá đơn thay thế')!
  expect(replace().getAttribute('aria-disabled')).toBe('true')
  await act(async () => { setText('[aria-label="Lý do huỷ hoá đơn"]', 'Chỉ số được sửa đúng'); (container.querySelector('input[type="checkbox"]') as HTMLInputElement).click() })
  await act(async () => replace().click())
  expect(fetchMock).toHaveBeenCalledWith('/api/toa-nha/1/ky-thanh-toan/8/hoa-don/10/thay-the', expect.objectContaining({ method: 'POST', body: JSON.stringify({ lyDo: 'Chỉ số được sửa đúng' }) }))
  expect(container.querySelector('a')?.getAttribute('href')).toContain('hoaDonId=99')
})
