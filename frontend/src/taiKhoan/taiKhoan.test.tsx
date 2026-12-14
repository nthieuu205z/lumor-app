// @vitest-environment jsdom

import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from '../App'
import { clearStoredToken, readStoredToken, storeToken } from '../authSession'
import { nap } from '../diaChi'
import { dangNhapMau, meMau } from '../phienMau'

vi.mock('../diaChi', () => ({ nap: vi.fn() }))

declare global {
  var IS_REACT_ACT_ENVIRONMENT: boolean | undefined
}
globalThis.IS_REACT_ACT_ENVIRONMENT = true

const json = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', ...headers } })

const CHU = { id: 7, hoTen: 'Hoàng Phúc', soDienThoai: '0999000011', vaiTro: 'CHU' }
const NOI_BO = { thongBao: 'Nội bộ' }
type Goi = { url: string; method: string; body: Record<string, unknown> | null }
type Xu = (g: Goi) => Response | undefined

let root: Root
let container: HTMLDivElement
let goi: Goi[] = []

async function mount(diaChi: string, xuLy: Xu = () => undefined) {
  goi = []
  window.history.replaceState({}, '', diaChi)
  vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.pathname : input.url
    const g: Goi = { url, method: init?.method ?? 'GET', body: init?.body ? JSON.parse(String(init.body)) : null }
    goi.push(g)
    if (url === '/api/health') return json({ status: 'UP', database: 'UP' })
    return xuLy(g) ?? json(NOI_BO, 404)
  }))
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
  await act(async () => { root.render(<App />) })
}
const cho = (f: () => void) => vi.waitFor(f, { timeout: 3000 })
const dat = (el: Element | null, v: string) => {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(el, v)
  el!.dispatchEvent(new Event('input', { bubbles: true }))
}
const gui = async (form: Element | null) => { await act(async () => { form!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })) }) }
const o = (sel: string) => container.querySelector<HTMLInputElement>(sel)
const goiDen = (url: string) => goi.filter((g) => g.url === url)

beforeEach(() => { clearStoredToken(); sessionStorage.clear(); vi.mocked(nap).mockClear() })
afterEach(async () => {
  await act(async () => root.unmount())
  document.body.innerHTML = ''
  clearStoredToken()
  vi.unstubAllGlobals()
})

describe('đăng ký', () => {
  it('không có ô mật khẩu; gửi hoTen/email/soDienThoai; hai email khác nhau cùng một màn "Kiểm tra email"', async () => {
    const man: string[] = []
    for (const email of ['a@x.vn', 'da-co-tai-khoan@x.vn']) {
      await mount('/dang-ky', (g) => (g.url === '/api/auth/dang-ky' ? json({ thongBao: 'Nếu thông tin hợp lệ…' }, 202) : undefined))
      expect(container.querySelector('input[type="password"]')).toBeNull()
      await act(async () => { dat(o('#dk-ten'), 'Nguyễn Văn An'); dat(o('#dk-email'), email) }); dat(o('#dk-sdt'), '0901234567')
      await gui(container.querySelector('form'))
      await cho(() => expect(container.querySelector('h1')?.textContent).toBe('Kiểm tra email của bạn'))
      expect(goiDen('/api/auth/dang-ky')[0].body).toEqual({ hoTen: 'Nguyễn Văn An', email, soDienThoai: '0901234567' })
      man.push(container.querySelector('main')!.innerHTML)
      await act(async () => root.unmount()); document.body.innerHTML = ''
    }
    expect(man[0]).toBe(man[1])
    root = createRoot(document.createElement('div'))
  })

  it('429 hiện "Thử lại sau N phút" từ Retry-After; SĐT để trống thì không gửi', async () => {
    await mount('/dang-ky', () => json({ thongBao: 'Quá nhiều' }, 429, { 'Retry-After': '600' }))
    dat(o('#dk-ten'), 'An'); dat(o('#dk-email'), 'a@x.vn')
    await gui(container.querySelector('form'))
    await cho(() => expect(container.querySelector('[role="alert"]')?.textContent).toBe('Thử lại sau 10 phút.'))
    expect(goiDen('/api/auth/dang-ky')[0].body).toEqual({ hoTen: 'An', email: 'a@x.vn' })
  })
})

