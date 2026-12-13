// @vitest-environment jsdom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import QrPayos from './QrPayos'
import type { KetQuaTaoQrCoc, TinhTrangYeuCauPayos, YeuCauPayos } from './managementApi'

declare global { var IS_REACT_ACT_ENVIRONMENT: boolean | undefined }

const BAY_GIO = Date.parse('2026-12-12T10:00:00+07:00')
const yeuCau = (conLaiGiay: number): YeuCauPayos => ({
  id: 7, trangThai: 'CHO', soTien: '3250000.00', qrCode: '00020101021238570010A000000727012700069704220113VQRQT00012345678', checkoutUrl: 'https://checkout.example.test/abc',
  hetHanLuc: new Date(BAY_GIO + conLaiGiay * 1000).toISOString(), tenTkNhan: 'NGUYEN VAN A', cuoi4TkNhan: '8888',
})
const tt = (trangThai: TinhTrangYeuCauPayos['trangThai'], x: Partial<TinhTrangYeuCauPayos> = {}): TinhTrangYeuCauPayos => ({ trangThai, soTien: '3250000.00', daNhan: '0', hoaDonTrangThai: 'DA_PHAT_HANH', conNo: '3250000.00', hetHanLuc: '', ...x })

let container: HTMLDivElement, root: Root
const tien = async (ms: number) => { await act(async () => { await vi.advanceTimersByTimeAsync(ms) }) }
const ve = async (taoYeuCau: () => Promise<KetQuaTaoQrCoc>, layTinhTrang: (id: number) => Promise<TinhTrangYeuCauPayos>, onDaNhan = vi.fn(), thuCoc = false) => {
  await act(async () => root.render(<QrPayos taoYeuCau={taoYeuCau} layTinhTrang={layTinhTrang} onDaNhan={onDaNhan} thuCoc={thuCoc} />))
  await tien(0)
  return onDaNhan
}

