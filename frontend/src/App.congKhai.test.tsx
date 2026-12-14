// @vitest-environment jsdom

import { dangNhapMau, meMau } from './phienMau'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from './App'
import { clearStoredToken, storeToken } from './authSession'
import { TRANG_DAU, type VaiTro } from './dinhTuyen'

declare global {
  var IS_REACT_ACT_ENVIRONMENT: boolean | undefined
}

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
const TOA = [
  { id: 1, maToa: 'A', ten: 'Toà An Nhiên', diaChi: 'Số 1, Hà Nội', soTang: 5, soPhongTrong: 2 },
  { id: 2, maToa: 'B', ten: 'Toà Bình Minh', diaChi: 'Số 2, Đà Nẵng', soTang: 5, soPhongTrong: 0 },
  { id: 3, maToa: 'TN', ten: 'Toà thử nghiệm', diaChi: 'Số 3, Hà Nội', soTang: 1, soPhongTrong: 0 }, // không có phòng công khai → không hiện
]
const dichVu = [
  { id: 1, ten: 'Điện sinh hoạt', donVi: 'kWh', donGia: 3500, cachTinh: 'THEO_CHI_SO', cheDoGia: 'DON_GIA' },
  { id: 2, ten: 'Nước sạch', donVi: 'm³', donGia: 25000, cachTinh: 'THEO_CHI_SO', cheDoGia: 'DON_GIA' },
]
const phong = (id: number, o: Record<string, unknown> = {}) => ({ id, soPhong: String(100 + id), toaNhaId: 1, tenToaNha: 'Toà An Nhiên', diaChiToaNha: 'Số 1, Hà Nội', tang: 1, dienTich: 22, sucChua: 2, giaThue: 3600000, loaiPhong: 'Studio', trangThai: 'TRONG', nhanTrangThai: '', tienIch: ['Điều hòa'], moTa: 'Phòng thoáng.', anhDaiDien: '/rooms/annhien_co_ban.webp', bangGiaDichVu: dichVu, ...o })
const PHONG = [
  phong(1),
  phong(2, { giaThue: 5600000, tienIch: ['Điều hoà', 'Ban công'], loaiPhong: 'Studio ban công', anhDaiDien: '/api/public/anh/5', dsAnh: ['/api/public/anh/5', '/api/public/anh/6'] }),
  phong(3, { toaNhaId: 2, tenToaNha: 'Toà Bình Minh', diaChiToaNha: 'Số 2, Đà Nẵng', trangThai: 'DANG_THUE', giaThue: 3000000 }),
]
const NGUOI: Record<VaiTro, { id: number; hoTen: string; soDienThoai: string; vaiTro: VaiTro; tenVaiTro: string }> = {
  CHU: { id: 1, hoTen: 'Hoàng Phúc', soDienThoai: '0999000011', vaiTro: 'CHU', tenVaiTro: 'Chủ sở hữu' },
  QUAN_LY: { id: 2, hoTen: 'Quản Lý', soDienThoai: '0999000020', vaiTro: 'QUAN_LY', tenVaiTro: 'Quản lý' },
  QTHT: { id: 3, hoTen: 'Quản Trị', soDienThoai: '0999000001', vaiTro: 'QTHT', tenVaiTro: 'Quản trị' },
  THO: { id: 4, hoTen: 'Thợ Sửa', soDienThoai: '0999000031', vaiTro: 'THO', tenVaiTro: 'Thợ' },
  NGUOI_THUE: { id: 5, hoTen: 'Người Thuê', soDienThoai: '0999100001', vaiTro: 'NGUOI_THUE', tenVaiTro: 'Người thuê' },
}

