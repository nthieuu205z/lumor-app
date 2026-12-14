// @vitest-environment jsdom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import ChuKyThang from './ChuKyThang'
import { KHOA_LUU_TOA, ToaDangChonProvider, useToaDangChon } from './toaDangChon'

declare global { var IS_REACT_ACT_ENVIRONMENT: boolean | undefined }

let container: HTMLDivElement
let root: Root
const json = (body: unknown) => new Response(JSON.stringify(body), { status: 200, headers: { 'Content-Type': 'application/json' } })
const KY = { id: 8, nam: 2026, thang: 8, ngayBatDau: '2026-07-26', ngayKetThuc: '2026-08-25' }
const hd = (id: number, trangThai: string, conLai = '0') => ({ hoaDonId: id, kyId: 8, trangThai, conLai, tongTien: '1000000', daThu: '0', soPhong: String(100 + id), nguoiThue: `Người ${id}`, hanThanhToan: '2030-01-01' })

type Du = { trangThai: string; thieu: unknown[]; hoaDon: unknown[] }
function dungMock(du: Du) {
  const goi: { url: string; method: string }[] = []
  const mock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input); const method = init?.method ?? 'GET'
    goi.push({ url, method })
    if (url === '/api/toa-nha') return json([{ id: 1, ten: 'Toà A' }])
    if (url === '/api/toa-nha/1/ky-thanh-toan') return json([{ ...KY, trangThai: du.trangThai }])
    if (url.endsWith('/thieu-chi-so')) return json(du.thieu)
    if (url.endsWith('/chi-so')) return json({ tongPhong: 9, daGhi: 9 - du.thieu.length, phong: [] })
    if (url.startsWith('/api/hop-dong?')) return json([{ id: 1, soPhong: '101', nguoiThueId: 77, hoTenNguoiThue: 'Người 1', sapHetHan: false }])
    if (url.startsWith('/api/hoa-don?')) return json(du.hoaDon)
    if (method === 'POST') return json(url.endsWith('/chot') ? { kyThanhToan: KY } : { soHoaDonTaoMoi: 3, soHoaDonDaPhatHanh: 3, lyDoBoQua: [] })
    return json([])
  })
  vi.stubGlobal('fetch', mock)
  return goi
}
function ChonToaTest() {
  const toa = useToaDangChon()
  return <button onClick={() => toa.chon(29)}>Đổi sang Toà B</button>
}
async function mo(search = '', vaiTro: 'CHU' | 'QUAN_LY' = 'QUAN_LY') {
  window.history.replaceState({}, '', `/chu-ky${search}`)
  await act(async () => {
    root = createRoot(container)
    root.render(<ToaDangChonProvider token="t" vaiTro={vaiTro} search={search}>
      <ChonToaTest />
      <ChuKyThang token="t" vaiTro={vaiTro} mobile={false} thamSo={{}} dieuHuong={() => undefined} />
    </ToaDangChonProvider>)
  })
  await act(async () => { await new Promise((r) => setTimeout(r, 20)) })
}
const nut = (nhan: string) => [...container.querySelectorAll('button')].find((b) => b.textContent?.includes(nhan))!
const chinh = () => [...container.querySelectorAll('.btn-primary')]

