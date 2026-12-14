// @vitest-environment jsdom

import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import QuanLyLichHen from './QuanLyLichHen'
import type { LichHenXemPhong, ThongTinToaNha } from './api'

declare global {
  var IS_REACT_ACT_ENVIRONMENT: boolean | undefined
}

const MOCK_LICH_HEN: LichHenXemPhong[] = [
  {
    id: 12,
    hoTen: 'Trần Minh Quang',
    soDienThoai: '0987654321',
    email: 'quangtm@gmail.com',
    phongId: 101,
    soPhong: 'P.101',
    toaNhaId: 1,
    tenToaNha: 'Toà A - Ngõ Hoà Bình',
    thoiGianHen: '2026-11-06T14:30:00',
    ghiChu: 'Khách muốn xem trước 15h',
    trangThai: 'CHO_XAC_NHAN',
    taoLuc: '2026-11-04T10:00:00',
  },
]

const MOCK_LICH_HEN_NHIEU_NGAY: LichHenXemPhong[] = [
  ...MOCK_LICH_HEN,
  { ...MOCK_LICH_HEN[0], id: 13, hoTen: 'Lê Thu Hà', thoiGianHen: '2026-11-07T09:00:00', trangThai: 'DA_XAC_NHAN' },
  { ...MOCK_LICH_HEN[0], id: 14, hoTen: 'Phạm An', thoiGianHen: '2026-11-06T08:00:00', trangThai: 'DA_XEM' },
]

const MOCK_TOA_NHA: ThongTinToaNha[] = [
  {
    id: 1,
    maToa: 'TOA_A',
    ten: 'Toà A - Ngõ Hoà Bình',
    diaChi: 'Số 10, Ngõ Hoà Bình',
    soTang: 5,
    ngayChotSo: 28,
    soNgayHanTt: 5,
    maNganHang: 'VCB',
    tkNganHang: '0011002233',
    nguongThatThoat: '0.05',
    batBuocAnhCongTo: true,
  },
]

describe('QuanLyLichHen', () => {
  let container: HTMLDivElement
  let root: Root

  beforeEach(() => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true
    container = document.createElement('div')
    document.body.appendChild(container)
    root = createRoot(container)

    vi.stubGlobal('fetch', vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input)
      if (url.includes('/api/lich-hen') && init?.method === 'PATCH') {
        return Promise.resolve(new Response(JSON.stringify({ thanhCong: true }), { status: 200, headers: { 'Content-Type': 'application/json' } }))
      }
      if (url.includes('/api/lich-hen')) {
        return Promise.resolve(new Response(JSON.stringify(MOCK_LICH_HEN), { status: 200, headers: { 'Content-Type': 'application/json' } }))
      }
      if (url.includes('/api/toa-nha')) {
        return Promise.resolve(new Response(JSON.stringify(MOCK_TOA_NHA), { status: 200, headers: { 'Content-Type': 'application/json' } }))
      }
      return Promise.reject(new Error(`Unhandled URL: ${url}`))
    }))
  })

  afterEach(async () => {
    await act(async () => {
      root.unmount()
    })
    container.remove()
    vi.restoreAllMocks()
  })

  it('renders appointments with prospective tenant info', async () => {
    await act(async () => {
      root.render(<QuanLyLichHen token="test-token" />)
    })

    await vi.waitFor(() => {
      expect(container.textContent).toContain('Trần Minh Quang')
      expect(container.textContent).toContain('0987654321')
      expect(container.textContent).toContain('Phòng P.101')
      expect(container.textContent).toContain('Chờ xác nhận')
    })
  })

  it('allows manager to confirm an appointment', async () => {
    await act(async () => {
      root.render(<QuanLyLichHen token="test-token" />)
    })

    const btnXacNhan = await vi.waitFor(() => {
      const btns = Array.from(container.querySelectorAll('button'))
      const match = btns.find((b) => b.textContent?.includes('Đã gọi xác nhận'))
      expect(match).toBeDefined()
      return match!
    })

    await act(async () => {
      btnXacNhan.click()
    })

    await vi.waitFor(() => {
      expect(container.textContent).toContain('Đã cập nhật trạng thái')
    })
  })

  it('tìm khách bằng tên không dấu hoặc một phần số điện thoại, kết hợp với bộ lọc trạng thái', async () => {
    const lich = [MOCK_LICH_HEN[0], { ...MOCK_LICH_HEN_NHIEU_NGAY[1], soDienThoai: '0912345678' }]
    vi.mocked(fetch).mockResolvedValueOnce(new Response(JSON.stringify(lich), { status: 200 }))
    await act(async () => { root.render(<QuanLyLichHen token="test-token" />) })
    await vi.waitFor(() => expect(container.querySelector('[data-testid="lich-hen-item-13"]')).not.toBeNull())
    const oTim = container.querySelector<HTMLInputElement>('input[type="search"]')
    expect(oTim).not.toBeNull()
    async function nhap(s: string) {
      await act(async () => {
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(oTim, s)
        oTim!.dispatchEvent(new Event('input', { bubbles: true }))
      })
    }
    const ids = () => Array.from(container.querySelectorAll('[data-testid^="lich-hen-item-"]'), (el) => el.getAttribute('data-testid'))
    await nhap('  TRAN MINH  ')
    expect(ids()).toEqual(['lich-hen-item-12'])
    await nhap('345 678')
    expect(ids()).toEqual(['lich-hen-item-13'])
    const choXacNhan = [...container.querySelectorAll<HTMLButtonElement>('button.chip')].find(b => b.textContent?.startsWith('Chờ xác nhận'))!
    await act(async () => choXacNhan.click())
    expect(ids()).toEqual([])
    expect(container.textContent).toContain('Không tìm thấy lịch hẹn phù hợp')
    await act(async () => [...container.querySelectorAll('button')].find(b => b.textContent === 'Xoá tìm kiếm')!.click())
    expect(oTim!.value).toBe('')
    expect(ids()).toEqual(['lich-hen-item-12'])
  })

  it('groups appointments by day (past days newest first) and filters by status chip with counts', async () => {
    vi.stubGlobal('fetch', vi.fn((input: RequestInfo | URL) => {
      const url = String(input)
      const body = url.includes('/api/toa-nha') ? MOCK_TOA_NHA : MOCK_LICH_HEN_NHIEU_NGAY
      return Promise.resolve(new Response(JSON.stringify(body), { status: 200, headers: { 'Content-Type': 'application/json' } }))
    }))
    await act(async () => { root.render(<QuanLyLichHen token="test-token" />) })
    await vi.waitFor(() => expect(container.querySelectorAll('[data-testid^="lich-hen-item-"]').length).toBe(3))
    const heads = Array.from(container.querySelectorAll('h2')).map((h) => h.textContent ?? '')
    expect(heads).toHaveLength(2)
    expect(heads[0]).toContain('07/11/2026')
    expect(heads[1]).toContain('06/11/2026')
    const chip = Array.from(container.querySelectorAll('button.chip')).find((b) => b.textContent?.startsWith('Đã xem phòng'))!
    expect(chip.textContent).toContain('1')
    await act(async () => chip.dispatchEvent(new MouseEvent('click', { bubbles: true })))
    expect(container.querySelectorAll('[data-testid^="lich-hen-item-"]').length).toBe(1)
    expect(container.textContent).toContain('Phạm An')
  })
})