let posts: Array<{ url: string; body: Record<string, unknown> }> = []
let vaiTroDangNhap: VaiTro = 'CHU'
function mockFetch(opts: { me?: VaiTro; datLichLoi?: boolean; chuaDangPhongNao?: boolean; demo?: boolean } = {}) {
  posts = []
  vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.pathname : input.url
    if (init?.method === 'POST') posts.push({ url, body: JSON.parse(String(init.body ?? '{}')) })
    if (url === '/api/health') return json({ status: 'UP', database: 'UP' })
    if (url === '/api/auth/me') return opts.me ? json(meMau(NGUOI[opts.me])) : new Headers(init?.headers).get('Authorization') === 'Bearer header.payload.signature' ? json(meMau(NGUOI[vaiTroDangNhap])) : json({ thongBao: 'Chưa đăng nhập' }, 401)
    if (url === '/api/auth/login') return json(dangNhapMau(NGUOI[vaiTroDangNhap]))
    if (url === '/api/public/hop-cat') return json(opts.demo ? ['hop-cat-1', 'hop-cat-2'] : [])
    const hopCat = new URL(url, 'http://test.local').searchParams.get('hopCat')
    if (url.startsWith('/api/public/toa-nha')) return json(opts.chuaDangPhongNao ? [] : !opts.demo ? TOA : hopCat === 'hop-cat-2' ? [{ ...TOA[0], id: 22 }] : [])
    if (url.startsWith('/api/public/phong')) return json(opts.chuaDangPhongNao ? [] : !opts.demo ? PHONG : hopCat === 'hop-cat-2' ? [phong(21, { toaNhaId: 22, soPhong: '101' })] : [])
    if (url.startsWith('/api/public/dat-lich-hen')) return opts.datLichLoi ? json({ thongBao: 'Phòng này vừa có người đặt.' }, 409) : json({ thanhCong: true, lichHenId: 99, thongBao: 'ok' }, 201)
    if (url === '/api/thong-bao') return json({ thongBao: [], soChuaDoc: 0 })
    return json({ thongBao: 'không có trong mock' }, 404)
  }))
}

const setValue = (el: HTMLInputElement | HTMLSelectElement, v: string) => {
  const proto = el instanceof HTMLSelectElement ? HTMLSelectElement.prototype : HTMLInputElement.prototype
  Object.getOwnPropertyDescriptor(proto, 'value')?.set?.call(el, v)
  el.dispatchEvent(new Event(el instanceof HTMLSelectElement ? 'change' : 'input', { bubbles: true }))
}

