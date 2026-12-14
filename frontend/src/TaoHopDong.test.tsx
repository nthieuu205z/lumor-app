// @vitest-environment jsdom

import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import TaoHopDong, { tinhNgayKetThuc } from './TaoHopDong'
import { ToaDangChonProvider } from './toaDangChon'

declare global { var IS_REACT_ACT_ENVIRONMENT: boolean | undefined }

const TOA = { id: 3, maToa: 'T3', ten: 'An Nhiên Residence', diaChi: 'x', soTang: 2, ngayChotSo: 28, soNgayHanTt: 7, maNganHang: '', tkNganHang: '', nguongThatThoat: '1', batBuocAnhCongTo: false }
const phong = (id: number, soPhong: string, gia: string) => ({ id, toaNhaId: 3, soPhong, tang: 4, dienTich: '20', sucChua: 2, giaThueMacDinh: gia, loaiPhong: 'x', trangThai: 'TRONG', tenTrangThai: 'Trống' })
const PHONG = [phong(401, '401', '3600000'), phong(402, '402', '4000000')]
const NGUOI = [{ id: 7, hoTen: 'Lê Thu Trang', soDienThoai: '0900000007', soGiayTo: '012345678901', soGiayToChe: '********8901' }, { id: 8, hoTen: 'Chưa Giấy Tờ', soDienThoai: '0900000008' }]
const DICH_VU = [
  { id: 1, toaNhaId: 3, ten: 'Điện', cachTinh: 'x', cheDoGia: 'x', donVi: 'kWh', laDien: true, dangSuDung: true },
  { id: 2, toaNhaId: 3, ten: 'Nước', cachTinh: 'x', cheDoGia: 'x', donVi: 'm3', laDien: false, dangSuDung: true },
]
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { 'Content-Type': 'application/json' } })