describe('xác thực email', () => {
  it('đọc ma từ #ma= rồi xoá hash; xem → đặt mật khẩu 2 lần → token → /bat-dau khi chưa có tổ chức', async () => {
    await mount('/xac-thuc-email#ma=MA123', (g) => {
      if (g.url === '/api/auth/xac-thuc-email/xem') return json({ emailChe: 'a***@x.vn' })
      if (g.url === '/api/auth/xac-thuc-email') return json({ token: 'tk1', thoiHanGiay: 1800, dangChon: null })
      if (g.url === '/api/auth/me') return json({ taiKhoan: { id: 1, hoTen: 'Nguyễn Văn An', email: 'a@x.vn', soDienThoai: null }, dangChon: null })
      if (g.url === '/api/tai-khoan/to-chuc') return json([])
    })
    expect(window.location.hash).toBe('')
    await cho(() => expect(container.textContent).toContain('a***@x.vn'))
    expect(goiDen('/api/auth/xac-thuc-email/xem')[0].body).toEqual({ ma: 'MA123' })
    dat(o('#mk-moi'), 'mat-khau-dai-1'); dat(o('#mk-lai'), 'khac-hoan-toan')
    await gui(container.querySelector('form'))
    expect(container.querySelector('[role="alert"]')?.textContent).toContain('chưa giống')
    expect(goiDen('/api/auth/xac-thuc-email')).toHaveLength(0)
    dat(o('#mk-lai'), 'mat-khau-dai-1')
    await gui(container.querySelector('form'))
    await cho(() => expect(window.location.pathname).toBe('/bat-dau'))
    expect(goiDen('/api/auth/xac-thuc-email')[0].body).toEqual({ ma: 'MA123', matKhau: 'mat-khau-dai-1' })
    expect(readStoredToken()).toBe('tk1')
    await cho(() => expect(container.querySelector('h1')?.textContent).toContain('Chào An'))
  })

  it('link hỏng (404) hiện một câu, không form', async () => {
    await mount('/xac-thuc-email#ma=SAI', (g) => (g.url === '/api/auth/xac-thuc-email/xem' ? json({ thongBao: 'x' }, 404) : undefined))
    await cho(() => expect(container.querySelector('[role="alert"]')?.textContent).toContain('Link này không dùng được'))
    expect(container.querySelector('form')).toBeNull()
  })
})

describe('đăng nhập', () => {
  const me = (dangChon: unknown) => ({ taiKhoan: { id: 1, hoTen: 'Nguyễn Văn An', email: 'a@x.vn', soDienThoai: null }, dangChon })
  async function dangNhap(xuLy: Xu, ten = 'a@x.vn') {
    await mount('/dang-nhap', xuLy)
    await cho(() => expect(container.querySelector('form')).not.toBeNull())
    expect(container.textContent).not.toMatch(/Tài khoản cũ dùng số điện thoại|Một tài khoản cho mọi nơi bạn tham gia|Chủ nhà, quản lý, thợ và người thuê dùng chung/)
    expect(container.querySelector('#dn-ten')?.hasAttribute('aria-describedby')).toBe(false)
    expect(container.querySelector('a[href="/tim-phong"]')).not.toBeNull()
    dat(o('#dn-ten'), ten); dat(o('#dn-mk'), 'mk-chay-thu')
    await gui(container.querySelector('form'))
  }

  it('gửi dinhDanh; dangChon = null → /bat-dau', async () => {
    await dangNhap((g) => (g.url === '/api/auth/login' ? json({ token: 't', thoiHanGiay: 1, dangChon: null }) : g.url === '/api/auth/me' ? json(me(null)) : g.url === '/api/tai-khoan/to-chuc' ? json([]) : undefined))
    await cho(() => expect(window.location.pathname).toBe('/bat-dau'))
    expect(goiDen('/api/auth/login')[0].body).toEqual({ dinhDanh: 'a@x.vn', matKhau: 'mk-chay-thu' })
  })

  it('có dangChon → trang đầu theo vai; đăng nhập bằng SĐT cũ cũng qua dinhDanh', async () => {
    await dangNhap((g) => (g.url === '/api/auth/login' ? json(dangNhapMau(CHU)) : g.url === '/api/auth/me' ? json(meMau(CHU)) : undefined), '0999000011')
    await cho(() => expect(window.location.pathname).toBe('/hom-nay'))
    expect(goiDen('/api/auth/login')[0].body).toEqual({ dinhDanh: '0999000011', matKhau: 'mk-chay-thu' })
  })

  it('401 hiện thông báo của máy chủ dưới ô mật khẩu; 429 hiện số phút', async () => {
    await dangNhap(() => json({ thongBao: 'Sai thông tin đăng nhập' }, 401))
    await cho(() => expect(container.querySelector('#dn-loi')?.textContent).toBe('Sai thông tin đăng nhập'))
    await act(async () => root.unmount()); document.body.innerHTML = ''
    await dangNhap(() => json({ thongBao: 'x' }, 429, { 'Retry-After': '900' }))
    await cho(() => expect(container.querySelector('#dn-loi')?.textContent).toBe('Thử lại sau 15 phút.'))
  })
})

