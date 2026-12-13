// @vitest-environment jsdom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import HoSoPhong360 from './HoSoPhong360'

vi.mock('./dongHo', async (importOriginal) => ({ ...await importOriginal<typeof import('./dongHo')>(), homNayIso: () => '2026-12-14' }))
const toa = { id: 3, ten: 'Toà thử' }
const phong = { id: 13, toaNhaId: 3, soPhong: '101', tang: 1, dienTich: '20', giaThueMacDinh: '0', trangThai: 'DANG_THUE', tenTrangThai: 'Đang thuê' }
const hd = { id: 21, phongId: 13, soPhong: '101', nguoiThueId: 1, hoTenNguoiThue: 'Khách chính', trangThai: 'HIEU_LUC', ngayBatDau: '2026-12-01', ngayKetThuc: '2027-01-30', giaThue: '0', soNgayConLai: 47 }
const noc = (id: number, hoTenNguoiThue: string, trangThai = 'DA_DUYET', tuNgay = '2026-12-01', denNgay?: string) => ({ id, hopDongId: 21, nguoiThueId: id, hoTenNguoiThue, trangThai, tuNgay, denNgay, soDienThoai: '0912345678', soGiayToChe: 'GIAY-TO-QA' })
const json = (value: unknown, status = 200) => new Response(JSON.stringify(value), { status, headers: { 'Content-Type': 'application/json' } })
const urlNguoi = '/api/hop-dong/21/nguoi-o-cung'
let dsHopDong: (typeof hd)[]
let fetchMock: ReturnType<typeof vi.fn>
let ketQuaNguoi: () => Response
let host: HTMLDivElement
let root: ReturnType<typeof createRoot>

beforeEach(() => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true
  history.replaceState(null, '', '/phong/13?toaNhaId=3')
  dsHopDong = [hd, { ...hd, id: 99, trangThai: 'DA_THANH_LY' }, { ...hd, id: 88, phongId: 14 }]
  ketQuaNguoi = () => json([])
  fetchMock = vi.fn(async (url: string) => {
    if (url === '/api/toa-nha') return json([toa])
    if (url === '/api/toa-nha/3/phong') return json([phong])
    if (url === urlNguoi) return ketQuaNguoi()
    if (url.startsWith('/api/hop-dong?')) return json(dsHopDong)
    if (url.startsWith('/api/phong/')) return json({})
    return json([])
  })
  vi.stubGlobal('fetch', fetchMock)
  host = document.createElement('div'); document.body.append(host); root = createRoot(host)
})
afterEach(async () => { await act(async () => root.unmount()); host.remove(); vi.unstubAllGlobals() })
const ve = (token = 'qa', id = '13') => act(async () => root.render(<HoSoPhong360 token={token} vaiTro="QUAN_LY" mobile={false} thamSo={{ id }} dieuHuong={vi.fn()} />))
const nguoi = () => host.querySelector('[aria-labelledby="hs-nguoi-o"]')?.textContent

it('chỉ đọc hợp đồng hiện tại; tên người thuê chính, đã duyệt đang ở và chờ duyệt tách rõ', async () => {
  ketQuaNguoi = () => json([
    noc(1, 'Khách chính'), noc(2, 'Cư dân hiện tại', 'DA_DUYET', '2026-12-01', '2026-12-14'),
    noc(3, 'Đề nghị mới', 'CHO_DUYET'), noc(4, 'Đã hết kỳ ở', 'DA_DUYET', '2026-12-01', '2026-12-13'),
    noc(5, 'Chưa tới ngày vào', 'DA_DUYET', '2026-12-15'), noc(6, 'Đã từ chối', 'TU_CHOI'), noc(7, 'Đã rời phòng', 'DA_ROI_DI'),
  ])
  await ve()
  expect(nguoi()).toContain('Người thuê chính')
  expect(nguoi()?.match(/Khách chính/g)).toHaveLength(1)
  expect(nguoi()).toMatch(/Đang ở.*Cư dân hiện tại.*Chờ duyệt.*Đề nghị mới/)
  for (const an of ['Đã hết kỳ ở', 'Chưa tới ngày vào', 'Đã từ chối', 'Đã rời phòng', '0912345678', 'GIAY-TO-QA']) expect(nguoi()).not.toContain(an)
  expect(fetchMock.mock.calls.map(([u]) => u).filter((u) => u.endsWith('/nguoi-o-cung'))).toEqual([urlNguoi])
})

it('không đọc hợp đồng cũ hoặc hợp đồng chưa bắt đầu', async () => {
  dsHopDong = [{ ...hd, trangThai: 'DA_THANH_LY' }, { ...hd, id: 35, ngayBatDau: '2026-12-15' }]
  await ve()
  expect(nguoi()).toContain('Chưa có hợp đồng đang hiệu lực trong kỳ ở')
  expect(fetchMock.mock.calls.some(([u]) => u.endsWith('/nguoi-o-cung'))).toBe(false)
})

it('403 tải người ở cùng không bị báo là danh sách trống', async () => {
  ketQuaNguoi = () => json({ thongBao: 'Ngoài phạm vi' }, 403)
  await ve()
  expect(nguoi()).toContain('Chưa tải được danh sách người ở cùng')
  expect(nguoi()).not.toContain('Không có người ở cùng')
})

it('đổi phiên/toà không giữ tên từ phiên trước và không truy vấn ngoài phạm vi', async () => {
  ketQuaNguoi = () => json([noc(2, 'Tên phiên trước')])
  await ve(); expect(nguoi()).toContain('Tên phiên trước')
  fetchMock.mockClear()
  history.replaceState(null, '', '/phong/13?toaNhaId=99')
  await ve('org-khac')
  expect(host.textContent).not.toContain('Tên phiên trước')
  expect(host.textContent).toContain('Ngoài phạm vi')
  expect(fetchMock.mock.calls.map(([u]) => u)).toEqual(['/api/toa-nha'])
})
