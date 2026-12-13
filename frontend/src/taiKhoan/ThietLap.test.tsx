// @vitest-environment jsdom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { ManThietLap } from './ThietLap'

const toa = { id: 2, maToa: 'QA', ten: 'Toà QA', diaChi: 'Đường mẫu', soTang: 2, ngayChotSo: 28, soNgayHanTt: 7, maNganHang: '970405', tkNganHang: '0123', nguongThatThoat: '1.25', batBuocAnhCongTo: false }
const phong = { id: 11, toaNhaId: 2, soPhong: '101', tang: 1, dienTich: '20', sucChua: 2, giaThueMacDinh: '0', loaiPhong: 'Studio', trangThai: 'TRONG', tenTrangThai: 'Trống' }
let host: HTMLDivElement
let root: ReturnType<typeof createRoot>
let toaDaLuu: (typeof toa)[]
let phongDaLuu: (typeof phong)[]
const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
  let body: unknown = url === '/api/toa-nha' ? toaDaLuu : phongDaLuu
  if (init?.method === 'POST' && url === '/api/toa-nha') { toaDaLuu = [toa]; body = toa }
  if (init?.method === 'PUT' && url === '/api/toa-nha/2') body = toa
  if (init?.method === 'POST' && url === '/api/toa-nha/2/phong') { phongDaLuu = [phong]; body = phong }
  return new Response(JSON.stringify(body), { headers: { 'Content-Type': 'application/json' } })
})
const ve = (token = 'qa') => act(async () => root.render(<ManThietLap token={token} mobile={false} dieuHuong={vi.fn()} onClick={() => {}} />))
const buoc = () => host.querySelector('[aria-current="step"]')?.textContent
const bam = (ten: string) => act(async () => {
  const nut = [...host.querySelectorAll('button')].find((b) => b.textContent === ten && !b.closest('[hidden]'))
  expect(nut, ten).toBeDefined()
  nut!.click()
})
const gui = (id: string) => act(async () => host.querySelector(`[data-testid="${id}"]`)!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })))
const oPhong = () => host.querySelector<HTMLInputElement>('input[name="soPhong"]')!
const ghiPhong = (v: string) => act(async () => {
  const o = oPhong()
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(o, v)
  o.dispatchEvent(new Event('input', { bubbles: true }))
})

beforeEach(() => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true
  toaDaLuu = []; phongDaLuu = []; fetchMock.mockClear()
  vi.stubGlobal('fetch', fetchMock)
  host = document.createElement('div'); document.body.append(host); root = createRoot(host)
})
afterEach(async () => { await act(async () => root.unmount()); host.remove(); vi.unstubAllGlobals() })

it('quay lại sửa toà và giữ cả phòng đã lưu lẫn bản nháp; đi tới không POST lại', async () => {
  await ve()
  expect(buoc()).toContain('Tạo toà')
  await gui('building-form')
  expect(buoc()).toContain('Thêm phòng')
  await ghiPhong('101'); await gui('room-form'); await ghiPhong('102')
  await bam('Tiếp tục: mời thành viên'); expect(buoc()).toContain('Mời thành viên')
  await bam('Quay lại'); expect(oPhong().value).toBe('102')
  await bam('Quay lại'); expect(host.querySelector<HTMLInputElement>('input[name="ten"]')?.value).toBe(toa.ten)
  await gui('building-form')
  expect(oPhong().value).toBe('102')
  expect(host.querySelector('a[href="/phong/11?toaNhaId=2"]')).not.toBeNull()
  expect(fetchMock.mock.calls.filter(([, i]) => i?.method).map(([url, i]) => [i?.method, url])).toEqual([
    ['POST', '/api/toa-nha'], ['POST', '/api/toa-nha/2/phong'], ['PUT', '/api/toa-nha/2'],
  ])
})

it('đổi phiên tổ chức không mang toà hay phòng đang nhập sang phiên mới', async () => {
  toaDaLuu = [toa]
  await ve(); expect(buoc()).toContain('Thêm phòng'); await ghiPhong('102')
  toaDaLuu = []; phongDaLuu = []
  await ve('org-moi'); expect(buoc()).toContain('Tạo toà')
  expect(host.querySelector<HTMLInputElement>('input[name="ten"]')?.value).toBe('')
  expect(oPhong()).toBeNull()
})