describe('quên / đặt lại mật khẩu', () => {
  it('quên: gửi email, màn trả lời trung tính; đặt lại: #ma= → 2 ô → POST ma + matKhau', async () => {
    await mount('/quen-mat-khau', (g) => (g.url === '/api/auth/quen-mat-khau' ? json({ thongBao: 'ok' }, 202) : undefined))
    dat(o('#qm-email'), 'a@x.vn')
    await gui(container.querySelector('form'))
    await cho(() => expect(container.querySelector('h1')?.textContent).toBe('Kiểm tra email của bạn'))
    expect(goiDen('/api/auth/quen-mat-khau')[0].body).toEqual({ email: 'a@x.vn' })
    await act(async () => root.unmount()); document.body.innerHTML = ''

    await mount('/dat-lai-mat-khau#ma=RS9', (g) => (g.url === '/api/auth/dat-lai-mat-khau' ? new Response(null, { status: 204 }) : undefined))
    expect(window.location.hash).toBe('')
    await cho(() => expect(o('#mk-moi')).not.toBeNull())
    dat(o('#mk-moi'), 'mat-khau-moi-1'); dat(o('#mk-lai'), 'mat-khau-moi-1')
    await gui(container.querySelector('form'))
    await cho(() => expect(container.querySelector('h1')?.textContent).toBe('Đã đặt lại mật khẩu'))
    expect(goiDen('/api/auth/dat-lai-mat-khau')[0].body).toEqual({ ma: 'RS9', matKhau: 'mat-khau-moi-1' })
  })
})