describe('QrPayos', () => {
  beforeEach(() => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true
    vi.useFakeTimers({ now: BAY_GIO })
    container = document.createElement('div'); document.body.append(container); root = createRoot(container)
  })
  afterEach(async () => { await act(async () => root.unmount()); container.remove(); vi.useRealTimers() })

  it('vẽ QR từ qrCode ra data:image/svg+xml, hiện số tiền, tên TK nhận, đếm ngược; link payOS mở tab mới và không có iframe', async () => {
    await ve(async () => yeuCau(1800), async () => tt('CHO'))
    expect(container.querySelector('img[data-qr]')!.getAttribute('src')).toMatch(/^data:image\/svg\+xml;utf8,/)
    expect(decodeURIComponent(container.querySelector('img[data-qr]')!.getAttribute('src')!)).toContain('<svg')
    expect(container.querySelector('[data-qr-payos-so-tien]')!.textContent).toBe('3.250.000 ₫')
    expect(container.querySelector('[data-qr-payos-tk]')!.textContent).toContain('NGUYEN VAN A · ••••8888')
    expect(container.querySelector('[data-qr-payos-dem-nguoc]')!.textContent).toContain('30:00')
    await tien(5000)
    expect(container.querySelector('[data-qr-payos-dem-nguoc]')!.textContent).toContain('29:55')
    const lk = container.querySelector('a[data-qr-payos-mo]')!
    expect(lk.getAttribute('href')).toBe('https://checkout.example.test/abc')
    expect(lk.getAttribute('target')).toBe('_blank')
    expect(lk.getAttribute('rel')).toBe('noopener noreferrer')
    expect(container.querySelector('iframe')).toBeNull()
  })

  it('gắn nhãn Giả lập và mã đơn, không mở link, vẫn nhận cùng trạng thái polling', async () => {
    const demo = { ...yeuCau(1800), giaLap: true, orderCode: 100001, qrCode: 'LUMOR-DEMO:100001' }
    const hoi = vi.fn(async () => tt('DA_NHAN', { daNhan: '3250000.00', conNo: '0.00' }))
    const onDaNhan = await ve(async () => demo, hoi)
    expect(container.textContent).toContain('Giả lập')
    expect(container.textContent).toContain('100001')
    expect(container.querySelector('img[data-qr]')?.getAttribute('alt')).toContain('không dùng để chuyển tiền')
    expect(container.querySelector('a[data-qr-payos-mo]')).toBeNull()
    await tien(3000)
    expect(hoi).toHaveBeenCalledWith(7)
    expect(container.querySelector('[data-qr-payos-xong]')?.textContent).toContain('Giả lập')
    expect(onDaNhan).toHaveBeenCalledTimes(1)
    expect(onDaNhan).toHaveBeenCalledWith(expect.objectContaining({ trangThai: 'DA_NHAN' }), true)
  })

  it('hỏi mỗi 3 giây; DA_NHAN → báo thành công, gọi onDaNhan đúng một lần và dừng hỏi', async () => {
    const hoi = vi.fn<(id: number) => Promise<TinhTrangYeuCauPayos>>(async () => tt('CHO'))
    const taoYc = async () => yeuCau(1800)
    const onDaNhan = await ve(taoYc, hoi)
    await tien(3000); expect(hoi).toHaveBeenCalledTimes(1); expect(hoi).toHaveBeenCalledWith(7)
    await tien(3000); expect(hoi).toHaveBeenCalledTimes(2)
    hoi.mockResolvedValue(tt('DA_NHAN', { daNhan: '3250000.00', conNo: '0.00' }))
    await tien(3000)
    expect(container.querySelector('[data-qr-payos-xong]')!.textContent).toBe('Đã nhận 3.250.000 ₫ — hoá đơn đã thanh toán.')
    expect(onDaNhan).toHaveBeenCalledTimes(1)
    const n = hoi.mock.calls.length
    await tien(30_000)
    expect(hoi).toHaveBeenCalledTimes(n)
    expect(onDaNhan).toHaveBeenCalledTimes(1)
  })

  it('cọc đã đủ không tạo QR, tải lại hợp đồng mà không polling', async () => {
    const hoi = vi.fn(async () => tt('CHO'))
    const onDaNhan = await ve(async () => ({ id: null, trangThai: 'DA_COC', soTien: '0.00', qrCode: null, checkoutUrl: null, hetHanLuc: null }), hoi, vi.fn(), true)
    await tien(3000)
    expect(onDaNhan).toHaveBeenCalledTimes(1)
    expect(hoi).not.toHaveBeenCalled()
    expect(container.querySelector('img[data-qr]')).toBeNull()
    expect(container.textContent).toContain('Đã đủ cọc')
  })

  it('DA_NHAN của QR cọc báo sổ cọc đã cập nhật, không gọi nhầm là hoá đơn', async () => {
    const hoi = vi.fn(async () => tt('DA_NHAN', { daNhan: '3250000.00', conNo: '0.00' }))
    await ve(async () => yeuCau(1800), hoi, vi.fn(), true)
    await tien(3000)
    expect(container.querySelector('[data-qr-payos-xong]')!.textContent).toBe('Đã nhận 3.250.000 ₫ tiền cọc — sổ cọc đã cập nhật.')
  })

  it('nhận một phần → báo còn nợ và cho tạo QR cho phần còn lại', async () => {
    const tao = vi.fn(async () => yeuCau(1800))
    const onDaNhan = await ve(tao, async () => tt('DA_NHAN_MOT_PHAN', { daNhan: '1000000.00', conNo: '2250000.00' }))
    await tien(3000)
    expect(container.querySelector('[data-qr-payos-mot-phan]')!.textContent).toContain('Còn nợ 2.250.000 ₫')
    expect(onDaNhan).toHaveBeenCalledTimes(1)
    await act(async () => { [...container.querySelectorAll('button')].find((b) => b.textContent === 'Tạo QR cho phần còn lại')!.click() })
    await tien(0)
    expect(tao).toHaveBeenCalledTimes(2)
  })

  it('hết hạn → ngừng hỏi, mờ QR, hiện "Tạo QR mới"; bấm thì tạo yêu cầu mới', async () => {
    const hoi = vi.fn(async () => tt('CHO'))
    const tao = vi.fn().mockResolvedValueOnce(yeuCau(7)).mockResolvedValue(yeuCau(1800))
    await ve(tao, hoi)
    await tien(3000); expect(hoi).toHaveBeenCalledTimes(1)
    await tien(5000)
    expect(container.querySelector('[data-qr-payos-het-han]')!.textContent).toContain('đã hết hạn')
    expect(container.querySelector('img[data-qr]')!.className).toContain('nt-qr-het')
    const n = hoi.mock.calls.length
    await tien(30_000); expect(hoi).toHaveBeenCalledTimes(n)
    await act(async () => { [...container.querySelectorAll('button')].find((b) => b.textContent === 'Tạo QR mới')!.click() })
    await tien(0)
    expect(tao).toHaveBeenCalledTimes(2)
    expect(container.querySelector('[data-qr-payos-het-han]')).toBeNull()
    expect(container.querySelector('[data-qr-payos-dem-nguoc]')!.textContent).toMatch(/29:\d\d/) // hạn của yêu cầu mới tính từ giờ giả đã tiến
  })

  it('sau 10 phút tự ngừng hỏi (QR còn hạn) và cho Kiểm tra lại', async () => {
    const hoi = vi.fn(async () => tt('CHO'))
    await ve(async () => yeuCau(1800), hoi)
    await tien(10 * 60_000 + 3000)
    const n = hoi.mock.calls.length
    expect(container.querySelector('[data-qr-payos-cho]')!.textContent).toContain('Đã ngừng tự kiểm tra')
    await tien(30_000); expect(hoi).toHaveBeenCalledTimes(n)
    await act(async () => { [...container.querySelectorAll('button')].find((b) => b.textContent === 'Kiểm tra lại')!.click() })
    await tien(3000); expect(hoi.mock.calls.length).toBe(n + 1)
  })

  it('tạo yêu cầu lỗi → báo lỗi + Thử lại; lỗi mạng thoáng qua khi hỏi không làm mất QR', async () => {
    const tao = vi.fn().mockRejectedValueOnce(new Error('Tổ chức chưa bật payOS.')).mockResolvedValue(yeuCau(1800))
    const hoi = vi.fn().mockRejectedValueOnce(new Error('mạng')).mockResolvedValue(tt('CHO'))
    await ve(tao, hoi)
    expect(container.querySelector('[data-qr-payos-loi]')!.textContent).toContain('Tổ chức chưa bật payOS.')
    await act(async () => { [...container.querySelectorAll('button')].find((b) => b.textContent === 'Thử lại')!.click() })
    await tien(3000)
    expect(container.querySelector('img[data-qr]')).not.toBeNull()
    await tien(3000); expect(hoi).toHaveBeenCalledTimes(2)
  })

  it('DA_NHAN trả gộp nhiều hoá đơn → hiện mã đơn, các hoá đơn và nút Xem biên lai cho từng phiếu', async () => {
    const ttGop = tt('DA_NHAN', {
      daNhan: '7040000.00',
      conNo: '0.00',
      orderCode: 100245,
      coChiTietPhanBoXacMinh: true,
      hoaDon: [
        { hoaDonId: 1, maHoaDon: 'HD-103-10', thang: 10, nam: 2026, trangThaiHoaDon: 'DA_THANH_TOAN', soTienYeuCau: '2300000.00', soTienDaGhi: '2300000.00', conNo: '0.00', thanhToanId: 11, maBienLai: 'BL-11' },
        { hoaDonId: 2, maHoaDon: 'HD-103-11', thang: 11, nam: 2026, trangThaiHoaDon: 'DA_THANH_TOAN', soTienYeuCau: '4740000.00', soTienDaGhi: '4740000.00', conNo: '0.00', thanhToanId: 12, maBienLai: 'BL-12' },
      ],
      bienLai: [
        { thanhToanId: 11, maBienLai: 'BL-11', maHoaDon: 'HD-103-10', soTien: '2300000.00' },
        { thanhToanId: 12, maBienLai: 'BL-12', maHoaDon: 'HD-103-11', soTien: '4740000.00' },
      ],
    })
    await act(async () => root.render(<QrPayos token="t" taoYeuCau={async () => yeuCau(1800)} layTinhTrang={async () => ttGop} />))
    await tien(0)
    await tien(3000)
    expect(container.querySelector('[data-qr-payos-ma-don]')!.textContent).toContain('#100245')
    expect(container.querySelector('[data-qr-payos-hoa-don]')!.textContent).toContain('HD-103-10')
    expect(container.querySelector('[data-qr-payos-hoa-don]')!.textContent).toContain('HD-103-11')
    const btn = container.querySelector<HTMLButtonElement>('[data-xem-bien-lai]')!
    expect(btn.textContent).toContain('Xem biên lai (2 phiếu)')
    await act(async () => { btn.click() })
    expect(container.querySelector('[data-ds-bien-lai]')!.textContent).toContain('BL-11')
    expect(container.querySelector('[data-ds-bien-lai]')!.textContent).toContain('BL-12')
  })

  it('CAN_XU_LY → báo Cần xử lý kèm mã đơn và lý do thật, không bảo chuyển lại', async () => {
    const ttCanXuLy = tt('CAN_XU_LY', {
      daNhan: '3300000.00',
      orderCode: 100242,
      lyDoCanXuLy: 'Hoá đơn HD-302-12 đã huỷ khi tiền về (3.300.000 đ)',
    })
    await ve(async () => yeuCau(1800), async () => ttCanXuLy)
    await tien(3000)
    const box = container.querySelector('[data-qr-payos-can-xu-ly]')!
    expect(box.textContent).toContain('Cần xử lý')
    expect(box.textContent).toContain('#100242')
    expect(box.textContent).toContain('không cần chuyển lại')
    expect(box.textContent).toContain('HD-302-12 đã huỷ')
  })
})