describe('Phần công khai trong App', () => {
  let container: HTMLDivElement
  let root: Root
  const mount = async (path: string, opts: Parameters<typeof mockFetch>[0] = {}) => {
    window.history.replaceState({}, '', path)
    mockFetch(opts)
    if (opts.me) storeToken('t')
    root = createRoot(container)
    await act(async () => root.render(<App />))
  }
  const cho = (fn: () => void) => vi.waitFor(fn, { timeout: 3000 })

  beforeEach(() => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true
    container = document.createElement('div')
    document.body.appendChild(container)
    clearStoredToken()
    vi.stubGlobal('scrollTo', vi.fn()) // jsdom chưa có scrollTo; khung công khai cuộn lên đầu khi đổi trang
  })
  afterEach(async () => {
    await act(async () => root?.unmount())
    container.remove()
    clearStoredToken()
    vi.unstubAllGlobals()
    window.history.replaceState({}, '', '/')
  })

  it('hero và cuối landing đều mở form đăng ký; mã mời và tìm phòng là hai lối riêng', async () => {
    await mount('/')
    const trial = [...container.querySelectorAll<HTMLAnchorElement>('main a')].filter((a) => a.textContent?.trim() === 'Dùng thử miễn phí')
    expect(trial.map((a) => a.getAttribute('href'))).toEqual(['/dang-ky', '/dang-ky'])
    expect(container.querySelector('main a[href="/tham-gia"]')?.textContent).toBe('Có mã mời')
    expect(container.querySelector('header nav a[href="/tim-phong"]')).not.toBeNull()
    expect(container.querySelectorAll('h1')).toHaveLength(1)
    for (const section of ['.hero', '.closing']) {
      const hienTai = container.querySelector<HTMLAnchorElement>(`main ${section} a[href="/dang-ky"]`)!
      await act(async () => hienTai.click())
      await cho(() => expect(container.querySelector('form input[autocomplete="email"]')).not.toBeNull())
      expect(window.location.pathname).toBe('/dang-ky')
      await act(async () => { window.history.pushState({}, '', '/'); window.dispatchEvent(new PopStateEvent('popstate')) })
    }
  })

  it('landing: đổi chỉ số điện thì hoá đơn tính lại, số lùi bị chặn', async () => {
    await mount('/')
    const dien = await vi.waitFor(() => { const i = container.querySelector('#so-dien') as HTMLInputElement; expect(i).not.toBeNull(); return i })
    const tong = container.querySelector('[aria-live="polite"]')
    expect(tong?.textContent).toContain('3.736.000')
    await act(async () => setValue(dien, '300'))
    expect(tong?.textContent).toContain('3.461.000')
    await act(async () => setValue(dien, '100'))
    expect(container.querySelector('#loi-ghi')?.textContent).toContain('từ 288 trở lên')
    expect(tong?.textContent).toContain('3.461.000')
  })

  it('landing: xem từng bước của một yêu cầu sửa chữa mà không gửi dữ liệu hay rời trang', async () => {
    await mount('/')
    const demo = container.querySelector<HTMLElement>('#sua-chua')
    expect(demo).not.toBeNull()
    const nut = [...demo!.querySelectorAll<HTMLButtonElement>('button[aria-pressed]')]
    const tinhTrang = () => demo!.querySelector('[role="status"]')?.textContent
    expect(tinhTrang()).toContain('Mới báo')
    await act(async () => nut.find((b) => b.textContent?.includes('Báo sửa xong'))!.click())
    expect(tinhTrang()).toContain('Chờ nghiệm thu')
    expect(nut.filter((b) => b.getAttribute('aria-pressed') === 'true')).toEqual([nut[2]])
    await act(async () => nut[0].click())
    expect(tinhTrang()).toContain('Mới báo')
    expect(window.location.pathname).toBe('/')
    expect(posts).toEqual([])
  })

  it('đã đăng nhập vẫn xem landing và có lối về đúng trang đầu theo vai', async () => {
    await mount('/', { me: 'CHU' })
    await cho(() => expect(container.querySelector('header a.dau-cong')?.getAttribute('href')).toBe(TRANG_DAU.CHU))
    expect(window.location.pathname).toBe('/')
    await act(async () => (container.querySelector('header a.dau-cong') as HTMLAnchorElement).click())
    expect(window.location.pathname).toBe(TRANG_DAU.CHU)
  })

  it.each(['CHU', 'QUAN_LY', 'QTHT', 'THO', 'NGUOI_THUE'] as VaiTro[])('đã đăng nhập vai %s vào /tim-phong: nút "Vào trang của tôi" dẫn tới trang đầu theo vai', async (vai) => {
    await mount('/tim-phong', { me: vai })
    await cho(() => expect(container.querySelector('header a.dau-cong')?.textContent).toContain('Vào trang của tôi'))
    expect(window.location.pathname).toBe('/tim-phong')
    expect(container.querySelector('header a.dau-cong')?.getAttribute('href')).toBe(TRANG_DAU[vai])
    expect(container.querySelector('header img[alt="Lumor"]')).not.toBeNull()
  })

  it('bấm "Vào trang của tôi" sang trang đầu của Chủ', async () => {
    await mount('/tim-phong', { me: 'CHU' })
    const nut = await vi.waitFor(() => { const a = container.querySelector('header a.dau-cong') as HTMLAnchorElement; expect(a?.textContent).toContain('Vào trang'); return a })
    await act(async () => nut.click())
    expect(window.location.pathname).toBe('/hom-nay')
  })

  it('đã đăng nhập vẫn xem được /tim-phong và /phong-trong/:id mà không bị chuyển hướng', async () => {
    await mount('/tim-phong', { me: 'QUAN_LY' })
    await cho(() => expect(container.querySelector('[data-testid="card-phong-101"]')).not.toBeNull())
    expect(window.location.pathname).toBe('/tim-phong')
    await act(async () => { window.history.pushState({}, '', '/phong-trong/1'); window.dispatchEvent(new PopStateEvent('popstate')) })
    await cho(() => expect(container.querySelector('h1')?.textContent).toBe('Phòng 101'))
    expect(window.location.pathname).toBe('/phong-trong/1')
  })

  it('demo chọn hộp cát trước khi tìm, giữ hộp cát qua chọn phòng và gửi lịch', async () => {
    await mount('/tim-phong', { demo: true })
    const chon = await vi.waitFor(() => {
      const link = container.querySelector<HTMLAnchorElement>('a[href="/tim-phong?hopCat=hop-cat-2"]')
      expect(link).not.toBeNull()
      return link!
    })
    expect(container.querySelector('[data-testid="card-phong-101"]')).toBeNull()
    await act(async () => chon.click())
    const phong = await vi.waitFor(() => {
      const card = container.querySelector<HTMLAnchorElement>('[data-testid="card-phong-101"]')
      expect(card?.getAttribute('href')).toBe('/phong-trong/21?hopCat=hop-cat-2')
      return card!
    })
    await act(async () => phong.click())
    await cho(() => expect(container.querySelector('#dat-lich')).not.toBeNull())
    const form = container.querySelector<HTMLFormElement>('#dat-lich')!
    await act(async () => {
      setValue(form.querySelector('input[name="hoTen"]')!, 'Khách thử')
      setValue(form.querySelector('input[name="soDienThoai"]')!, '0900000008')
    })
    await act(async () => form.requestSubmit())
    await cho(() => expect(posts).toContainEqual({ url: '/api/public/dat-lich-hen?hopCat=hop-cat-2', body: expect.objectContaining({ phongId: 21, toaNhaId: 22 }) }))
    expect(container.textContent).toContain('99')
  })

  it('chưa tổ chức nào đăng phòng: /tim-phong hiện "Chưa có phòng nào đang đăng"', async () => {
    await mount('/tim-phong', { chuaDangPhongNao: true })
    await cho(() => expect(container.textContent).toContain('Chưa có phòng nào đang đăng'))
    expect(container.textContent).not.toContain('Không có phòng nào khớp')
  })

  it('phòng có ảnh tải lên: thẻ dùng ảnh đầu, chi tiết có dải ảnh đổi được; toà chưa có ảnh hiện "Chưa có ảnh"', async () => {
    await mount('/tim-phong?tatca=1')
    await cho(() => expect(container.querySelector('[data-testid="card-phong-102"] img')?.getAttribute('src')).toBe('/api/public/anh/5'))
    await act(async () => { window.history.pushState({}, '', '/phong-trong/2'); window.dispatchEvent(new PopStateEvent('popstate')) })
    await cho(() => expect(container.querySelectorAll('.ct-dai button').length).toBe(2))
    expect(container.querySelector('.ct-anh > img')?.getAttribute('src')).toBe('/api/public/anh/5')
    await act(async () => (container.querySelector('.ct-dai button[aria-label="Xem ảnh 2"]') as HTMLElement).click())
    expect(container.querySelector('.ct-anh > img')?.getAttribute('src')).toBe('/api/public/anh/6')
  })

  it('/kham-pha chuyển sang /tim-phong và giữ query', async () => {
    await mount('/kham-pha?toa=1')
    await cho(() => expect(window.location.pathname).toBe('/tim-phong'))
    expect(window.location.search).toContain('toa=1')
    await cho(() => expect(container.querySelector('h1')?.textContent).toBe('Tìm phòng'))
  })

  it('khách vào trang của app thì về /dang-nhap; đã đăng nhập vào /dang-nhap thì về trang đầu theo vai', async () => {
    await mount('/hom-nay')
    await cho(() => expect(window.location.pathname).toBe('/dang-nhap'))
    expect(container.querySelector('input[autocomplete="username"]')).not.toBeNull()
    await act(async () => root.unmount())
    root = createRoot(container)
    window.history.replaceState({}, '', '/dang-nhap')
    mockFetch({ me: 'THO' }); storeToken('t')
    await act(async () => root.render(<App />))
    await cho(() => expect(window.location.pathname).toBe('/viec-cua-toi'))
  })

  it('đăng nhập ở /dang-nhap vào đúng trang đầu theo vai; đăng xuất về trang chủ', async () => {
    vaiTroDangNhap = 'CHU'
    await mount('/dang-nhap')
    const form = await vi.waitFor(() => { const f = container.querySelector('form'); expect(f).not.toBeNull(); return f as HTMLFormElement })
    await act(async () => {
      setValue(form.querySelector('input[autocomplete="username"]') as HTMLInputElement, '0999000011')
      setValue(form.querySelector('input[type="password"]') as HTMLInputElement, 'x')
      form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
    })
    await cho(() => expect(window.location.pathname).toBe('/hom-nay'))
    const dangXuat = await vi.waitFor(() => { const b = container.querySelector('[data-testid="topbar-logout"], [data-testid="nav-logout"]') as HTMLElement; expect(b).not.toBeNull(); return b })
    await act(async () => dangXuat.click())
    await cho(() => expect(window.location.pathname).toBe('/'))
    await cho(() => expect(container.querySelector('h1')?.textContent).toContain('Quản lý cả tòa nhà'))
    expect(container.querySelector('header a.dau-cong')?.getAttribute('href')).toBe('/dang-nhap')
  })

  it('đăng nhập có đường quên mật khẩu, đăng ký và tìm phòng', async () => {
    await mount('/dang-nhap')
    expect(container.querySelector('main form a[href="/quen-mat-khau"]')).not.toBeNull()
    expect(container.querySelector('main a[href="/dang-ky"]')).not.toBeNull()
    expect(container.querySelector('header a[href="/tim-phong"]')).not.toBeNull()
  })

  describe('Tìm phòng', () => {
    it('chỉ hiện phòng trống mặc định, lọc theo tiện ích (hòa/hoà là một) và mức giá, ghi bộ lọc lên URL', async () => {
      await mount('/tim-phong')
      await cho(() => expect(container.querySelector('[data-testid="card-phong-101"]')).not.toBeNull())
      expect(container.querySelector('[data-testid="card-phong-103"]')).toBeNull() // đang thuê
      expect(container.querySelectorAll('h1').length).toBe(1)
      const chip = (nhan: string) => [...container.querySelectorAll<HTMLButtonElement>('.loc-chip')].find((b) => b.textContent?.startsWith(nhan))!
      await act(async () => chip('Ban công').click())
      expect(container.querySelector('[data-testid="card-phong-101"]')).toBeNull()
      expect(container.querySelector('[data-testid="card-phong-102"]')).not.toBeNull()
      expect(window.location.search).toContain('ti=Ban+c%C3%B4ng')
      await act(async () => chip('Ban công').click())
      const gia = container.querySelectorAll('select')[1] as HTMLSelectElement
      await act(async () => setValue(gia, 'DUOI_3_5'))
      await cho(() => expect(container.textContent).toContain('Không có phòng nào khớp'))
      expect(container.textContent).toContain('1 phòng khớp điều kiện nhưng đang có người thuê')
      await act(async () => ([...container.querySelectorAll('button')].find((b) => b.textContent === 'Xem cả phòng đang có người thuê') as HTMLButtonElement).click())
      expect(container.querySelector('[data-testid="card-phong-103"]')?.className).toContain('het')
      await act(async () => ([...container.querySelectorAll('button')].find((b) => b.textContent === 'Đặt lại bộ lọc') as HTMLButtonElement).click())
      expect(window.location.search).toBe('')
    })

    it('Quay lại kết quả giữ bộ lọc và từ khóa của danh sách', async () => {
      await mount('/tim-phong?gia=TREN_5&q=102')
      const phong = await vi.waitFor(() => { const a = container.querySelector<HTMLAnchorElement>('[data-testid="card-phong-102"]'); expect(a).not.toBeNull(); return a! })
      await act(async () => phong.click())
      await cho(() => expect(container.querySelector('h1')?.textContent).toBe('Phòng 102'))
      const quayLai = [...container.querySelectorAll<HTMLAnchorElement>('main a')].find((a) => a.textContent?.trim() === 'Quay lại kết quả')
      expect(quayLai).toBeDefined()
      await act(async () => quayLai!.click())
      expect(window.location.pathname + window.location.search).toBe('/tim-phong?gia=TREN_5&q=102')
      expect(container.querySelector<HTMLInputElement>('input[type="search"]')?.value).toBe('102')
    })

    it('đọc bộ lọc từ URL (?toa=…&gia=…)', async () => {
      await mount('/tim-phong?gia=TREN_5')
      await cho(() => expect(container.querySelector('[data-testid="card-phong-102"]')).not.toBeNull())
      expect(container.querySelector('[data-testid="card-phong-101"]')).toBeNull()
    })

    it('lỗi mạng: báo lỗi và có nút Tải lại', async () => {
      window.history.replaceState({}, '', '/tim-phong')
      vi.stubGlobal('fetch', vi.fn(async () => { throw new Error('Mất mạng') }))
      root = createRoot(container)
      await act(async () => root.render(<App />))
      await cho(() => expect(container.querySelector('[role="alert"]')?.textContent).toContain('Mất mạng'))
    })
  })

  describe('Chi tiết phòng và đặt lịch xem', () => {
    const dien = async (sdt: string) => {
      const f = container.querySelector('#dat-lich') as HTMLFormElement
      await act(async () => {
        setValue(f.querySelector('[name="hoTen"]') as HTMLInputElement, 'Nguyễn Văn An')
        setValue(f.querySelector('[name="soDienThoai"]') as HTMLInputElement, sdt)
      })
      await act(async () => f.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })))
    }

    it('gửi POST /api/public/dat-lich-hen đúng phòng, toà, số điện thoại đã gọn; hiện bảng xác nhận kèm mã', async () => {
      await mount('/phong-trong/2')
      await cho(() => expect(container.querySelector('#dat-lich')).not.toBeNull())
      expect(container.querySelector('h1')?.textContent).toBe('Phòng 102')
      expect(container.textContent).toContain('Điện sinh hoạt')
      await dien('0912 345 678')
      await cho(() => expect(container.querySelector('#dat-lich[role="status"]')).not.toBeNull())
      expect(posts).toHaveLength(1)
      expect(posts[0].url).toBe('/api/public/dat-lich-hen')
      expect(posts[0].body).toMatchObject({ hoTen: 'Nguyễn Văn An', soDienThoai: '0912345678', phongId: 2, toaNhaId: 1 })
      expect(container.textContent).toContain('Mã lịch hẹn')
      expect(container.textContent).toContain('0912 345 678')
    })

    it('số điện thoại sai: báo ngay dưới ô, không gửi', async () => {
      await mount('/phong-trong/1')
      await cho(() => expect(container.querySelector('#dat-lich')).not.toBeNull())
      await dien('12345')
      expect(container.querySelector('#l-soDienThoai')?.textContent).toBe('Số điện thoại gồm đúng 10 chữ số.')
      expect(container.querySelector('[name="soDienThoai"]')?.getAttribute('aria-invalid')).toBe('true')
      expect(posts).toHaveLength(0)
    })

    it('máy chủ từ chối: hiện lời báo, form còn nguyên để gửi lại', async () => {
      await mount('/phong-trong/1', { datLichLoi: true })
      await cho(() => expect(container.querySelector('#dat-lich')).not.toBeNull())
      await dien('0912345678')
      await cho(() => expect(container.querySelector('#dat-lich [role="alert"]')?.textContent).toContain('vừa có người đặt'))
      expect(container.querySelector('#dat-lich')?.tagName).toBe('FORM')
    })

    it('phòng đang thuê: không có form, có đường dẫn tới phòng trống cùng toà; phòng không tồn tại: báo không tìm thấy', async () => {
      await mount('/phong-trong/3')
      await cho(() => expect(container.querySelector('h1')?.textContent).toBe('Phòng 103'))
      expect(container.querySelector('#dat-lich')).toBeNull()
      expect(container.textContent).toContain('Đang có người thuê')
      await act(async () => root.unmount())
      root = createRoot(container)
      window.history.replaceState({}, '', '/phong-trong/999')
      mockFetch()
      await act(async () => root.render(<App />))
      await cho(() => expect(container.querySelector('h1')?.textContent).toBe('Không tìm thấy phòng này'))
    })

    it('ước tính một tháng đổi theo số điện nhập', async () => {
      await mount('/phong-trong/1')
      await cho(() => expect(container.querySelector('#uoc-tinh')).not.toBeNull())
      const tong = () => container.querySelector('.ut-tong b')?.textContent?.replace(/\s/g, ' ')
      const truoc = tong()
      await act(async () => setValue(container.querySelector('#uoc-tinh [name="kwh"]') as HTMLInputElement, '200'))
      expect(tong()).not.toBe(truoc)
    })
  })
})