describe('/tham-gia và nhập mã', () => {
  const xem = { tenToChuc: 'An Nhiên Homes', vaiTro: 'NGUOI_THUE', tenToa: 'An Nhiên Residence', phong: '101', hoTenChe: 'Ng*** V** A', canDuyet: false }
  const dangNhapDuoc: Xu = (g) => {
    if (g.url === '/api/auth/me') return json({ taiKhoan: { id: 1, hoTen: 'Nguyễn Văn An', email: 'a@x.vn', soDienThoai: null }, dangChon: null })
    if (g.url === '/api/tai-khoan/to-chuc') return json([])
    if (g.url === '/api/auth/login') return json({ token: 't', thoiHanGiay: 1, dangChon: null })
    if (g.url === '/api/tham-gia/xem') return json(xem)
    return undefined
  }

  it('lối Có mã mời cho chọn đăng nhập, rồi trở lại ô nhập mã (không tự tạo tổ chức)', async () => {
    await mount('/tham-gia', dangNhapDuoc)
    const tiep = container.querySelector<HTMLAnchorElement>('main a[href^="/dang-nhap"]')
    expect(window.location.pathname).toBe('/tham-gia')
    expect(tiep).not.toBeNull()
    expect(container.querySelector('main a[href^="/dang-ky"]')).not.toBeNull()
    await act(async () => tiep!.click())
    await act(async () => { dat(o('#dn-ten'), 'a@example.invalid'); dat(o('#dn-mk'), 'mk-chay-thu') })
    await gui(container.querySelector('form'))
    await cho(() => expect(o('#bd-ma-o')).not.toBeNull())
    expect(window.location.pathname).toBe('/tham-gia')
    expect(goiDen('/api/tham-gia/xem')).toHaveLength(0)
  })

  it.each([true, false])('link có mã: chỉ chuyển mã sang bước xem trước khi chọn đăng nhập từ lời mời (%s)', async (theoLoiMoi) => {
    const ma = '7K2MQ-9XA4T'
    await mount(`/tham-gia#ma=${ma}`, dangNhapDuoc)
    await cho(() => expect(window.location.hash).toBe(''))
    const tiep = container.querySelector<HTMLAnchorElement>(theoLoiMoi ? 'main a[href^="/dang-nhap"]' : 'header a[href="/dang-nhap"]')
    expect(tiep).not.toBeNull()
    await act(async () => tiep!.click())
    expect(window.location.search).not.toContain(ma)
    await act(async () => { dat(o('#dn-ten'), 'a@example.invalid'); dat(o('#dn-mk'), 'mk-chay-thu') })
    await gui(container.querySelector('form'))
    await cho(() => expect(window.location.pathname).toBe(theoLoiMoi ? '/tham-gia' : '/bat-dau'))
    if (theoLoiMoi) await cho(() => expect(goiDen('/api/tham-gia/xem')[0]?.body).toEqual({ ma }))
    else expect(goiDen('/api/tham-gia/xem')).toHaveLength(0)
    expect(sessionStorage.getItem('ardo.maThamGia')).toBeNull()
    expect(goi.every((g) => !g.url.includes(ma))).toBe(true)
  })

  it.each(['a@example.invalid', 'b@example.invalid'])('xác thực chỉ giữ lời mời nếu đúng email đã đăng ký từ lời mời: %s', async (emailXacThuc) => {
    const email = 'a@example.invalid'
    const xuLy: Xu = (g) => {
      if (g.url === '/api/auth/dang-ky') return json({}, 202)
      if (g.url === '/api/auth/xac-thuc-email/xem') return json({ emailChe: '***@example.invalid' })
      if (g.url === '/api/auth/xac-thuc-email') return json({ token: 't', thoiHanGiay: 1, dangChon: null })
      if (g.url === '/api/auth/me') return json({ taiKhoan: { id: 1, hoTen: 'Nguyễn Văn An', email: emailXacThuc, soDienThoai: null }, dangChon: null })
      return dangNhapDuoc(g)
    }
    await mount('/tham-gia#ma=7K2MQ-9XA4T', xuLy)
    const dangKy = container.querySelector<HTMLAnchorElement>('main a[href^="/dang-ky"]')
    expect(dangKy).not.toBeNull()
    await act(async () => dangKy!.click())
    await act(async () => { dat(o('#dk-ten'), 'Nguyễn Văn An'); dat(o('#dk-email'), email) })
    await gui(container.querySelector('form'))
    await cho(() => expect(container.querySelector('h1')?.textContent).toBe('Kiểm tra email của bạn'))
    await act(async () => root.unmount()); document.body.innerHTML = ''
    await mount('/xac-thuc-email#ma=TEST-VERIFY', xuLy)
    await cho(() => expect(o('#mk-moi')).not.toBeNull())
    await act(async () => { dat(o('#mk-moi'), 'mat-khau-dai-1'); dat(o('#mk-lai'), 'mat-khau-dai-1') })
    await gui(container.querySelector('form'))
    await cho(() => expect(window.location.pathname).toBe(email === emailXacThuc ? '/tham-gia' : '/bat-dau'))
    if (email === emailXacThuc) await cho(() => expect(goiDen('/api/tham-gia/xem')[0]?.body).toEqual({ ma: '7K2MQ-9XA4T' }))
    else expect(goiDen('/api/tham-gia/xem')).toHaveLength(0)
  })

  it('gõ thường/thiếu gạch được chuẩn hoá; xem trước hiện tên tổ chức, vai, toà/phòng, tên che; Xác nhận → vào app', async () => {
    storeToken('t')
    await mount('/bat-dau', (g) => {
      if (g.url === '/api/tham-gia') return json({ trangThai: 'HOAT_DONG', token: 'tk-nguoi-thue', dangChon: { nguoiDungId: 9, vaiTro: 'NGUOI_THUE', toChuc: { id: 2, ten: 'An Nhiên Homes' } } })
      if (g.url === '/api/auth/me' && g.body === null && goiDen('/api/tham-gia').length) return json(meMau({ id: 9, hoTen: 'Nguyễn Văn An', soDienThoai: '', vaiTro: 'NGUOI_THUE' }))
      return dangNhapDuoc(g)
    })
    await cho(() => expect(o('#bd-ma-o')).not.toBeNull())
    dat(o('#bd-ma-o'), '7k2mq9xa4t')
    expect(o('#bd-ma-o')!.value).toBe('7K2MQ-9XA4T')
    await gui(o('#bd-ma-o')!.closest('form'))
    await cho(() => expect(container.querySelector('.bd-xn')).not.toBeNull())
    expect(goiDen('/api/tham-gia/xem')[0].body).toEqual({ ma: '7K2MQ-9XA4T' })
    const t = container.querySelector('.bd-xn')!.textContent!
    expect(t).toContain('An Nhiên Homes'); expect(t).toContain('Người thuê'); expect(t).toContain('An Nhiên Residence'); expect(t).toContain('101'); expect(t).toContain('Ng*** V** A')
    await gui(o('#bd-ma-o')!.closest('form'))
    await cho(() => expect(window.location.pathname).toBe('/hoa-don-cua-toi'))
    expect(goiDen('/api/tham-gia')[0].body).toEqual({ ma: '7K2MQ-9XA4T' })
    expect(readStoredToken()).toBe('tk-nguoi-thue')
  })

  it('mã sai (404) hiện đúng một câu chung', async () => {
    storeToken('t')
    await mount('/bat-dau', (g) => (g.url === '/api/tham-gia/xem' ? json({ thongBao: 'Không tìm thấy dữ liệu' }, 404) : dangNhapDuoc(g)))
    await cho(() => expect(o('#bd-ma-o')).not.toBeNull())
    dat(o('#bd-ma-o'), 'AAAAA-BBBBB')
    await gui(o('#bd-ma-o')!.closest('form'))
    await cho(() => expect(container.querySelector('#loi-ma')?.textContent).toContain('Mã này không dùng được'))
    expect(container.querySelector('.bd-xn')).toBeNull()
  })

  it('mã cần duyệt: sau Xác nhận hiện "Đang chờ chủ duyệt"', async () => {
    storeToken('t')
    await mount('/bat-dau', (g) => (g.url === '/api/tham-gia' ? json({ trangThai: 'CHO_DUYET', token: null, dangChon: null }) : g.url === '/api/tham-gia/xem' ? json({ ...xem, canDuyet: true }) : dangNhapDuoc(g)))
    await cho(() => expect(o('#bd-ma-o')).not.toBeNull())
    dat(o('#bd-ma-o'), '7K2MQ9XA4T')
    await gui(o('#bd-ma-o')!.closest('form'))
    await cho(() => expect(container.querySelector('.bd-xn')).not.toBeNull())
    await gui(o('#bd-ma-o')!.closest('form'))
    await cho(() => expect(container.querySelector('[role="status"]')?.textContent).toContain('Đang chờ chủ duyệt'))
  })
})

