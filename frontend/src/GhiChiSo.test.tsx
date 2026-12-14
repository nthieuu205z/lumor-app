// @vitest-environment jsdom

import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import GhiChiSo from './GhiChiSo'

declare global {
  var IS_REACT_ACT_ENVIRONMENT: boolean | undefined
}

let container: HTMLDivElement
let root: Root

describe('GhiChiSo mobile screen', () => {
  beforeEach(() => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true
    container = document.createElement('div')
    document.body.appendChild(container)
  })

  afterEach(async () => {
    await act(async () => root?.unmount())
    container.remove()
    vi.restoreAllMocks()
    window.history.replaceState({}, '', '/')
  })

  it('FR-MTR-01 keeps the building from toaNhaId in the URL instead of falling back to the first building', async () => {
    window.history.replaceState({}, '', '/ghi-chi-so?toaNhaId=2')
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input)
      if (url === '/api/toa-nha') return jsonResponse([{ id: 1, ten: 'Toà A' }, { id: 2, ten: 'Toà B' }])
      if (url === '/api/toa-nha/2/ky-thanh-toan') return jsonResponse([{ id: 8, nam: 2026, thang: 8, trangThai: 'DANG_MO' }])
      if (url === '/api/toa-nha/2/ky-thanh-toan/8/thieu-chi-so') return jsonResponse([])
      if (url === '/api/toa-nha/2/ky-thanh-toan/8/chi-so') return jsonResponse({ tongPhong: 0, daGhi: 0, phong: [] })
      throw new Error(`Unexpected request ${url}`)
    })
    vi.stubGlobal('fetch', fetchMock)

    await renderScreen()

    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledWith(
      '/api/toa-nha/2/ky-thanh-toan',
      expect.objectContaining({ headers: { Authorization: 'Bearer meter-token' } }),
    ))
    expect(fetchMock.mock.calls.some(([input]) => String(input).includes('/api/toa-nha/1/'))).toBe(false)
  })

  it('FR-MTR-01 lists only eligible rooms with previous closing readings in floor-room order', async () => {
    vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input)
      if (url === '/api/toa-nha') return jsonResponse([{ id: 1, ten: 'Toà A' }])
      if (url === '/api/toa-nha/1/ky-thanh-toan') return jsonResponse([{ id: 8, nam: 2026, thang: 8, trangThai: 'DANG_MO' }])
      return jsonResponse({
        tongPhong: 2,
        daGhi: 0,
        phong: [
          { id: 11, soPhong: '101', tang: 1, dichVu: [{ id: 21, tenDichVu: 'Điện', donVi: 'kWh', chiSoDau: '1240.00' }] },
          { id: 12, soPhong: '201', tang: 2, dichVu: [{ id: 21, tenDichVu: 'Điện', donVi: 'kWh', chiSoDau: '980.00' }] },
        ],
      })
    }))

    await renderScreen()

    await vi.waitFor(() => expect(container.textContent).toContain('101'))
    expect(container.textContent).toContain('201')
    expect(container.textContent).toContain('đã ghi 0/2 công tơ')
    expect((container.querySelector('input[name="chiSoCuoi-11-21"]') as HTMLInputElement).inputMode).toBe('numeric')
    expect((container.querySelector('input[name="chiSoCuoi-11-21"]') as HTMLInputElement).type).toBe('number')
  })

  it('NFR-USA-01 renders the dedicated mobile meter layout', async () => {
    vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input)
      if (url === '/api/toa-nha') return jsonResponse([{ id: 1, ten: 'Toà A' }])
      if (url === '/api/toa-nha/1/ky-thanh-toan') return jsonResponse([{ id: 8, nam: 2026, thang: 8, trangThai: 'DANG_MO' }])
      if (url.endsWith('/thieu-chi-so')) return jsonResponse([])
      return jsonResponse({ tongPhong: 1, daGhi: 0, phong: [{ id: 11, soPhong: '101', tang: 1, dichVu: [{ id: 21, tenDichVu: 'Điện', donVi: 'kWh', chiSoDau: '1240.00' }] }] })
    }))

    await renderScreen(true)

    await vi.waitFor(() => expect(container.querySelector('[data-testid="meter-screen"]')).not.toBeNull())
    expect(container.querySelector('[data-layout-variant="mobile"]')).not.toBeNull()
    expect(container.querySelector('[data-mobile-meter-list]')).not.toBeNull()
  })

  it('FR-MTR-02 calculates consumption immediately and advances focus after saving one room', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input)
      if (url === '/api/toa-nha') return jsonResponse([{ id: 1, ten: 'Toà A' }])
      if (url === '/api/toa-nha/1/ky-thanh-toan') return jsonResponse([{ id: 8, nam: 2026, thang: 8, trangThai: 'DANG_MO' }])
      if (url.endsWith('/chi-so') && init?.method === 'POST') return jsonResponse({ phongId: 11, chiSoDau: '1240.00', chiSoCuoi: '1252.75', mucTieuThu: '12.75' }, 201)
      return jsonResponse({
        tongPhong: 2,
        daGhi: 0,
        phong: [
          { id: 11, soPhong: '101', tang: 1, dichVu: [{ id: 21, tenDichVu: 'Điện', donVi: 'kWh', chiSoDau: '1240.00' }] },
          { id: 12, soPhong: '201', tang: 2, dichVu: [{ id: 21, tenDichVu: 'Điện', donVi: 'kWh', chiSoDau: '980.00' }] },
        ],
      })
    })
    vi.stubGlobal('fetch', fetchMock)

    await renderScreen()
    const firstInput = await vi.waitFor(() => container.querySelector('input[name="chiSoCuoi-11-21"]') as HTMLInputElement)

    await act(async () => {
      setInputValue(firstInput, '1252.75')
    })

    expect(container.querySelector('[data-dung="11-21"]')?.textContent).toBe('12,75')

    await act(async () => {
      firstInput.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
    })

    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledWith(
      '/api/toa-nha/1/ky-thanh-toan/8/chi-so',
      expect.objectContaining({ method: 'POST' }),
    ))
    await vi.waitFor(() => expect(document.activeElement).toBe(container.querySelector('input[name="chiSoCuoi-12-21"]')))
    expect(container.textContent).toContain('đã ghi 1/2 công tơ')
  })

  it('FR-MTR-02 keeps room progress incomplete until every metered service in that room is saved', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input)
      if (url === '/api/toa-nha') return jsonResponse([{ id: 1, ten: 'Toà A' }])
      if (url === '/api/toa-nha/1/ky-thanh-toan') return jsonResponse([{ id: 8, nam: 2026, thang: 8, trangThai: 'DANG_MO' }])
      if (url.endsWith('/chi-so') && init?.method === 'POST') {
        const body = JSON.parse(String(init.body))
        if (body.dichVuId === 21) {
          return jsonResponse({ phongId: 11, dichVuId: 21, chiSoDau: '1240.00', chiSoCuoi: '1252.75', mucTieuThu: '12.75' }, 201)
        }
        return jsonResponse({ phongId: 11, dichVuId: 22, chiSoDau: '45.00', chiSoCuoi: '51.25', mucTieuThu: '6.25' }, 201)
      }
      return jsonResponse({
        tongPhong: 1,
        daGhi: 0,
        phong: [
          {
            id: 11,
            soPhong: '101',
            tang: 1,
            dichVu: [
              { id: 21, tenDichVu: 'Điện', donVi: 'kWh', chiSoDau: '1240.00' },
              { id: 22, tenDichVu: 'Nước', donVi: 'm3', chiSoDau: '45.00' },
            ],
          },
        ],
      })
    })
    vi.stubGlobal('fetch', fetchMock)

    await renderScreen()
    const dienInput = await vi.waitFor(() => container.querySelector('input[name="chiSoCuoi-11-21"]') as HTMLInputElement)
    const nuocInput = await vi.waitFor(() => container.querySelector('input[name="chiSoCuoi-11-22"]') as HTMLInputElement)

    await act(async () => {
      setInputValue(dienInput, '1252.75')
    })

    await act(async () => {
      dienInput.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
    })

    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledWith(
      '/api/toa-nha/1/ky-thanh-toan/8/chi-so',
      expect.objectContaining({ method: 'POST' }),
    ))
    expect(container.textContent).toContain('đã ghi 1/2 công tơ')

    await act(async () => {
      setInputValue(nuocInput, '51.25')
    })

    await act(async () => {
      nuocInput.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
    })

    await vi.waitFor(() => expect(container.textContent).toContain('đã ghi 2/2 công tơ'))
  })

  it('FR-MTR-04 presents exact anomalous-consumption details and saves only after confirmation', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input)
      if (url === '/api/toa-nha') return jsonResponse([{ id: 1, ten: 'Toà A' }])
      if (url === '/api/toa-nha/1/ky-thanh-toan') return jsonResponse([{ id: 8, nam: 2026, thang: 8, trangThai: 'DANG_MO' }])
      if (url.endsWith('/chi-so') && init?.method === 'POST') {
        return jsonResponse({
          phongId: 11,
          dichVuId: 21,
          chiSoDau: '136.00',
          chiSoCuoi: '160.00',
          mucTieuThu: '24.00',
          coThayCongTo: false,
          canhBaoTieuThuBatThuong: {
            coCanhBao: true,
            thongBaoCanhBao: 'Mức tiêu thụ tháng này là 24.00, trung bình ba tháng trước là 12.00, gấp 2.00 lần.',
            mucTieuThuKyNay: '24.00',
            trungBinhBaKyTruoc: '12.00',
            gapTrungBinh: '2.00',
            nguongCanhBao: '1.50',
          },
        }, 201)
      }
      return jsonResponse({
        tongPhong: 1,
        daGhi: 0,
        phong: [{
          id: 11,
          soPhong: '101',
          tang: 1,
          dichVu: [{
            id: 21,
            tenDichVu: 'Điện',
            donVi: 'kWh',
            chiSoDau: '136.00',
            coThayCongTo: false,
            thongTinCanhBaoTieuThu: {
              soKyLichSu: 3,
              trungBinhBaKyTruoc: '12.00',
              nguongCanhBao: '1.50',
            },
          }],
        }],
      })
    })
    vi.stubGlobal('fetch', fetchMock)

    await renderScreen()
    const input = await vi.waitFor(() => container.querySelector('input[name="chiSoCuoi-11-21"]') as HTMLInputElement)

    await act(async () => {
      setInputValue(input, '160.00')
    })

    expect(container.textContent).toContain('Mức tiêu thụ tháng này là 24.00, trung bình ba tháng trước là 12.00, gấp 2.00 lần.')
    expect(container.querySelector('[role="alert"]')?.textContent).toContain('24.00')
    expect(fetchMock).not.toHaveBeenCalledWith(
      '/api/toa-nha/1/ky-thanh-toan/8/chi-so',
      expect.objectContaining({ method: 'POST' }),
    )

    const confirmButton = container.querySelector('button[data-confirm-warning-key="11-21"]') as HTMLButtonElement
    await act(async () => {
      confirmButton.click()
    })

    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledWith(
      '/api/toa-nha/1/ky-thanh-toan/8/chi-so',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({ phongId: 11, dichVuId: 21, chiSoCuoi: '160.00', coThayCongTo: false, xacNhanCanhBao: true }),
      }),
    ))
  })

  it('FR-MTR-04 re-saves a persisted acknowledged anomaly without showing confirmation again', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input)
      if (url === '/api/toa-nha') return jsonResponse([{ id: 1, ten: 'Toà A' }])
      if (url === '/api/toa-nha/1/ky-thanh-toan') return jsonResponse([{ id: 8, nam: 2026, thang: 8, trangThai: 'DANG_MO' }])
      if (url.endsWith('/chi-so') && init?.method === 'POST') {
        return jsonResponse({
          phongId: 11,
          dichVuId: 21,
          chiSoDau: '136.00',
          chiSoCuoi: '160.00',
          mucTieuThu: '24.00',
          coThayCongTo: false,
          canhBaoTieuThuBatThuong: {
            coCanhBao: true,
          },
        }, 201)
      }
      return jsonResponse({
        tongPhong: 1,
        daGhi: 1,
        phong: [{
          id: 11,
          soPhong: '101',
          tang: 1,
          dichVu: [{
            id: 21,
            tenDichVu: 'Điện',
            donVi: 'kWh',
            chiSoDau: '136.00',
            chiSoCuoi: '160.00',
            mucTieuThu: '24.00',
            coThayCongTo: false,
            daXacNhanCanhBao: true,
            thongTinCanhBaoTieuThu: {
              soKyLichSu: 3,
              trungBinhBaKyTruoc: '12.00',
              nguongCanhBao: '1.50',
            },
          }],
        }],
      })
    })
    vi.stubGlobal('fetch', fetchMock)

    await renderScreen()
    await moSua()

    expect(container.querySelector('button[data-confirm-warning-key="11-21"]')).toBeNull()
    const saveButton = await vi.waitFor(() => container.querySelector('button[data-save-key="11-21"]') as HTMLButtonElement)
    expect(saveButton.disabled).toBe(false)

    await act(async () => {
      saveButton.click()
    })

    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledWith(
      '/api/toa-nha/1/ky-thanh-toan/8/chi-so',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({ phongId: 11, dichVuId: 21, chiSoCuoi: '160', coThayCongTo: false }),
      }),
    ))
  })

  it('FR-MTR-06 exposes a camera-capture input for meter photos', async () => {
    vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input)
      if (url === '/api/toa-nha') return jsonResponse([{ id: 1, ten: 'Toà A' }])
      if (url === '/api/toa-nha/1/ky-thanh-toan') return jsonResponse([{ id: 8, nam: 2026, thang: 8, trangThai: 'DANG_MO' }])
      return jsonResponse({
        tongPhong: 1,
        daGhi: 0,
        phong: [
          { id: 11, soPhong: '101', tang: 1, dichVu: [{ id: 21, tenDichVu: 'Điện', donVi: 'kWh', chiSoDau: '1240.00' }] },
        ],
      })
    }))

    await renderScreen()
    await moSua()

    const photoInput = await vi.waitFor(() => container.querySelector('input[name="anhCongTo-11-21"]') as HTMLInputElement)
    expect(photoInput.type).toBe('file')
    expect(photoInput.accept).toBe('image/*')
    expect(photoInput.getAttribute('capture')).toBe('environment')
  })

  it('FR-MTR-08 shows missing rooms and jumps to the matching room input when selected', async () => {
    const missingRooms = [{ id: 11, soPhong: '101', tang: 1 }]
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input)
      if (url === '/api/toa-nha') return jsonResponse([{ id: 1, ten: 'Toà A' }])
      if (url === '/api/toa-nha/1/ky-thanh-toan') return jsonResponse([{ id: 8, nam: 2026, thang: 8, trangThai: 'DANG_MO' }])
      if (url === '/api/toa-nha/1/ky-thanh-toan/8/thieu-chi-so') return jsonResponse(missingRooms)
      if (url === '/api/toa-nha/1/ky-thanh-toan/8/chot' && init?.method === 'POST') {
        return jsonResponse(missingRooms, 409)
      }
      return jsonResponse({
        tongPhong: 1,
        daGhi: 0,
        phong: [
          { id: 11, soPhong: '101', tang: 1, dichVu: [{ id: 21, tenDichVu: 'Điện', donVi: 'kWh', chiSoDau: '1240.00' }] },
        ],
      })
    })
    vi.stubGlobal('fetch', fetchMock)

    await renderScreen()
    await vi.waitFor(() => expect(container.textContent).toContain('Phòng còn thiếu'))
    await vi.waitFor(() => expect(container.textContent).toContain('101'))

    const roomButton = await vi.waitFor(() => container.querySelector('button[data-missing-room-key="11"]') as HTMLButtonElement)
    await act(async () => {
      roomButton.click()
    })

    expect(document.activeElement).toBe(container.querySelector('input[name="chiSoCuoi-11-21"]'))

    const closeButton = await vi.waitFor(() => container.querySelector('button[data-close-period]') as HTMLButtonElement)
    await act(async () => {
      closeButton.click()
    })

    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledWith(
      '/api/toa-nha/1/ky-thanh-toan/8/chot',
      expect.objectContaining({ method: 'POST' }),
    ))
    await vi.waitFor(() => expect(container.textContent).toContain('Phòng còn thiếu'))
  })

  it('anNutChot ẩn nút Khoá chỉ số nhưng vẫn tải dữ liệu tháng', async () => {
    vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input)
      if (url === '/api/toa-nha') return jsonResponse([{ id: 1, ten: 'Toà A' }])
      if (url === '/api/toa-nha/1/ky-thanh-toan') return jsonResponse([{ id: 8, nam: 2026, thang: 8, trangThai: 'DANG_MO' }])
      if (url.endsWith('/thieu-chi-so')) return jsonResponse([])
      return jsonResponse({ tongPhong: 0, daGhi: 0, phong: [] })
    }))
    root = createRoot(container)
    await act(async () => root.render(<GhiChiSo token="meter-token" anNutChot />))
    await vi.waitFor(() => expect(container.textContent).toContain('Không có phòng đủ điều kiện'))
    expect(container.querySelector('button[data-close-period]')).toBeNull()
  })

  it('FR-MTR-08 blocks closing when the selected period is already closed', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input)
      if (url === '/api/toa-nha') return jsonResponse([{ id: 1, ten: 'Toà A' }])
      if (url === '/api/toa-nha/1/ky-thanh-toan') return jsonResponse([{ id: 8, nam: 2026, thang: 8, trangThai: 'DA_CHOT' }])
      if (url === '/api/toa-nha/1/ky-thanh-toan/8/thieu-chi-so') return jsonResponse([])
      return jsonResponse({
        tongPhong: 1,
        daGhi: 1,
        phong: [
          { id: 11, soPhong: '101', tang: 1, dichVu: [{ id: 21, tenDichVu: 'Điện', donVi: 'kWh', chiSoDau: '1240.00', chiSoCuoi: '1250.00', mucTieuThu: '10.00', coThayCongTo: false }] },
        ],
      })
    })
    vi.stubGlobal('fetch', fetchMock)

    await renderScreen()

    const closeButton = await vi.waitFor(() => container.querySelector('button[data-close-period]') as HTMLButtonElement)
    expect(closeButton.disabled).toBe(false)
    expect(closeButton.getAttribute('aria-disabled')).toBe('true')
    closeButton.focus()
    expect(document.activeElement).toBe(closeButton)
  })

  it('FR-MTR-03 blocks lower readings until replacement meter is declared', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input)
      if (url === '/api/toa-nha') return jsonResponse([{ id: 1, ten: 'Toà A' }])
      if (url === '/api/toa-nha/1/ky-thanh-toan') return jsonResponse([{ id: 8, nam: 2026, thang: 8, trangThai: 'DANG_MO' }])
      if (url.endsWith('/chi-so') && init?.method === 'POST') {
        return jsonResponse({
          phongId: 11, dichVuId: 21, chiSoDau: '1240.00', chiSoCuoi: '1239.99', mucTieuThu: '1239.99', coThayCongTo: true,
          chiSoCuoiCongToCu: '1240.00', chiSoDauCongToMoi: '0.00',
        }, 201)
      }
      return jsonResponse({
        tongPhong: 1,
        daGhi: 0,
        phong: [
          { id: 11, soPhong: '101', tang: 1, dichVu: [{ id: 21, tenDichVu: 'Điện', donVi: 'kWh', chiSoDau: '1240.00' }] },
        ],
      })
    })
    vi.stubGlobal('fetch', fetchMock)

    await renderScreen()
    const input = await vi.waitFor(() => container.querySelector('input[name="chiSoCuoi-11-21"]') as HTMLInputElement)
    await moSua()
    const replacementCheckbox = await vi.waitFor(() => container.querySelector('input[name="coThayCongTo-11-21"]') as HTMLInputElement)
    const saveButton = await vi.waitFor(() => container.querySelector('button[data-save-key="11-21"]') as HTMLButtonElement)

    await act(async () => {
      setInputValue(input, '1239.99')
    })

    expect(container.textContent).toContain("Chỉ số mới không được nhỏ hơn chỉ số cũ (1240.00). Nếu vừa thay công tơ, hãy chọn 'Thay công tơ'.")
    expect(saveButton.disabled).toBe(false)
    expect(saveButton.getAttribute('aria-disabled')).toBe('true')

    await act(async () => {
      input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
    })

    expect(fetchMock).not.toHaveBeenCalledWith(
      '/api/toa-nha/1/ky-thanh-toan/8/chi-so',
      expect.objectContaining({ method: 'POST' }),
    )

    await act(async () => {
      replacementCheckbox.click()
    })

    expect(container.textContent).not.toContain("Chỉ số mới không được nhỏ hơn chỉ số cũ (1240.00). Nếu vừa thay công tơ, hãy chọn 'Thay công tơ'.")
    const chiSoCuoiCongToCu = container.querySelector('input[name="chiSoCuoiCongToCu-11-21"]') as HTMLInputElement
    const chiSoDauCongToMoi = container.querySelector('input[name="chiSoDauCongToMoi-11-21"]') as HTMLInputElement
    await act(async () => {
      setInputValue(chiSoCuoiCongToCu, '1240.00')
      setInputValue(chiSoDauCongToMoi, '0.00')
    })
    expect(saveButton.disabled).toBe(false)

    await act(async () => {
      saveButton.click()
    })

    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledWith(
      '/api/toa-nha/1/ky-thanh-toan/8/chi-so',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({
          phongId: 11, dichVuId: 21, chiSoCuoi: '1239.99', coThayCongTo: true,
          chiSoCuoiCongToCu: '1240.00', chiSoDauCongToMoi: '0.00',
        }),
      }),
    ))
  })

  it('FR-MTR-09 CR-004 BR-09 reveals replacement inputs and saves their two-segment consumption through JSON', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input)
      if (url === '/api/toa-nha') return jsonResponse([{ id: 1, ten: 'Toà A' }])
      if (url === '/api/toa-nha/1/ky-thanh-toan') return jsonResponse([{ id: 8, nam: 2026, thang: 8, trangThai: 'DANG_MO' }])
      if (url.endsWith('/chi-so') && init?.method === 'POST') return jsonResponse({
        phongId: 11, dichVuId: 21, chiSoDau: '1240.00', chiSoCuoi: '15.25', mucTieuThu: '50.75', coThayCongTo: true,
        chiSoCuoiCongToCu: '1275.50', chiSoDauCongToMoi: '0.00',
      }, 201)
      return jsonResponse({
        tongPhong: 1,
        daGhi: 0,
        phong: [{ id: 11, soPhong: '101', tang: 1, dichVu: [{ id: 21, tenDichVu: 'Điện', donVi: 'kWh', chiSoDau: '1240.00', coThayCongTo: false }] }],
      })
    })
    vi.stubGlobal('fetch', fetchMock)

    await renderScreen()
    expect(container.querySelector('input[name="chiSoCuoiCongToCu-11-21"]')).toBeNull()
    expect(container.querySelector('input[name="chiSoDauCongToMoi-11-21"]')).toBeNull()

    await moSua()
    const checkbox = await vi.waitFor(() => container.querySelector('input[name="coThayCongTo-11-21"]') as HTMLInputElement)
    await act(async () => checkbox.click())

    const chiSoCuoi = container.querySelector('input[name="chiSoCuoi-11-21"]') as HTMLInputElement
    const chiSoCuoiCongToCu = container.querySelector('input[name="chiSoCuoiCongToCu-11-21"]') as HTMLInputElement
    const chiSoDauCongToMoi = container.querySelector('input[name="chiSoDauCongToMoi-11-21"]') as HTMLInputElement
    expect(chiSoCuoiCongToCu).toBeTruthy()
    expect(chiSoDauCongToMoi).toBeTruthy()

    await act(async () => {
      setInputValue(chiSoCuoi, '15.25')
      setInputValue(chiSoCuoiCongToCu, '1275.50')
      setInputValue(chiSoDauCongToMoi, '0.00')
    })

    expect(container.querySelector('[data-dung="11-21"]')?.textContent).toBe('50,75')
    await act(async () => (container.querySelector('button[data-save-key="11-21"]') as HTMLButtonElement).click())

    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledWith(
      '/api/toa-nha/1/ky-thanh-toan/8/chi-so',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({
          phongId: 11, dichVuId: 21, chiSoCuoi: '15.25', coThayCongTo: true,
          chiSoCuoiCongToCu: '1275.50', chiSoDauCongToMoi: '0.00',
        }),
      }),
    ))
  })

  it('FR-MTR-03 re-saves a server-marked replacement meter with its persisted flag', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input)
      if (url === '/api/toa-nha') return jsonResponse([{ id: 1, ten: 'Toà A' }])
      if (url === '/api/toa-nha/1/ky-thanh-toan') return jsonResponse([{ id: 8, nam: 2026, thang: 8, trangThai: 'DANG_MO' }])
      if (url.endsWith('/chi-so') && init?.method === 'POST') {
        return jsonResponse({
          phongId: 11, dichVuId: 21, chiSoDau: '1240.00', chiSoCuoi: '1239.99', mucTieuThu: '1239.99', coThayCongTo: true,
          chiSoCuoiCongToCu: '1240.00', chiSoDauCongToMoi: '0.00',
        }, 201)
      }
      return jsonResponse({
        tongPhong: 1,
        daGhi: 1,
        phong: [
          {
            id: 11, soPhong: '101', tang: 1,
            dichVu: [{
              id: 21, tenDichVu: 'Điện', donVi: 'kWh', chiSoDau: '1240.00', chiSoCuoi: '1239.99', coThayCongTo: true,
              chiSoCuoiCongToCu: '1240.00', chiSoDauCongToMoi: '0.00',
            }],
          },
        ],
      })
    })
    vi.stubGlobal('fetch', fetchMock)

    const savePromise = new Promise<void>((resolve, reject) => {
      let timeoutId: ReturnType<typeof setTimeout> | undefined
      const observer = new MutationObserver(() => {
        const input = container.querySelector('input[name="chiSoCuoi-11-21"]')
        const saveButton = container.querySelector('button[data-save-key="11-21"]')
        // Nút Lưu từng công tơ nằm trong hàng phụ: phải mở "Ảnh, thay công tơ" mới có.
        if (!saveButton) container.querySelector<HTMLButtonElement>('button[aria-label^="Ảnh và thay công tơ"]')?.click()
        if (!(input instanceof HTMLInputElement) || !(saveButton instanceof HTMLButtonElement)) return
        if (input.value !== '1239.99') {
          setInputValue(input, '1239.99')
          return
        }
        if (saveButton.disabled) return
        observer.disconnect()
        if (timeoutId !== undefined) clearTimeout(timeoutId)
        saveButton.click()
        resolve()
      })
      observer.observe(container, { childList: true, subtree: true, attributes: true })
      timeoutId = setTimeout(() => {
        observer.disconnect()
        reject(new Error('server-marked replacement meter was not saved'))
      }, 1000)
    })

    root = createRoot(container)
    root.render(<GhiChiSo token="meter-token" />)
    await savePromise

    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledWith(
      '/api/toa-nha/1/ky-thanh-toan/8/chi-so',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({
          phongId: 11, dichVuId: 21, chiSoCuoi: '1239.99', coThayCongTo: true,
          chiSoCuoiCongToCu: '1240.00', chiSoDauCongToMoi: '0.00',
        }),
      }),
    ))
  })

  it('NFR-USA-01 mobile only warns when consumption exceeds the backend threshold, not a fixed 1.5 ratio', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input)
      if (url === '/api/toa-nha') return jsonResponse([{ id: 1, ten: 'Toà A' }])
      if (url === '/api/toa-nha/1/ky-thanh-toan') return jsonResponse([{ id: 8, nam: 2026, thang: 8, trangThai: 'DANG_MO' }])
      if (url.endsWith('/thieu-chi-so')) return jsonResponse([])
      return jsonResponse({
        tongPhong: 1,
        daGhi: 0,
        phong: [{
          id: 11,
          soPhong: '101',
          tang: 1,
          dichVu: [{ id: 21, tenDichVu: 'Điện', donVi: 'kWh', chiSoDau: '100.00', thongTinCanhBaoTieuThu: { soKyLichSu: 3, trungBinhBaKyTruoc: '12.00', nguongCanhBao: '2.00' } }],
        }],
      })
    })
    vi.stubGlobal('fetch', fetchMock)

    await renderScreen(true)
    const input = await vi.waitFor(() => container.querySelector('input[name="chiSoCuoi-11-21"]') as HTMLInputElement)

    await act(async () => setInputValue(input, '121.60'))
    expect(container.textContent).toContain('TB 3 tháng 12 kWh')
    expect(container.querySelector('[role="alert"]')).toBeNull()

    await act(async () => setInputValue(input, '125'))
    expect(container.querySelector('[role="alert"]')?.textContent).toContain('Cao gấp 2,1 lần trung bình.')
  })

  it('NFR-USA-01 mobile primary button names the next meter or room after saving', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input)
      if (url === '/api/toa-nha') return jsonResponse([{ id: 1, ten: 'Toà A' }])
      if (url === '/api/toa-nha/1/ky-thanh-toan') return jsonResponse([{ id: 8, nam: 2026, thang: 8, trangThai: 'DANG_MO' }])
      if (url.endsWith('/thieu-chi-so')) return jsonResponse([])
      if (url.endsWith('/chi-so') && init?.method === 'POST') return jsonResponse({ phongId: 11, dichVuId: 21, chiSoDau: '1240.00', chiSoCuoi: '1252.00', mucTieuThu: '12.00', coThayCongTo: false }, 201)
      return jsonResponse({
        tongPhong: 2,
        daGhi: 0,
        phong: [
          { id: 11, soPhong: '101', tang: 1, dichVu: [{ id: 21, tenDichVu: 'Điện', donVi: 'kWh', chiSoDau: '1240.00' }, { id: 22, tenDichVu: 'Nước', donVi: 'm3', chiSoDau: '45.00' }] },
          { id: 12, soPhong: '201', tang: 2, dichVu: [{ id: 21, tenDichVu: 'Điện', donVi: 'kWh', chiSoDau: '980.00' }] },
        ],
      })
    })
    vi.stubGlobal('fetch', fetchMock)

    await renderScreen(true)
    const saveButton = await vi.waitFor(() => container.querySelector('button[data-save-key="11-21"]') as HTMLButtonElement)
    expect(saveButton.textContent).toContain('Lưu, sang 101 · Nước')

    await act(async () => setInputValue(container.querySelector('input[name="chiSoCuoi-11-21"]') as HTMLInputElement, '1252'))
    await act(async () => saveButton.click())

    await vi.waitFor(() => expect(container.querySelector('button[data-save-key="11-22"]')?.textContent).toContain('Lưu, sang 201 · Điện'))
    await vi.waitFor(() => expect(document.activeElement).toBe(container.querySelector('input[name="chiSoCuoi-11-22"]')))
  })
  describe('quản lý trong bước Ghi chỉ số', () => {
    const dv = (id: number, chiSoCuoi: string | null = null) => ({ id, tenDichVu: id === 25 ? 'Gas' : 'Nước', donVi: 'm³', chiSoDau: '0', chiSoCuoi, coThayCongTo: false })
    const rooms = [
      { id: 11, soPhong: '101', tang: 1, dichVu: [dv(22, '0')] },
      { id: 12, soPhong: '201', tang: 2, dichVu: [dv(22), dv(21), dv(25)] },
      { id: 13, soPhong: '301', tang: 3, dichVu: [dv(21), dv(22)] },
    ]
    const o = (key: string) => container.querySelector<HTMLInputElement>(`input[name="chiSoCuoi-${key}"]`)!
    const nut = (nhan: string) => [...container.querySelectorAll('button')].find(b => b.textContent?.trim().startsWith(nhan))!
    const bam = async (b: HTMLElement) => act(async () => { b.focus(); b.click() })
    const nhap = (key: string, value: string) => act(async () => setInputValue(o(key), value))
    async function mo(mobile = false, locked = false, canhBao = false) {
      const writes: Array<{ url: string; phongId: number; dichVuId: number; chiSoCuoi: string; xacNhanCanhBao?: boolean }> = []
      let failWater = mobile
      vi.stubGlobal('fetch', vi.fn(async (req: RequestInfo | URL, init?: RequestInit) => {
        const url = String(req)
        if (url === '/api/toa-nha') return jsonResponse([{ id: 1, ten: 'Toà A' }])
        if (url.endsWith('/ky-thanh-toan')) return jsonResponse([{ id: 8, nam: 2026, thang: 8, trangThai: locked ? 'DA_CHOT' : 'DANG_MO' }])
        if (url.endsWith('/thieu-chi-so')) return jsonResponse([])
        if (init?.method === 'POST') {
          const body = JSON.parse(String(init.body))
          writes.push({ url, ...body })
          if (body.dichVuId === 21 && failWater) { failWater = false; return jsonResponse({ thongBao: 'Không lưu được nước 21' }, 500) }
          return jsonResponse({ ...body, chiSoDau: '0', mucTieuThu: body.chiSoCuoi }, 201)
        }
        const phong = structuredClone(rooms)
        if (canhBao) Object.assign(phong[1].dichVu[2], { thongTinCanhBaoTieuThu: { trungBinhBaKyTruoc: '2', nguongCanhBao: '3' } })
        return jsonResponse({ tongPhong: 3, daGhi: 1, phong })
      }))
      root = createRoot(container)
      await act(async () => root.render(<GhiChiSo token="meter-token" vaiTro="QUAN_LY" anNutChot kyIdCoDinh={8} mobile={mobile} />))
      await vi.waitFor(() => expect(o('12-22')).not.toBeNull())
      return writes
    }

    it('desktop giới hạn Enter vào danh sách hiện và ánh xạ cột theo ID dù trùng tên', async () => {
      const writes = await mo()
      expect(container.querySelectorAll('table')).toHaveLength(1)
      expect(container.querySelectorAll('thead th[scope="colgroup"]')).toHaveLength(3)
      expect(o('12-21').getAttribute('aria-label')).toContain('nước #21')
      expect(o('12-22').getAttribute('aria-label')).toContain('nước #22')
      expect(o('11-22').value).toBe('0')
      await bam(nut('Còn thiếu'))
      expect(o('11-22')).toBeNull()
      await bam(nut('Đến ô thiếu'))
      const first = document.activeElement as HTMLInputElement
      expect(first.name).toMatch(/^chiSoCuoi-12-/)
      await act(async () => first.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })))
      expect(document.activeElement).toBe(o(first.name.replace('chiSoCuoi-12-', '13-')))
      expect(writes).toEqual([])
    })

    it('desktop chỉ xác nhận cảnh báo cho đúng công tơ, rồi khôi phục focus khi Escape', async () => {
      const writes = await mo(false, false, true)
      await nhap('12-25', '7')
      const detail = container.querySelector<HTMLButtonElement>('[aria-label="Chi tiết công tơ gas, phòng 201"]')!
      await bam(detail)
      const dialog = container.querySelector<HTMLDialogElement>('dialog[open]')!
      expect(dialog.querySelectorAll('[name^="coThayCongTo-"]')).toHaveLength(1)
      expect(dialog.querySelector('[name="coThayCongTo-12-25"]')).not.toBeNull()
      await bam(nut('Xác nhận và lưu'))
      expect(writes).toEqual([expect.objectContaining({ url: '/api/toa-nha/1/ky-thanh-toan/8/chi-so', dichVuId: 25, phongId: 12, chiSoCuoi: '7', xacNhanCanhBao: true })])
      if (!dialog.open) await bam(detail)
      await act(async () => document.activeElement?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })))
      expect(container.querySelector('dialog[open]')).toBeNull()
      expect(document.activeElement).toBe(detail)
    })

    it('mobile chỉ hiện một phòng, giữ nháp qua điều hướng/lọc và lưu một phần không chuyển phòng', async () => {
      const writes = await mo(true)
      expect(container.querySelectorAll('input[name^="chiSoCuoi-"]')).toHaveLength(3)
      expect(o('13-22')).toBeNull()
      await nhap('12-22', '0')
      await bam(nut('Sau'))
      expect(o('13-22')).not.toBeNull()
      await bam(nut('Còn thiếu'))
      await bam(nut('Trước'))
      expect(o('12-22').value).toBe('0')
      await bam(nut('Lưu'))
      expect(writes).toEqual([expect.objectContaining({ phongId: 12, dichVuId: 22, chiSoCuoi: '0' })])
      expect(o('12-21')).not.toBeNull()
      expect(o('13-22')).toBeNull()
    })

    it('mobile giữ lỗi dưới đúng ô, thử lại chỉ ô chưa được server xác nhận và đợi đủ mới sang phòng', async () => {
      const writes = await mo(true)
      await nhap('12-22', '1')
      await nhap('12-21', '2')
      await nhap('12-25', '3')
      const save = nut('Lưu')
      await act(async () => { save.click(); save.click() })
      expect(writes.at(-1)?.dichVuId).toBe(21)
      const loi = [...container.querySelectorAll('[role="alert"]')].find(e => e.textContent?.includes('Không lưu được nước 21'))!
      expect(o('12-21').getAttribute('aria-describedby')?.split(' ')).toContain(loi.id)
      expect(o('12-21').value).toBe('2')
      expect(o('12-25').value).toBe('3')
      expect(o('13-22')).toBeNull()
      const thanhCong = writes.slice(0, -1).map(p => p.dichVuId)
      await bam(nut('Lưu'))
      expect(writes.filter(p => p.dichVuId === 21)).toHaveLength(2)
      for (const id of thanhCong) expect(writes.filter(p => p.dichVuId === id)).toHaveLength(1)
      expect(writes.filter(p => p.dichVuId === 22)).toHaveLength(1)
      expect(writes.filter(p => p.dichVuId === 25)).toHaveLength(1)
      expect(o('13-22')).not.toBeNull()
    })

    it('mobile tháng đã khoá chỉ xem, không thể đổi số hay chọn ảnh', async () => {
      const writes = await mo(true, true)
      expect(o('12-22').disabled).toBe(true)
      expect(container.querySelector('input[type="file"]')).toBeNull()
      expect(container.querySelector('button[data-save-all]')).toBeNull()
      expect(container.textContent).toContain('Tháng này đã chốt')
      expect(writes).toEqual([])
    })
  })

  describe('x8 bước 1 Tháng tính tiền', () => {
    const duLieuHaiPhong = {
      tongPhong: 2,
      daGhi: 1,
      phong: [
        { id: 11, soPhong: '101', tang: 1, dichVu: [{ id: 21, tenDichVu: 'Điện', donVi: 'kWh', chiSoDau: '100.00', chiSoCuoi: '150.00', mucTieuThu: '50.00', coThayCongTo: false }] },
        { id: 12, soPhong: '201', tang: 2, dichVu: [{ id: 21, tenDichVu: 'Điện', donVi: 'kWh', chiSoDau: '980.00', coThayCongTo: false }, { id: 22, tenDichVu: 'Nước', donVi: 'm3', chiSoDau: '45.00', coThayCongTo: false }] },
      ],
    }
    const taoFetch = (postResponse: () => Response = () => jsonResponse({ phongId: 12, dichVuId: 21, chiSoDau: '980.00', chiSoCuoi: '1000.00', mucTieuThu: '20.00', coThayCongTo: false }, 201)) =>
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input)
        if (url === '/api/toa-nha') return jsonResponse([{ id: 1, ten: 'Toà A' }])
        if (url === '/api/toa-nha/1/ky-thanh-toan') return jsonResponse([{ id: 8, nam: 2026, thang: 8, trangThai: 'DANG_MO' }])
        if (url.endsWith('/thieu-chi-so')) return jsonResponse([])
        if (url.endsWith('/chi-so') && init?.method === 'POST') return postResponse()
        return jsonResponse(duLieuHaiPhong)
      })

    it('desktop: một bảng, phòng thiếu đứng đầu, ô nhập nằm trong hàng, chỉ một nút chính', async () => {
      vi.stubGlobal('fetch', taoFetch())
      await renderScreen()
      await vi.waitFor(() => expect(container.querySelector('#cong-to-12-21')).not.toBeNull())
      const bang = container.querySelector('table') as HTMLTableElement
      expect(bang.querySelector('#cong-to-12-21')).not.toBeNull()
      expect(bang.querySelector('#cong-to-12-21')?.tagName).toBe('INPUT')
      const phong = [...bang.querySelectorAll('tbody th[scope="row"]')].map((t) => t.textContent)
      expect(phong).toEqual(['201', '101'])
      expect(bang.textContent).toContain('Thiếu 2 công tơ')
      expect(bang.querySelector('tfoot')?.textContent).toContain('Cộng 1 phòng đã ghi')
      expect(container.querySelector('#cong-to-12-22')).not.toBeNull()
      expect(container.querySelectorAll('.btn-primary').length).toBe(1)
      expect(container.textContent).toContain('đã ghi 1/3 công tơ')
    })

    it('desktop: Enter chuyển focus sang ô cùng cột của phòng dưới', async () => {
      vi.stubGlobal('fetch', taoFetch())
      await renderScreen()
      const dien = await vi.waitFor(() => container.querySelector('#cong-to-12-21') as HTMLInputElement)
      await act(async () => dien.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })))
      expect(document.activeElement).toBe(container.querySelector('#cong-to-11-21'))
    })

    it('desktop: "Lưu k chỉ số" gửi từng ô đã nhập đúng URL và payload cũ', async () => {
      const fetchMock = taoFetch()
      vi.stubGlobal('fetch', fetchMock)
      await renderScreen()
      const dien = await vi.waitFor(() => container.querySelector('input[name="chiSoCuoi-12-21"]') as HTMLInputElement)
      const nuoc = container.querySelector('input[name="chiSoCuoi-12-22"]') as HTMLInputElement
      await act(async () => { setInputValue(dien, '1000'); setInputValue(nuoc, '50') })
      const nutLuu = container.querySelector('button[data-save-all]') as HTMLButtonElement
      expect(nutLuu.textContent).toBe('Lưu 2 chỉ số')
      await act(async () => nutLuu.click())
      await vi.waitFor(() => expect(fetchMock.mock.calls.filter(([, init]) => init?.method === 'POST').length).toBe(2))
      const bodies = fetchMock.mock.calls.filter(([, init]) => init?.method === 'POST').map(([url, init]) => [url, JSON.parse(String(init?.body))])
      expect(bodies[0]).toEqual(['/api/toa-nha/1/ky-thanh-toan/8/chi-so', { phongId: 12, dichVuId: 21, chiSoCuoi: '1000', coThayCongTo: false }])
      expect(bodies[1][1]).toEqual({ phongId: 12, dichVuId: 22, chiSoCuoi: '50', coThayCongTo: false })
    })

    it('desktop: anNutChot không render khối khoá chỉ số', async () => {
      vi.stubGlobal('fetch', taoFetch())
      root = createRoot(container)
      await act(async () => root.render(<GhiChiSo token="meter-token" anNutChot />))
      await vi.waitFor(() => expect(container.querySelector('#cong-to-12-21')).not.toBeNull())
      expect(container.querySelector('[data-close-period]')).toBeNull()
      expect(container.textContent).not.toContain('Khoá chỉ số')
    })

    it('mobile: một công tơ mỗi màn; "Lưu, sang" gọi API một lần rồi chuyển công tơ kế', async () => {
      const fetchMock = taoFetch()
      vi.stubGlobal('fetch', fetchMock)
      await renderScreen(true)
      const nut = await vi.waitFor(() => container.querySelector('button[data-save-key="12-21"]') as HTMLButtonElement)
      expect(container.querySelectorAll('input[name^="chiSoCuoi-"]').length).toBe(1)
      expect(container.textContent).toContain('Bước 1/4 Ghi chỉ số · 1/3')
      expect(nut.textContent).toBe('Lưu, sang 201 · Nước')
      const o = container.querySelector('input[name="chiSoCuoi-12-21"]') as HTMLInputElement
      expect(o.inputMode).toBe('numeric')
      await act(async () => setInputValue(o, '1000'))
      await act(async () => nut.click())
      await vi.waitFor(() => expect(container.querySelector('input[name="chiSoCuoi-12-22"]')).not.toBeNull())
      expect(fetchMock.mock.calls.filter(([, init]) => init?.method === 'POST').length).toBe(1)
      expect((container.querySelector('button[data-save-key="12-22"]') as HTMLElement).textContent).toBe('Lưu và xong')
    })

    it('mobile: lỗi API giữ nguyên công tơ và số đã nhập, báo lỗi dưới ô', async () => {
      vi.stubGlobal('fetch', taoFetch(() => jsonResponse({ message: 'Máy chủ bận' }, 500)))
      await renderScreen(true)
      const nut = await vi.waitFor(() => container.querySelector('button[data-save-key="12-21"]') as HTMLButtonElement)
      await act(async () => setInputValue(container.querySelector('input[name="chiSoCuoi-12-21"]') as HTMLInputElement, '1000'))
      await act(async () => nut.click())
      await vi.waitFor(() => expect(container.querySelector('.ghi-m-loi')).not.toBeNull())
      expect((container.querySelector('input[name="chiSoCuoi-12-21"]') as HTMLInputElement).value).toBe('1000')
      expect(container.querySelector('input[name="chiSoCuoi-12-22"]')).toBeNull()
    })
  })

})

// Mở hàng phụ (ảnh, thay công tơ, Lưu từng công tơ) của hàng đầu tiên.
async function moSua() {
  const nut = await vi.waitFor(() => container.querySelector('button[aria-label^="Ảnh và thay công tơ"]') as HTMLButtonElement)
  await act(async () => nut.click())
}

async function renderScreen(mobile = false) {
  root = createRoot(container)
  await act(async () => root.render(<GhiChiSo token="meter-token" mobile={mobile} />))
}

function setInputValue(input: HTMLInputElement, value: string) {
  const valueSetter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set
  valueSetter?.call(input, value)
  input.dispatchEvent(new Event('input', { bubbles: true }))
}

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
}