describe('ChuKyThang', () => {
  beforeEach(() => { globalThis.IS_REACT_ACT_ENVIRONMENT = true; container = document.createElement('div'); document.body.appendChild(container) })
  afterEach(async () => { await act(async () => root?.unmount()); container.remove(); vi.unstubAllGlobals(); localStorage.removeItem(KHOA_LUU_TOA); window.history.replaceState({}, '', '/') })

  it.each([['CHU', 17], ['QUAN_LY', 29]] as const)('%s mở kỳ đầu cho toà %i, tải lại đúng toà và bỏ CTA', async (vaiTro, id) => {
    const path = `/api/toa-nha/${id}/ky-thanh-toan`
    const goi: [string, string, unknown][] = []
    let daMo = false
    vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input), method = init?.method ?? 'GET'
      if (url === '/api/toa-nha') return json([{ id: 17, ten: 'Toà A' }, { id: 29, ten: 'Toà B' }])
      if (url === path || method !== 'GET') goi.push([method, url, init?.body ? JSON.parse(String(init.body)) : null])
      if (url === path && method === 'POST') { daMo = true; return json(KY) }
      if (url === path) return json(daMo ? [{ ...KY, nam: 2026, thang: 12, trangThai: 'DANG_MO' }] : [])
      if (url.endsWith('/chi-so')) return json({ tongPhong: 0, daGhi: 0, phong: [] })
      return json([])
    }))
    await mo(`?toaNhaId=${id}`, vaiTro)
    const input = container.querySelector<HTMLInputElement>('input[type=month]')!
    expect(input).not.toBeNull()
    expect(input.required).toBe(true)
    input.value = ''
    await act(async () => nut('Mở tháng tính tiền').click())
    expect(goi).toEqual([['GET', path, null]])
    input.value = '2026-12'
    await act(async () => nut('Mở tháng tính tiền').click())
    expect(goi).toEqual([['GET', path, null], ['POST', path, { nam: 2026, thang: 12 }], ['GET', path, null]])
    expect(container.querySelector('h1')?.textContent).toBe('Tháng 12/2026')
    expect(nut('Mở tháng tính tiền')).toBeUndefined()
  })

  it('giữ tháng đã nhập và lỗi POST, chặn gửi lặp khi đang xử lý rồi cho thử lại', async () => {
    let traLoi!: (res: Response) => void
    const dangCho = new Promise<Response>((resolve) => { traLoi = resolve })
    const post = vi.fn().mockReturnValueOnce(dangCho).mockResolvedValueOnce(json(KY))
    vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      if (String(input) === '/api/toa-nha') return json([{ id: 17, ten: 'Toà A' }])
      if (init?.method === 'POST') return post(JSON.parse(String(init.body)))
      if (String(input).endsWith('/chi-so')) return json({ tongPhong: 0, daGhi: 0, phong: [] })
      return json(String(input).endsWith('/ky-thanh-toan') && post.mock.calls.length === 2 ? [{ ...KY, trangThai: 'DANG_MO' }] : [])
    }))
    await mo()
    expect(container.querySelector('input[type=month]')).not.toBeNull()
    const input = container.querySelector<HTMLInputElement>('input[type=month]')!
    input.value = '2026-12'
    await act(async () => { nut('Mở tháng tính tiền').click(); nut('Mở tháng tính tiền').click() })
    expect(post.mock.calls).toEqual([[{ nam: 2026, thang: 12 }]])
    expect(container.querySelector('form button')?.getAttribute('aria-disabled')).toBe('true')
    await act(async () => traLoi(new Response(JSON.stringify({ thongBao: 'Tháng này chưa thể mở.' }), { status: 409 })))
    expect(container.querySelector('[role=alert]')?.textContent).toContain('Tháng này chưa thể mở.')
    expect(input.value).toBe('2026-12')
    await act(async () => nut('Mở tháng tính tiền').click())
    expect(post.mock.calls).toEqual([[{ nam: 2026, thang: 12 }], [{ nam: 2026, thang: 12 }]])
    expect(nut('Mở tháng tính tiền')).toBeUndefined()
  })

  it('không dùng kết quả rỗng của toà trước khi toà mới đang tải hoặc tải lỗi', async () => {
    let traLoi!: (res: Response) => void
    const dangCho = new Promise<Response>((resolve) => { traLoi = resolve })
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      if (String(input) === '/api/toa-nha') return json([{ id: 17, ten: 'Toà A' }, { id: 29, ten: 'Toà B' }])
      if (String(input) === '/api/toa-nha/29/ky-thanh-toan') return dangCho
      return json([])
    })
    vi.stubGlobal('fetch', fetchMock)
    await mo()
    expect(nut('Mở tháng tính tiền')).toBeDefined()
    await act(async () => nut('Đổi sang Toà B').click())
    expect(nut('Mở tháng tính tiền')).toBeUndefined()
    expect(container.textContent).not.toContain('Toà này chưa có tháng thanh toán')
    await act(async () => traLoi(new Response(null, { status: 503 })))
    expect(container.textContent).toContain('Không tải được tháng này')
    expect(nut('Mở tháng tính tiền')).toBeUndefined()
    expect(nut('Tải lại')).toBeDefined()
  })

  it('h1 là "Tháng 8/2026" và mở đúng bước theo dữ liệu: đủ công tơ chưa khoá → bước 2', async () => {
    dungMock({ trangThai: 'DANG_MO', thieu: [], hoaDon: [] })
    await mo()
    expect(container.querySelector('h1')?.textContent).toBe('Tháng 8/2026')
    expect(container.querySelector('li[aria-current="step"]')?.textContent).toContain('Khoá chỉ số')
    expect(chinh().map((b) => b.textContent)).toEqual(['Khoá chỉ số tháng 8'])
  })

  it('mỗi bước có đúng một nút chính với nhãn việc', async () => {
    const nhan = async (du: Du, search: string) => { dungMock(du); await mo(search); const r = chinh().map((b) => b.textContent?.trim()); await act(async () => root.unmount()); return r }
    expect(await nhan({ trangThai: 'DANG_MO', thieu: [{ id: 5, soPhong: '101', tang: 1 }], hoaDon: [] }, '?b=2')).toEqual(['Khoá chỉ số tháng 8'])
    expect(await nhan({ trangThai: 'DA_CHOT', thieu: [], hoaDon: [] }, '?b=3')).toEqual(['Tạo hoá đơn nháp'])
    expect(await nhan({ trangThai: 'DA_CHOT', thieu: [], hoaDon: [hd(1, 'NHAP'), hd(2, 'NHAP')] }, '?b=3')).toEqual(['Gửi 2 hoá đơn · 2.000.000 ₫'])
    expect(await nhan({ trangThai: 'DA_CHOT', thieu: [], hoaDon: [hd(1, 'DA_PHAT_HANH', '500000')] }, '?b=4')).toEqual(['Ghi thu tiền'])
  })

  it('xem ?b=3 khi dữ liệu đang ở bước 1: giữ thông báo, không gắn nhãn minh hoạ và không cho thao tác', async () => {
    dungMock({ trangThai: 'DANG_MO', thieu: [{ id: 5, soPhong: '101', tang: 1 }], hoaDon: [] })
    await mo('?b=3')
    const note = container.querySelector('[role="note"]')
    expect(note?.textContent).toContain('Dữ liệu thật đang ở bước 1')
    expect(note?.textContent).not.toMatch(/minh ho[ạa]/iu)
    const n = chinh()[0]
    expect(n.getAttribute('aria-disabled')).toBe('true')
    expect(container.textContent).toContain('Chưa có hoá đơn nháp')
  })

  it('b=2 thiếu công tơ: nút khoá bị chặn kèm lý do, danh sách điều kiện báo phòng thiếu', async () => {
    dungMock({ trangThai: 'DANG_MO', thieu: [{ id: 5, soPhong: '101', tang: 1 }], hoaDon: [] })
    await mo('?b=2')
    expect(nut('Khoá chỉ số tháng 8').getAttribute('aria-disabled')).toBe('true')
    expect(container.textContent).toContain('Còn 1 phòng chưa ghi chỉ số')
    expect(container.textContent).toContain('Còn thiếu phòng 101')
  })

  it('lưu đủ qua bảng, tự sang khoá; chỉ POST chốt sau xác nhận rồi xem hoá đơn nháp', async () => {
    const room = { id: 5, soPhong: '101', tang: 1 }
    const services = ['Điện', 'Nước'].map((tenDichVu, i) => ({ id: i + 1, tenDichVu, donVi: i ? 'm³' : 'kWh', chiSoDau: '10', chiSoCuoi: null as string | null, coThayCongTo: false }))
    const writes: string[] = []
    let locked = false
    let drafts = false
    const mock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input)
      if (url === '/api/toa-nha') return json([{ id: 1, ten: 'Toà A' }])
      if (url.endsWith('/ky-thanh-toan')) return json(locked
        ? [{ ...KY, id: 9, thang: 9, trangThai: 'DANG_MO' }, { ...KY, trangThai: 'DA_CHOT' }]
        : [{ ...KY, trangThai: 'DANG_MO' }])
      const missing = services.some(d => !d.chiSoCuoi)
      if (url.endsWith('/thieu-chi-so')) return json(missing ? [room] : [])
      if (url.endsWith('/chi-so') && init?.method === 'POST') {
        const body = JSON.parse(String(init.body)); writes.push(`ghi:${body.dichVuId}`)
        const service = services[body.dichVuId - 1]
        service.chiSoCuoi = body.chiSoCuoi
        return json({ ...body, chiSoDau: '10', mucTieuThu: '2',
          chiSoCuoiCongToCu: body.coThayCongTo ? '11.00' : null,
          chiSoDauCongToMoi: body.coThayCongTo ? '10.00' : null })
      }
      if (url.endsWith('/chi-so')) return json({ tongPhong: 1, daGhi: missing ? 0 : 1, phong: [{ ...room, dichVu: services }] })
      if (url.endsWith('/chot') && init?.method === 'POST') { writes.push('chot'); locked = true; return json({ kyThanhToan: KY }) }
      if (url.endsWith('/8/hoa-don/tao-hang-loat') && init?.method === 'POST') { writes.push('nhap'); drafts = true; return json({ soHoaDonTaoMoi: 1 }) }
      return json(url.startsWith('/api/hoa-don?') && drafts ? [hd(1, 'NHAP')] : [])
    })
    vi.stubGlobal('fetch', mock)
    await mo('?b=1')
    const input = (id: number) => container.querySelector<HTMLInputElement>(`#cong-to-5-${id}`)!
    expect(input(1)).not.toBeNull()
    expect(container.querySelectorAll('input[type=file][capture=environment]')).toHaveLength(2)
    const nhap = (o: HTMLInputElement, v: string) => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(o, v)
      o.dispatchEvent(new Event('input', { bubbles: true }))
    }
    await act(async () => container.querySelector<HTMLButtonElement>('[aria-label="Chi tiết công tơ điện, phòng 101"]')!.click())
    const chiTiet = container.querySelector<HTMLDialogElement>('dialog[open]')!
    expect(chiTiet.querySelector('[name="coThayCongTo-5-2"]')).toBeNull()
    await act(async () => container.querySelector<HTMLInputElement>('[name="coThayCongTo-5-1"]')!.click())
    await act(async () => {
      nhap(container.querySelector<HTMLInputElement>('[name="chiSoCuoiCongToCu-5-1"]')!, '11')
      nhap(container.querySelector<HTMLInputElement>('[name="chiSoDauCongToMoi-5-1"]')!, '10')
      for (const id of [1, 2]) nhap(input(id), '12')
    })
    expect(writes).toEqual([])
    await act(async () => chiTiet.querySelector<HTMLButtonElement>('button')!.click())
    await act(async () => nut('Lưu 2 chỉ số').click())
    expect(writes).toEqual(['ghi:1', 'ghi:2'])
    expect(container.querySelector('li[aria-current=step]')?.textContent).toContain('Khoá chỉ số')
    await act(async () => nut('Khoá chỉ số tháng 8').click())
    await act(async () => nut('Chưa, xem lại').click())
    expect(writes).not.toContain('chot')
    await act(async () => nut('Khoá chỉ số tháng 8').click())
    await act(async () => (container.querySelector('[role="dialog"] .btn-primary') as HTMLElement).click())
    expect(writes).toEqual(['ghi:1', 'ghi:2', 'chot', 'nhap'])
    expect(container.querySelector('li[aria-current=step]')?.textContent).toContain('Gửi hoá đơn')
    expect(container.textContent).toContain('Hoá đơn nháp tháng 8')
    await act(async () => nut('Xem chỉ số đã khoá').click())
    expect(input(1).disabled).toBe(true)
    expect(input(2).disabled).toBe(true)
    expect(container.querySelectorAll('input[type=file]')).toHaveLength(0)
  })

  it('b=2 đủ công tơ: bấm → hộp xác nhận → POST đúng URL chốt', async () => {
    const goi = dungMock({ trangThai: 'DANG_MO', thieu: [], hoaDon: [] })
    await mo('?b=2')
    await act(async () => { nut('Khoá chỉ số tháng 8').click() })
    const hop = container.querySelector('[role="dialog"]')!
    expect(hop.textContent).toContain('Khoá chỉ số tháng 8?')
    expect(hop.textContent).toContain('Sau khi khoá không sửa được chỉ số của 9 phòng.')
    expect(hop.textContent).toContain('Chưa, xem lại')
    await act(async () => { (hop.querySelector('.btn-primary') as HTMLElement).click() })
    expect(goi).toContainEqual({ url: '/api/toa-nha/1/ky-thanh-toan/8/chot', method: 'POST' })
  })

  it('b=3 chưa có nháp → tạo nháp; có nháp → gửi (có xác nhận, đúng kyId)', async () => {
    let goi = dungMock({ trangThai: 'DA_CHOT', thieu: [], hoaDon: [] })
    await mo('?b=3')
    await act(async () => { nut('Tạo hoá đơn nháp').click() })
    expect(goi).toContainEqual({ url: '/api/toa-nha/1/ky-thanh-toan/8/hoa-don/tao-hang-loat', method: 'POST' })
    await act(async () => root.unmount())
    goi = dungMock({ trangThai: 'DA_CHOT', thieu: [], hoaDon: [hd(1, 'NHAP'), hd(2, 'NHAP'), hd(3, 'NHAP')] })
    await mo('?b=3')
    expect(container.textContent).toContain('Sẽ gửi 3 hoá đơn')
    await act(async () => { nut('Gửi 3 hoá đơn').click() })
    expect(container.querySelector('[role="dialog"]')?.textContent).toContain('Gửi 3 hoá đơn tháng 8?')
    await act(async () => { (container.querySelector('[role="dialog"] .btn-primary') as HTMLElement).click() })
    expect(goi).toContainEqual({ url: '/api/toa-nha/1/ky-thanh-toan/8/hoa-don/phat-hanh-hang-loat', method: 'POST' })
  })

  it('b=3 không tạo nháp lại sau khi đã gửi hoặc huỷ hoá đơn', async () => {
    const goi = dungMock({ trangThai: 'DA_CHOT', thieu: [], hoaDon: [hd(1, 'DA_PHAT_HANH'), hd(2, 'DA_HUY')] })
    await mo('?b=3')
    const tao = nut('Tạo hoá đơn nháp')
    expect(tao.getAttribute('aria-disabled')).toBe('true')
    await act(async () => tao.click())
    expect(goi.some(r => r.method === 'POST')).toBe(false)
  })

  it('b=4: một nút chính, link Ghi thu tới /thu-tien?nguoiThueId=', async () => {
    dungMock({ trangThai: 'DA_CHOT', thieu: [], hoaDon: [hd(1, 'DA_PHAT_HANH', '500000'), hd(2, 'DA_THANH_TOAN')] })
    await mo('?b=4')
    expect(chinh()).toHaveLength(1)
    expect(container.textContent).toContain('500.000')
    expect(container.querySelector('a[href="/thu-tien?nguoiThueId=77"]')?.textContent).toBe('Ghi thu')
    expect(container.textContent).toContain('Nhắc 1 người chưa trả')
  })
})