describe('TaoHopDong một trang', () => {
  let container: HTMLDivElement
  let root: Root
  let fetchMock: ReturnType<typeof vi.fn>
  const dieuHuong = vi.fn()
  let hopDong: Response
  let taoHopDong: Response
  const trungNgay = 'Phòng 401 đang có hợp đồng #12 chiếm chỗ đến hết 2026-12-01.'

  beforeEach(() => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true
    localStorage.clear()
    dieuHuong.mockClear()
    hopDong = json([
      { id: 13, phongId: 403, ngayBatDau: '2024-12-01', ngayKetThuc: '2026-12-01', trangThai: 'HIEU_LUC' },
      { id: 14, phongId: 402, ngayBatDau: '2024-12-01', ngayKetThuc: '2040-12-01', trangThai: 'DA_THANH_LY' },
    ])
    taoHopDong = json({ id: 99 })
    fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
      if (url === '/api/hop-dong' && init?.method === 'POST') return taoHopDong
      if (url === '/api/hop-dong?toaNhaId=3') return hopDong
      if (url === '/api/toa-nha') return json([TOA])
      if (url === '/api/toa-nha/3/phong') return json([...PHONG, { ...phong(403, '403', '1'), trangThai: 'DANG_THUE' }])
      if (url === '/api/nguoi-thue') return json(NGUOI)
      if (url === '/api/toa-nha/3/dich-vu') return json(DICH_VU)
      return json([])
    })
    vi.stubGlobal('fetch', fetchMock)
    container = document.createElement('div')
    document.body.append(container)
    root = createRoot(container)
  })
  afterEach(() => { act(() => root.unmount()); container.remove(); vi.unstubAllGlobals() })

  async function mount(url: string, mobile = false) {
    window.history.replaceState({}, '', url)
    await act(async () => {
      root.render(
        <ToaDangChonProvider token="t" vaiTro="CHU" search={window.location.search}>
          <TaoHopDong token="t" vaiTro="CHU" mobile={mobile} thamSo={{}} dieuHuong={dieuHuong} />
        </ToaDangChonProvider>,
      )
    })
    await vi.waitFor(() => expect(container.querySelector('form')).not.toBeNull())
  }
  const chinh = () => container.querySelectorAll('.btn-primary')
  const nut = (nhan: string) => [...container.querySelectorAll('button')].find((b) => b.textContent === nhan) as HTMLButtonElement
  const go = async (el: Element, v: string) => {
    const proto = el instanceof HTMLSelectElement ? HTMLSelectElement.prototype : HTMLInputElement.prototype
    await act(async () => { Object.getOwnPropertyDescriptor(proto, 'value')!.set!.call(el, v); el.dispatchEvent(new Event(el instanceof HTMLSelectElement ? 'change' : 'input', { bubbles: true })) })
  }
  const nhap = (nhan: string) => [...container.querySelectorAll('label.field')].find((l) => l.querySelector('.label')?.textContent?.startsWith(nhan))!.querySelector('input, select')!
  const thieu = () => [...container.querySelectorAll('.hd-thieu li')].map((l) => l.textContent)
  const post = () => fetchMock.mock.calls.find((c) => c[1]?.method === 'POST')

  it('thiếu điều kiện: nút chính bị chặn, lý do và cột "Còn thiếu" liệt kê đúng, bấm không gửi gì', async () => {
    await mount('/hop-dong/moi?toaNhaId=3')
    expect(container.querySelector('h1')?.textContent).toBe('Tạo hợp đồng')
    expect(chinh()).toHaveLength(1)
    expect(chinh()[0].getAttribute('aria-disabled')).toBe('true')
    expect(container.querySelector('.ma-dautrang-act')?.textContent).toContain('Huỷ')
    expect(thieu()).toEqual(['Chưa chọn phòng', 'Chưa chọn người thuê', 'Chưa nhập giá thuê', 'Chưa nhập tiền cọc'])
    expect(container.textContent).toContain('Còn thiếu: phòng, người thuê, giá thuê, tiền cọc.')
    await act(async () => { chinh()[0].dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true })) })
    expect(post()).toBeUndefined()
  })

  it('tạo từ một hồ sơ điền đúng người và vẫn không tự gửi hợp đồng', async () => {
    await mount('/hop-dong/moi?toaNhaId=3&nguoiThueId=7')
    expect((container.querySelector('input[list]') as HTMLInputElement).value).toBe('Lê Thu Trang · 0900000007')
    expect(thieu()).not.toContain('Chưa chọn người thuê')
    expect(post()).toBeUndefined()
  })

  it('ngày giáp ranh bị loại; hôm sau chọn được phòng và điền giá/cọc như cũ', async () => {
    await mount('/hop-dong/moi?toaNhaId=3')
    await go(nhap('Ngày bắt đầu'), '2026-12-01')
    const opts = [...(nhap('Phòng') as HTMLSelectElement).options].map((o) => o.value)
    expect(opts).toEqual(['', '401', '402'])
    await go(nhap('Ngày bắt đầu'), '2026-12-02')
    expect(nhap('Phòng').querySelector('option[value="403"]')).not.toBeNull()
    await go(nhap('Phòng'), '401')
    expect((nhap('Giá thuê mỗi tháng') as HTMLInputElement).value).toBe('3.600.000')
    expect((nhap('Tiền cọc') as HTMLInputElement).value).toBe('7.200.000')
    expect(container.querySelector('[data-tong-thu]')?.textContent).toBe('10.800.000 ₫')
    await go(nhap('Tiền cọc'), '5000000')
    expect(container.querySelector('[data-tong-thu]')?.textContent).toBe('8.600.000 ₫')
    await go(nhap('Giá thuê mỗi tháng'), '4000000') // đã sửa cọc tay thì cọc không nhảy theo giá
    expect((nhap('Tiền cọc') as HTMLInputElement).value).toBe('5.000.000')
  })

  it('phòng điền sẵn bị chặn khi đổi ngày vào khoảng đã có hợp đồng', async () => {
    await mount('/hop-dong/moi?phongId=403&toaNhaId=3')
    await go(nhap('Ngày bắt đầu'), '2026-12-02')
    await go(nhap('Người thuê'), '0900000007')
    expect(chinh()[0].getAttribute('aria-disabled')).toBeNull()
    await go(nhap('Ngày bắt đầu'), '2026-12-01')
    expect(chinh()[0].getAttribute('aria-disabled')).toBe('true')
    expect(nhap('Phòng').getAttribute('aria-invalid')).toBe('true')
    await act(async () => { (chinh()[0] as HTMLElement).click() })
    expect(post()).toBeUndefined()
  })

  it.each([false, true])('409 cạnh nút gửi và giữ dữ liệu (mobile=%s)', async (mobile) => {
    taoHopDong = json({ thongBao: trungNgay }, 409)
    await mount('/hop-dong/moi?phongId=401&toaNhaId=3', mobile)
    await go(nhap('Người thuê'), '0900000007')
    await go(nhap('Tiền cọc'), '5000000')
    await act(async () => { (chinh()[0] as HTMLElement).click() })
    expect(post()?.[0]).toBe('/api/hop-dong')
    const khuNut = chinh()[0].closest(mobile ? '.ma-chandinh' : '.ma-dautrang-act')
    expect(khuNut?.querySelector('[role="alert"]')?.textContent).toContain(trungNgay)
    expect((nhap('Tiền cọc') as HTMLInputElement).value).toBe('5.000.000')
    expect((nhap('Người thuê') as HTMLInputElement).value).toBe('0900000007')
    expect(dieuHuong).not.toHaveBeenCalled()
  })

  it('không tải được hợp đồng: không xác nhận phòng trống, vẫn gửi để backend kiểm tra', async () => {
    hopDong = json({}, 503)
    await mount('/hop-dong/moi?phongId=403&toaNhaId=3')
    await go(nhap('Ngày bắt đầu'), '2026-12-02')
    await go(nhap('Người thuê'), '0900000007')
    expect(container.textContent).toContain('Chưa đối chiếu được lịch hợp đồng')
    expect(container.textContent).not.toContain('phòng đang trống')
    await act(async () => { (chinh()[0] as HTMLElement).click() })
    expect(post() ? JSON.parse(post()![1].body).phongId : null).toBe(403)
    expect(dieuHuong).toHaveBeenCalledWith('/hop-dong/99')
  })

  it('ngày kết thúc tự tính từ ngày bắt đầu và thời hạn', async () => {
    expect(tinhNgayKetThuc('2026-12-01', 12)).toBe('2027-11-30')
    expect(tinhNgayKetThuc('2026-12-01', 6)).toBe('2027-05-31')
    expect(tinhNgayKetThuc('2026-08-31', 6)).toBe('2027-02-27') // 31 → cuối tháng ngắn
    await mount('/hop-dong/moi?toaNhaId=3')
    await go(nhap('Ngày bắt đầu'), '2026-12-01')
    expect((nhap('Ngày kết thúc') as HTMLInputElement).value).toBe('2027-11-30')
    expect((nhap('Ngày kết thúc') as HTMLInputElement).disabled).toBe(true)
    await go(nhap('Thuê bao lâu'), '24')
    expect((nhap('Ngày kết thúc') as HTMLInputElement).value).toBe('2028-11-30')
  })

  it('đủ điều kiện: nút chính mở, POST đúng URL + payload như form cũ, xong mở hồ sơ hợp đồng', async () => {
    await mount('/hop-dong/moi?toaNhaId=3')
    await go(nhap('Phòng'), '401')
    await go(nhap('Người thuê'), 'Lê Thu Trang · 0900000007')
    expect(container.textContent).toContain('********8901')
    expect([...container.querySelectorAll('input')].map((i) => i.value)).not.toContain('012345678901')
    expect(container.querySelector('a[href="/nguoi-thue/7?tab=giay-to"]')?.textContent).toContain('Hồ sơ người thuê')
    await go(nhap('Ngày bắt đầu'), '2026-12-01')
    await go(nhap('Giá thuê mỗi tháng'), '3600000')
    const override = container.querySelector('input[aria-label="Giá riêng của Nước"]')!
    await go(override, '25.000 đ')
    await go(override, '25.00')
    await act(async () => (chinh()[0] as HTMLElement).click())
    expect(post()).toBeUndefined()
    await go(override, '25.000 ₫')
    expect(thieu()).toEqual(['Phòng, thời hạn, giá, dịch vụ đã đủ'])
    expect(chinh()[0].getAttribute('aria-disabled')).toBeNull()
    await act(async () => { (chinh()[0] as HTMLElement).click() })
    await vi.waitFor(() => expect(dieuHuong).toHaveBeenLastCalledWith('/hop-dong/99'))
    expect(post()![0]).toBe('/api/hop-dong')
    expect(JSON.parse(post()![1].body)).toEqual({
      phongId: 401, nguoiThueId: 7, ngayBatDau: '2026-12-01', ngayKetThuc: '2027-11-30', giaThue: '3600000', tienCoc: '7200000', soNgayBaoTruoc: 30,
      dichVuApDung: [{ dichVuId: 1, donGiaApDung: null }, { dichVuId: 2, donGiaApDung: '25000' }],
    })
  })

  it('người thuê chưa có giấy tờ vẫn tạo được; chỉ dẫn khai báo cư trú thay số nhập giả', async () => {
    await mount('/hop-dong/moi?phongId=401&toaNhaId=3')
    await go(nhap('Người thuê'), '0900000008')
    expect(chinh()[0].getAttribute('aria-disabled')).toBeNull()
    expect(container.textContent).toContain('Chưa cập nhật giấy tờ')
    expect(container.querySelector('a[href="/nguoi-thue/8?tab=giay-to"]')).not.toBeNull()
    const nhanNhap = [...container.querySelectorAll('label.field .label')].map((l) => l.textContent)
    expect(nhanNhap).not.toEqual(expect.arrayContaining([expect.stringMatching(/Số CCCD|Số người ở/)]))
    expect(container.textContent).toContain('Chưa có số người ở cho hợp đồng chưa tạo')
    expect(container.textContent).toContain('Thao tác khác → Người ở cùng → Thêm người ở cùng')
    await act(async () => { (chinh()[0] as HTMLElement).click() })
    expect(JSON.parse(post()![1].body)).toMatchObject({ phongId: 401, nguoiThueId: 8 })
    expect(dieuHuong).toHaveBeenCalledWith('/hop-dong/99')
  })

  it('?phongId= điền sẵn phòng', async () => {
    await mount('/hop-dong/moi?phongId=402&toaNhaId=3')
    expect((nhap('Phòng') as HTMLSelectElement).value).toBe('402')
    expect((nhap('Giá thuê mỗi tháng') as HTMLInputElement).value).toBe('4.000.000')
  })

  it('< 768: nút chính nằm trong chân dính, vẫn đúng 1 nút chính, "Thu khi ký" đứng trước chân', async () => {
    await mount('/hop-dong/moi?toaNhaId=3', true)
    expect(chinh()).toHaveLength(1)
    expect(chinh()[0].closest('.ma-chandinh')).not.toBeNull()
    expect(container.querySelector('.ma-dautrang-act')).toBeNull()
    const phai = container.querySelector('.hd-moi-phai')!
    expect(phai.children[0].textContent).toContain('Còn thiếu')
    expect(phai.children[1].textContent).toContain('Thu khi ký')
    expect(phai.lastElementChild?.className).toBe('ma-chandinh')
  })

  it('Huỷ khi đã nhập hỏi xác nhận, đồng ý thì về /hop-dong', async () => {
    await mount('/hop-dong/moi?phongId=401&toaNhaId=3')
    const hoi = vi.spyOn(window, 'confirm').mockReturnValue(false)
    await act(async () => { nut('Huỷ').click() })
    expect(hoi).toHaveBeenCalled()
    expect(dieuHuong).not.toHaveBeenCalled()
    hoi.mockReturnValue(true)
    await act(async () => { nut('Huỷ').click() })
    expect(dieuHuong).toHaveBeenCalledWith('/hop-dong')
  })
})