describe('/bat-dau: tạo tổ chức và lời mời', () => {
  const lienQuan: Xu = (g) => {
    if (g.url === '/api/auth/me') return json({ taiKhoan: { id: 1, hoTen: 'Nguyễn Văn An', email: 'a@x.vn', soDienThoai: null }, dangChon: null })
    if (g.url === '/api/tai-khoan/to-chuc') return json([{ nguoiDungId: 31, toChucId: 5, tenToChuc: 'Mộc Lan Home', vaiTro: 'THO', trangThai: 'CHO_NHAN', toChucBiKhoa: false, nguoiMoi: 'Đỗ Thanh Tâm' }])
    return undefined
  }
  it('POST /api/to-chuc {ten} rồi sang onboarding /thiet-lap', async () => {
    storeToken('t')
    await mount('/bat-dau', (g) => {
      if (g.url === '/api/to-chuc') return json({ token: 'tk-chu', thoiHanGiay: 1, dangChon: { nguoiDungId: 7, vaiTro: 'CHU', toChuc: { id: 3, ten: 'Nhà trọ Hoa Sữa' } } })
      if (g.url === '/api/auth/me' && goiDen('/api/to-chuc').length) return json(meMau(CHU))
      if (g.url === '/api/toa-nha') return json([])
      return lienQuan(g)
    })
    await cho(() => expect(o('#bd-ten')).not.toBeNull())
    expect(container.textContent).toContain('Mộc Lan Home')
    dat(o('#bd-ten'), ' Nhà trọ Hoa Sữa ')
    await gui(o('#bd-ten')!.closest('form'))
    await cho(() => expect(window.location.pathname).toBe('/thiet-lap'))
    expect(goiDen('/api/to-chuc')[0].body).toEqual({ ten: 'Nhà trọ Hoa Sữa' })
    await cho(() => expect(container.querySelector('[aria-current="step"]')?.textContent).toContain('Tạo toà nhà đầu tiên'))
  })

  it('Nhận lời mời gọi /nhan và vào app; Từ chối gọi /tu-choi', async () => {
    storeToken('t')
    const tho = { id: 31, hoTen: 'Nguyễn Văn An', soDienThoai: '', vaiTro: 'THO' }
    await mount('/bat-dau', (g) => {
      if (g.url === '/api/tai-khoan/loi-moi/31/nhan') return json({ token: 'tk-tho', thoiHanGiay: 1, dangChon: { nguoiDungId: 31, vaiTro: 'THO', toChuc: { id: 5, ten: 'Mộc Lan Home' } } })
      if (g.url === '/api/tai-khoan/loi-moi/31/tu-choi') return new Response(null, { status: 204 })
      if (g.url === '/api/auth/me' && goiDen('/api/tai-khoan/loi-moi/31/nhan').length) return json(meMau(tho))
      return lienQuan(g)
    })
    const nut = await vi.waitFor(() => { const b = [...container.querySelectorAll('button')].find((x) => x.textContent === 'Từ chối'); expect(b).toBeTruthy(); return b! })
    await act(async () => nut.click())
    await cho(() => expect(goiDen('/api/tai-khoan/loi-moi/31/tu-choi')).toHaveLength(1))
    await act(async () => root.unmount()); document.body.innerHTML = ''
    await mount('/bat-dau', (g) => {
      if (g.url === '/api/tai-khoan/loi-moi/31/nhan') return json({ token: 'tk-tho', thoiHanGiay: 1, dangChon: { nguoiDungId: 31, vaiTro: 'THO', toChuc: { id: 5, ten: 'Mộc Lan Home' } } })
      if (g.url === '/api/auth/me' && goiDen('/api/tai-khoan/loi-moi/31/nhan').length) return json(meMau(tho))
      return lienQuan(g)
    })
    const nhan = await vi.waitFor(() => { const b = [...container.querySelectorAll('button')].find((x) => x.textContent === 'Nhận'); expect(b).toBeTruthy(); return b! })
    await act(async () => nhan.click())
    await cho(() => expect(window.location.pathname).toBe('/viec-cua-toi'))
    expect(readStoredToken()).toBe('tk-tho')
  })
})

