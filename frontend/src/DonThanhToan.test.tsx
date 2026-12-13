// @vitest-environment jsdom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import DonThanhToan from './DonThanhToan'

declare global { var IS_REACT_ACT_ENVIRONMENT: boolean | undefined }

const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { 'Content-Type': 'application/json' } })

const DS_MAU = {
  tongDem: { cho: 1, daNhan: 1, daNhanMotPhan: 0, canXuLy: 1, hetHan: 0, huy: 0, tong: 3 },
  cacDon: [
    {
      id: 10,
      orderCode: 100245,
      tenKhach: 'Lê Hoài An',
      soPhong: '103',
      toaNhaId: 2,
      tenToaNha: 'Nhà Xanh Cầu Giấy',
      nguoiTaoTen: 'Lê Hoài An',
      nguoiTaoVaiTro: 'NGUOI_THUE',
      soTienYeuCau: '7040000.00',
      soTienDaNhan: '0.00',
      trangThai: 'CHO',
      soHoaDon: 3,
      taoLuc: '2026-12-13T03:42:00Z',
    },
    {
      id: 9,
      orderCode: 100242,
      tenKhach: 'Bùi Đức Minh',
      soPhong: '302',
      toaNhaId: 2,
      tenToaNha: 'Nhà Xanh Cầu Giấy',
      nguoiTaoTen: 'Bùi Đức Minh',
      nguoiTaoVaiTro: 'NGUOI_THUE',
      soTienYeuCau: '3300000.00',
      soTienDaNhan: '3300000.00',
      trangThai: 'CAN_XU_LY',
      soHoaDon: 1,
      taoLuc: '2026-12-13T02:54:00Z',
    },
  ],
  tongSo: 2,
  trang: 0,
  kichThuoc: 20,
  tongTrang: 1,
}

const CT_100242 = {
  id: 9,
  orderCode: 100242,
  trangThai: 'CAN_XU_LY',
  tenKhach: 'Bùi Đức Minh',
  soPhong: '302',
  toaNhaId: 2,
  tenToaNha: 'Nhà Xanh Cầu Giấy',
  nguoiTaoTen: 'Bùi Đức Minh',
  nguoiTaoVaiTro: 'NGUOI_THUE',
  soTienYeuCau: '3300000.00',
  soTienNganHangBaoNhan: '3300000.00',
  soTienDaGhiThu: '0.00',
  coChiTietPhanBoXacMinh: true,
  lyDoCanXuLy: 'Hoá đơn HD-302-12 đã huỷ khi tiền về (3.300.000 đ)',
  taoLuc: '2026-12-13T02:54:00Z',
  hetHanLuc: '2026-12-13T03:24:00Z',
  hoaDon: [
    {
      hoaDonId: 55,
      maHoaDon: 'HD-302-12',
      thang: 12,
      nam: 2026,
      trangThaiHoaDon: 'DA_HUY',
      soTienDuThu: '3300000.00',
      soTienDaGhi: '0.00',
      trangThaiPhanBo: 'HOA_DON_DA_HUY',
      lyDo: 'Hoá đơn HD-302-12 đã huỷ khi tiền về (3.300.000 đ)',
      thanhToanId: null,
      maBienLai: null,
    },
  ],
}

