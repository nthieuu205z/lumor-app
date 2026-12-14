// @vitest-environment jsdom

import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import CanTra from './CanTra'
import { datSoNgayLech } from './dongHo'
import type { ThongTinHoaDonChiTiet, ThongTinHoaDonLichSu } from './api'

declare global { var IS_REACT_ACT_ENVIRONMENT: boolean | undefined }

const kyLs = (id: number, thang: number, conLai: string): ThongTinHoaDonLichSu => ({
  hoaDonId: id, maHoaDon: `DEMO-${thang}`, toaNhaId: 3, kyId: id, hopDongId: 1, nam: 2026, thang, ngayBatDau: null, ngayKetThuc: null,
  soPhong: '101', maToa: 'AN', tenToaNha: 'An Nhiên Residence', ngayPhatHanh: `2026-${thang}-25`, hanThanhToan: `2026-${String(thang).padStart(2, '0')}-05`,
  trangThai: 'QUA_HAN', trangThaiThanhToan: Number(conLai) > 0 ? 'QUA_HAN' : 'DA_THANH_TOAN', hopDongTrangThai: 'HIEU_LUC', tongTien: '3790000.00', daThu: '1895000.00', conLai,
})
const hoaDon = { hoaDonId: 10, maHoaDon: 'DEMO-10', soPhong: '101', nguoiThue: 'Huy', ngayPhatHanh: '2026-10-25', hanThanhToan: '2026-10-05', tongTien: '3790000.00', daThu: '1895000.00', conLai: '1895000.00', cacDong: [{ tenKhoan: 'Tiền phòng (30/30 ngày)', soLuong: '30.00', donGia: '3200000.00', thanhTien: '3200000.00', loaiKhoan: 'TIEN_PHONG', dienGiai: '3.200.000 ₫/tháng × 30/30 ngày', cacBac: [] }] } as unknown as ThongTinHoaDonChiTiet
const bonKy = [kyLs(31, 10, '1895000.00'), kyLs(21, 9, '1895000.00'), kyLs(11, 8, '1895000.00'), kyLs(1, 7, '1895000.00')]

let container: HTMLDivElement
let root: Root
const ve = async (lichSu: ThongTinHoaDonLichSu[], tra: string | null, mobile = false) => {
  root = createRoot(container)
  await act(async () => root.render(<CanTra mobile={mobile} hoaDon={hoaDon} lichSu={lichSu} tra={tra} />))
}