describe('bộ chuyển tổ chức', () => {
  const dsToChuc = (them: unknown[] = []) => [
    { nguoiDungId: 7, toChucId: 3, tenToChuc: 'Nhà trọ Hoa Sữa', vaiTro: 'CHU', trangThai: 'HOAT_DONG', toChucBiKhoa: false, nguoiMoi: null },
    { nguoiDungId: 8, toChucId: 4, tenToChuc: 'An Nhiên Homes', vaiTro: 'NGUOI_THUE', trangThai: 'HOAT_DONG', toChucBiKhoa: false, nguoiMoi: null },
    { nguoiDungId: 9, toChucId: 5, tenToChuc: 'Chờ Duyệt Co', vaiTro: 'THO', trangThai: 'CHO_DUYET', toChucBiKhoa: false, nguoiMoi: null },
    { nguoiDungId: 10, toChucId: 6, tenToChuc: 'Bị Khoá Co', vaiTro: 'QUAN_LY', trangThai: 'HOAT_DONG', toChucBiKhoa: true, nguoiMoi: null },
    ...them,
  ]
  const chung = (ds: unknown[]): Xu => (g) => {
    if (g.url === '/api/auth/me') return json(meMau(CHU))
    if (g.url === '/api/tai-khoan/to-chuc') return json(ds)
    if (g.url === '/api/auth/chuyen-to-chuc') return json({ token: 'tk-khac', thoiHanGiay: 1, dangChon: { nguoiDungId: 8, vaiTro: 'NGUOI_THUE', toChuc: { id: 4, ten: 'An Nhiên Homes' } } })
    return undefined
  }

  it('chọn tổ chức → chuyen-to-chuc, lưu token mới, nạp lại trang ở trang đầu; mục chờ duyệt / tạm khoá không bấm được', async () => {
    storeToken('t-cu')
    await mount('/hom-nay', chung(dsToChuc()))
    const nut = await vi.waitFor(() => { const b = container.querySelector<HTMLButtonElement>('.ux-toc button[aria-haspopup="menu"]'); expect(b).not.toBeNull(); return b! })
    await act(async () => nut.click())
    const muc = (ten: string) => [...container.querySelectorAll<HTMLButtonElement>('[role="menuitem"]')].find((b) => b.textContent!.includes(ten))!
    expect(muc('Chờ Duyệt Co').disabled).toBe(true)
    expect(muc('Bị Khoá Co').disabled).toBe(true)
    expect(muc('Chờ Duyệt Co').textContent).toContain('Chờ chủ duyệt')
    expect(muc('Bị Khoá Co').textContent).toContain('Tạm khoá')
    expect([...container.querySelectorAll('a[role="menuitem"]')].map((a) => a.textContent)).toEqual(['Nhập mã tham gia', 'Tạo tổ chức mới'])
    await act(async () => muc('An Nhiên Homes').click())
    await cho(() => expect(nap).toHaveBeenCalledWith('/hoa-don-cua-toi'))
    expect(goiDen('/api/auth/chuyen-to-chuc')[0].body).toEqual({ nguoiDungId: 8 })
    expect(readStoredToken()).toBe('tk-khac')
  })

  it('chỉ một tổ chức: không lặp tên hoặc nút chuyển ở thanh trên', async () => {
    storeToken('t')
    await mount('/hom-nay', chung(dsToChuc().slice(0, 1)))
    await cho(() => expect(goiDen('/api/tai-khoan/to-chuc').length).toBeGreaterThan(0))
    expect(container.querySelector('.ux-top')?.textContent).not.toContain('Lumor Demo')
    expect(container.querySelector('.ux-toc button')).toBeNull()
  })
})