describe('DonThanhToan', () => {
  let container: HTMLDivElement
  let root: Root
  const calls: string[] = []

  beforeEach(() => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true
    calls.length = 0
    container = document.createElement('div')
    document.body.append(container)
    root = createRoot(container)
  })

  afterEach(async () => {
    await act(async () => root.unmount())
    container.remove()
    vi.unstubAllGlobals()
  })

  it('hiển thị danh sách, bộ lọc, tổng đếm, chi tiết CAN_XU_LY có lý do thật và không có nút sửa/xác nhận tay', async () => {
    vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input)
      calls.push(url)
      if (url === '/api/toa-nha') return json([{ id: 2, ten: 'Nhà Xanh Cầu Giấy' }])
      if (url.startsWith('/api/payos/don-thanh-toan?')) return json(DS_MAU)
      if (url === '/api/payos/don-thanh-toan/100242') return json(CT_100242)
      return json({}, 404)
    }))

    await act(async () => root.render(<DonThanhToan token="t" />))
    await vi.waitFor(() => expect(container.querySelector('[data-order-row="100245"]')).not.toBeNull())

    expect(container.querySelector('[data-dtt-tom-tat]')!.textContent).toContain('1 chờ thanh toán')
    expect(container.querySelector('[data-dtt-tom-tat]')!.textContent).toContain('1 cần xử lý')
    expect(container.textContent).not.toContain('Xác nhận tay')

    await act(async () => {
      container.querySelector<HTMLButtonElement>('[data-order-btn="100242"]')!.click()
    })
    await vi.waitFor(() => expect(document.querySelector('[data-dtt-ly-do]')).not.toBeNull())
    expect(document.querySelector('[data-dtt-ly-do]')!.textContent).toContain('HD-302-12 đã huỷ')
    expect(document.querySelector('[data-dtt-chi-tiet]')!.textContent).toContain('Chưa ghi (0 ₫)')
  })

  it.each([false, true])('gắn nhãn giả lập trên danh sách và chi tiết (mobile=%s)', async (mobile) => {
    vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input)
      if (url === '/api/toa-nha') return json([])
      if (url.startsWith('/api/payos/don-thanh-toan?')) return json({ ...DS_MAU, cacDon: [DS_MAU.cacDon[0], { ...DS_MAU.cacDon[1], giaLap: true }] })
      return json({ ...CT_100242, giaLap: true })
    }))
    await act(async () => root.render(<DonThanhToan token="t" mobile={mobile} />))
    const row = container.querySelector<HTMLElement>('[data-order-row="100242"]')!
    expect(container.querySelector('[data-order-row="100245"]')!.textContent).not.toContain('Giả lập')
    expect(row.textContent).toContain('Giả lập')
    await act(async () => row.click())
    const detail = document.querySelector('[data-dtt-chi-tiet]')!
    expect(detail.textContent).toContain('Giả lập')
    expect(detail.textContent).not.toContain('Ngân hàng báo nhận')
  })

  it('lọc trạng thái gửi đúng query và hiện trạng thái rỗng khi không có đơn khớp', async () => {
    vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input)
      calls.push(url)
      if (url === '/api/toa-nha') return json([{ id: 2, ten: 'Nhà Xanh Cầu Giấy' }])
      if (url.includes('trangThai=HET_HAN')) return json({ ...DS_MAU, cacDon: [], tongSo: 0, tongTrang: 0 })
      return json(DS_MAU)
    }))

    await act(async () => root.render(<DonThanhToan token="t" />))
    await vi.waitFor(() => expect(container.querySelector('[data-order-row="100245"]')).not.toBeNull())

    const sel = container.querySelector<HTMLSelectElement>('select[aria-label="Trạng thái"]')!
    await act(async () => {
      sel.value = 'HET_HAN'
      sel.dispatchEvent(new Event('change', { bubbles: true }))
    })
    await vi.waitFor(() => expect(container.textContent).toContain('Không có đơn phù hợp.'))
    expect(calls.some((u) => u.includes('trangThai=HET_HAN'))).toBe(true)
  })

  it('đơn cọc hiện sổ cọc theo hợp đồng, không gắn hoá đơn hoặc biên lai giả', async () => {
    vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input)
      if (url === '/api/toa-nha') return json([{ id: 2, ten: 'Nhà Xanh Cầu Giấy' }])
      if (url.startsWith('/api/payos/don-thanh-toan?')) return json({ ...DS_MAU, cacDon: [{ ...DS_MAU.cacDon[1], soHoaDon: 0, trangThai: 'DA_NHAN' }], tongSo: 1 })
      return json({ ...CT_100242, hoaDon: [], trangThai: 'DA_NHAN', hopDongCocId: 77, soTienGhiSoCoc: '3300000.00', coChiTietPhanBoXacMinh: false })
    }))
    await act(async () => root.render(<DonThanhToan token="t" />))
    expect(container.querySelector('[data-order-row="100242"]')?.textContent).toContain('Tiền cọc')
    await act(async () => container.querySelector<HTMLButtonElement>('[data-order-btn="100242"]')!.click())
    const chiTiet = document.querySelector('[data-dtt-chi-tiet]')!
    expect(chiTiet.textContent).toContain('Hợp đồng #77')
    expect(chiTiet.textContent).toContain('Đã ghi sổ cọc3.300.000 ₫')
    expect(chiTiet.textContent).not.toMatch(/hoá đơn|biên lai/i)
  })
})