describe('CanTra (khách thuê)', () => {
  beforeEach(() => { globalThis.IS_REACT_ACT_ENVIRONMENT = true; container = document.createElement('div'); document.body.appendChild(container) })
  afterEach(async () => { datSoNgayLech(0); vi.useRealTimers(); await act(async () => root?.unmount()); container.remove(); vi.restoreAllMocks() })

  it('tổng = Σ conLai bốn tháng (7.580.000), 4 tháng chưa trả đủ, nút chính đúng nhãn và href', async () => {
    await ve(bonKy, null)
    expect(container.querySelector('[data-can-tra-tong]')?.textContent).toBe('7.580.000 ₫')
    expect(container.textContent).toContain('4 tháng chưa trả đủ. Tháng cũ nhất quá hạn từ 05/07/2026.')
    const chinh = container.querySelector('[data-tra-tat-ca]')!
    expect(chinh.textContent).toBe('Trả tất cả (4 tháng) — 7.580.000 ₫')
    expect(chinh.getAttribute('href')).toBe('/hoa-don-cua-toi?tra=tat-ca')
    expect(container.querySelector('[data-tra-mot-ky]')?.getAttribute('href')).toBe('/hoa-don-cua-toi?tra=1')
    expect(container.querySelector('[data-tra-mot-ky]')?.textContent).toBe('Chỉ trả tháng 7 trước · 1.895.000 ₫')
    expect(container.querySelectorAll('[data-ky-hoa-don]')).toHaveLength(4)
    expect(container.querySelector('[data-ky-hoa-don="9"], [data-ky-hoa-don="21"]')?.getAttribute('href')).toBe('/hoa-don-cua-toi?hoaDonId=21')
  })

  it('máy tính: một h1, hiện cả nợ cũ, một nút chính, không chuỗi IN_HOA_GẠCH_DƯỚI; điện thoại: h1 do thanh trên của khung', async () => {
    await ve(bonKy, null)
    expect(container.querySelectorAll('h1')).toHaveLength(1)
    expect(container.querySelector('.can-tra-rong')).not.toBeNull()
    expect(container.querySelectorAll('[data-ky-hoa-don]')).toHaveLength(4)
    expect(container.querySelectorAll('.btn-primary')).toHaveLength(1)
    expect(container.textContent).not.toMatch(/[A-Z]{2,}(_[A-Z0-9]+)+/)
    await act(async () => root.unmount())
    await ve(bonKy, null, true)
    expect(container.querySelectorAll('h1')).toHaveLength(0)
    expect(container.querySelector('.can-tra-rong')).toBeNull()
  })

  it('hiện giá thuê theo tháng nhân tỷ lệ ngày ở, không nhân giá tháng với số ngày', async () => {
    await ve(bonKy, null, true)
    const tienPhong = Array.from(container.querySelectorAll('.nt-dong')).find((dong) => dong.textContent?.includes('Tiền phòng'))!
    expect(tienPhong.querySelector('.nt-phu')?.textContent).toBe('3.200.000 ₫/tháng × 30/30 ngày')
    expect(tienPhong.querySelector('.nt-tien')?.textContent).toBe('3.200.000 ₫')
  })

  it('không nợ → không có nút Trả', async () => {
    await ve(bonKy.map((h) => ({ ...h, conLai: '0.00', trangThaiThanhToan: 'DA_THANH_TOAN' })), null)
    expect(container.textContent).toContain('Bạn đã trả đủ mọi hoá đơn.')
    expect(container.querySelector('[data-tra-tat-ca]')).toBeNull()
    expect(container.querySelectorAll('.btn-primary')).toHaveLength(0)
    expect(container.querySelector('[data-xem-lich-su]')?.getAttribute('href')).toBe('/lich-su')
  })

  const TT_BAT = { toaNhaId: 3, tenToaNha: 'An Nhiên Residence', payosBat: true }
  const TT_TAT = { toaNhaId: 3, tenToaNha: 'An Nhiên Residence', payosBat: false }
  const gia = (kq: Record<string, unknown>) => vi.fn(async (url: string, init?: RequestInit) => {
    const key = `${init?.method ?? 'GET'} ${url}`
    const r = kq[key]
    if (r === undefined) return new Response('{}', { status: 404 })
    return new Response(JSON.stringify(r), { status: 200, headers: { 'Content-Type': 'application/json' } })
  })
  const veTra = async (tra: string, f: ReturnType<typeof gia>, ls = bonKy) => {
    vi.stubGlobal('fetch', f)
    root = createRoot(container)
    await act(async () => root.render(<CanTra token="t" hoaDon={hoaDon} lichSu={ls} tra={tra} />))
    await act(async () => { await new Promise((r) => setTimeout(r, 30)) })
  }

  it('tính ngày trễ theo soNgayLech (mốc 25/12 khi lệch +13 từ 12/12)', async () => {
    vi.useFakeTimers()
    vi.setSystemTime('2026-12-12T03:00:00Z')
    datSoNgayLech(13)
    await ve([{ ...kyLs(99, 12, '1895000.00'), hanThanhToan: '2026-12-20' }], null)
    expect(container.textContent).toContain('trễ 5 ngày')
  })

  it('payosBat=true trả tất cả: gọi POST /api/cong/payos/gop với đủ 4 hoá đơn, hiện đúng tổng 7.580.000 ₫, không còn VietQR/số TK/"Tôi đã chuyển khoản"', async () => {
    const yc = { id: 5, trangThai: 'CHO', soTien: '7580000.00', qrCode: '000201010212', checkoutUrl: 'https://pay.payos.vn/x', hetHanLuc: new Date(Date.now() + 1_800_000).toISOString(), tenTkNhan: 'NGUYEN VAN A', cuoi4TkNhan: '8888', soHoaDon: 4 }
    const f = gia({ 'GET /api/cong/thanh-toan': TT_BAT, 'POST /api/cong/payos/gop': yc, 'GET /api/payos/yeu-cau/5': { trangThai: 'CHO' } })
    await veTra('tat-ca', f)
    const posts = f.mock.calls.filter(([, i]) => i?.method === 'POST')
    expect(posts.map(([u]) => u)).toEqual(['/api/cong/payos/gop'])
    expect(JSON.parse(String(posts[0][1]?.body))).toEqual({ hoaDonIds: [1, 11, 21, 31] })
    expect(container.querySelector('[data-tra-payos] img[data-qr]')?.getAttribute('src')).toMatch(/^data:image\/svg\+xml/)
    expect(container.querySelector('[data-tra-so-tien]')?.textContent).toBe('7.580.000 ₫')
    expect(container.querySelector('[data-tra-payos-gop]')?.textContent).toContain('4 tháng')
    expect(container.querySelector('[data-tra-chuyen-khoan], [data-toi-da-chuyen], [data-so-tai-khoan], [data-noi-dung-ck]')).toBeNull()
  })

  it('payosBat=true trả một tháng: gọi POST /api/cong/hoa-don/{id}/payos', async () => {
    const yc = { id: 6, trangThai: 'CHO', soTien: '1895000.00', qrCode: '000201010212', checkoutUrl: 'https://pay.payos.vn/x', hetHanLuc: new Date(Date.now() + 1_800_000).toISOString(), tenTkNhan: 'NGUYEN VAN A', cuoi4TkNhan: '8888', soHoaDon: 1 }
    const f = gia({ 'GET /api/cong/thanh-toan': TT_BAT, 'POST /api/cong/hoa-don/31/payos': yc, 'GET /api/payos/yeu-cau/6': { trangThai: 'CHO' } })
    await veTra('31', f)
    expect(f.mock.calls.filter(([, i]) => i?.method === 'POST').map(([u]) => u)).toEqual(['/api/cong/hoa-don/31/payos'])
    expect(container.querySelector('[data-tra-so-tien]')?.textContent).toBe('1.895.000 ₫')
    expect(container.textContent).toContain('Tháng 10/2026')
    expect(container.textContent).not.toMatch(/\b[Kk]ỳ\b/)
  })

  it('trả đủ đơn gộp: giữ biên lai thật, không còn tiêu đề quét mã hoặc tháng còn nợ', async () => {
    const f = gia({
      'GET /api/cong/thanh-toan': TT_BAT,
      'POST /api/cong/payos/gop': { id: 5, trangThai: 'CHO', soTien: '7580000.00', qrCode: '000201010212', hetHanLuc: new Date(Date.now() + 1_800_000).toISOString() },
      'GET /api/payos/yeu-cau/5': { trangThai: 'DA_NHAN', orderCode: 123, daNhan: '7580000.00', conNo: '0.00', bienLai: [{ thanhToanId: 8, maBienLai: 'BL-8', soTien: '7580000.00' }] },
    })
    await veTra('tat-ca', f)
    await act(async () => { await new Promise((r) => setTimeout(r, 3100)) })
    expect(container.querySelector('[data-xem-bien-lai]')?.textContent ?? '').toContain('BL-8')
    expect(container.textContent).not.toMatch(/Quét mã để trả|tháng còn nợ/)
  })

  it('payosBat=false → báo chưa thể thanh toán khi chưa bật QR, không gợi ý thu tay', async () => {
    const f = gia({ 'GET /api/cong/thanh-toan': TT_TAT })
    await veTra('tat-ca', f)
    expect(container.querySelector('[data-tra-chua-bat-payos]')?.textContent).toContain('Chủ nhà chưa bật thanh toán QR nên hiện chưa thể thanh toán')
    expect(container.querySelector('img[data-qr], [data-toi-da-chuyen], [data-so-tai-khoan], [data-noi-dung-ck], [data-tra-payos]')).toBeNull()
    expect(f.mock.calls.some(([u]) => String(u).includes('/payos'))).toBe(false)
  })

  it('sau khi trả gộp thiếu, QR tiếp theo chỉ gồm hoá đơn còn nợ', async () => {
    const yc = { id: 5, trangThai: 'CHO', soTien: '3790000.00', qrCode: '000201010212', hetHanLuc: new Date(Date.now() + 1_800_000).toISOString() }
    const f = gia({
      'GET /api/cong/thanh-toan': TT_BAT,
      'POST /api/cong/payos/gop': yc,
      'POST /api/cong/hoa-don/31/payos': { ...yc, id: 6, soTien: '1895000.00' },
      'GET /api/payos/yeu-cau/5': { trangThai: 'DA_NHAN_MOT_PHAN', daNhan: '1895000.00', conNo: '1895000.00', hoaDon: [
        { hoaDonId: 21, maHoaDon: 'DEMO-9', soTienDaGhi: '1895000.00', conNo: '0.00' },
        { hoaDonId: 31, maHoaDon: 'DEMO-10', soTienDaGhi: '0.00', conNo: '1895000.00' },
      ] },
    })
    await veTra('tat-ca', f, bonKy.slice(0, 2))
    await act(async () => { await new Promise((r) => setTimeout(r, 3100)) })
    await act(async () => container.querySelector<HTMLButtonElement>('[data-qr-payos-mot-phan] button')!.click())
    expect(f.mock.calls.filter(([, i]) => i?.method === 'POST').map(([u]) => u)).toEqual(['/api/cong/payos/gop', '/api/cong/hoa-don/31/payos'])
  })
})