describe('lỗi 403 dùng chung', () => {
  const nenHomNay = (loi: Response): Xu => (g) => {
    if (g.url === '/api/auth/me') return json(meMau(CHU))
    if (g.url === '/api/tai-khoan/to-chuc') return json([{ nguoiDungId: 8, toChucId: 4, tenToChuc: 'An Nhiên Homes', vaiTro: 'NGUOI_THUE', trangThai: 'HOAT_DONG', toChucBiKhoa: false, nguoiMoi: null }])
    if (g.url === '/api/toa-nha' || g.url.startsWith('/api/thong-bao')) return loi
    return undefined
  }
  it('CHUA_CHON_TO_CHUC → nạp /bat-dau', async () => {
    storeToken('t')
    await mount('/toa-nha', nenHomNay(json({ ma: 'CHUA_CHON_TO_CHUC', thongBao: 'Chưa chọn tổ chức' }, 403)))
    await cho(() => expect(nap).toHaveBeenCalledWith('/bat-dau'))
  })
  it('TO_CHUC_BI_KHOA → màn "Tổ chức đang tạm khoá" có nút chuyển tổ chức khác', async () => {
    storeToken('t')
    await mount('/toa-nha', nenHomNay(json({ ma: 'TO_CHUC_BI_KHOA', thongBao: 'Tổ chức đang tạm khoá' }, 403)))
    await cho(() => expect(container.querySelector('h1')?.textContent).toBe('Tổ chức đang tạm khoá'))
    await cho(() => expect([...container.querySelectorAll('button')].some((b) => b.textContent === 'An Nhiên Homes')).toBe(true))
  })
})
