// @vitest-environment jsdom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import NenTang from '../nenTang/NenTang'
import { layMenuTheoVaiTro } from '../roleNavigation'
import { MoiVaoArdo } from './MoiVaoArdo'
import ThanhVien from './ThanhVien'

declare global { var IS_REACT_ACT_ENVIRONMENT: boolean | undefined }
const json = (b: unknown, status = 200) => new Response(status === 204 ? null : JSON.stringify(b), { status, headers: { 'Content-Type': 'application/json' } })
const TOA = [{ id: 1, maToa: 'A', ten: 'Toà A' }, { id: 2, maToa: 'B', ten: 'Toà B' }]
const TV = [
  { id: 1, hoTen: 'Chủ nhà', emailChe: 'c***@ardo.vn', vaiTro: 'CHU', toaNhaIds: [], trangThai: 'HOAT_DONG', nguoiMoi: null, laChinhMinh: true },
  { id: 5, hoTen: 'Lan Quản Lý', emailChe: 'l***@mail.vn', vaiTro: 'QUAN_LY', toaNhaIds: [1], trangThai: 'CHO_DUYET', nguoiMoi: null, laChinhMinh: false },
  { id: 6, hoTen: 'Hùng Thợ', emailChe: 'h***@mail.vn', vaiTro: 'THO', toaNhaIds: [], trangThai: 'HOAT_DONG', nguoiMoi: null, laChinhMinh: false },
  { id: 7, hoTen: 'Mai QL', emailChe: 'm***@mail.vn', vaiTro: 'QUAN_LY', toaNhaIds: [1], trangThai: 'HOAT_DONG', nguoiMoi: null, laChinhMinh: false },
  { id: null, hoTen: null, emailChe: 'n***@gmail.com', vaiTro: 'QUAN_LY', toaNhaIds: [2], trangThai: 'CHO_NHAN', nguoiMoi: 'Chủ nhà', laChinhMinh: false },
]

let container: HTMLDivElement, root: Root, goi: Array<{ url: string; method: string; body: any }>
let tra: (url: string, method: string) => Response | undefined
beforeEach(() => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true
  goi = []; tra = () => undefined
  vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
    const method = init?.method ?? 'GET'
    goi.push({ url, method, body: init?.body ? JSON.parse(String(init.body)) : undefined })
    const r = tra(url, method); if (r) return r
    if (url === '/api/thanh-vien' && method === 'GET') return json(TV)
    if (url === '/api/ma-tham-gia' && method === 'GET') return json([
      { id: 9, maCuoi: 'AB12C', vaiTro: 'QUAN_LY', toaNhaId: 1, tenToa: 'Toà A', nguoiThueId: null, tenNguoiThue: null, soLanDaDung: 0, soLanToiDa: 3, hetHan: '2026-12-31T00:00:00Z', trangThai: 'CON_DUNG', nguoiTao: 'Chủ nhà', canDuyet: true, ghiChu: null }])
    if (url === '/api/ma-tham-gia' && method === 'POST') return json({ id: 10, ma: 'ABCDE-FGHJK', lienKet: 'https://ardo.vn/tham-gia#ma=ABCDE-FGHJK', hetHan: '2026-12-06T00:00:00Z' }, 201)
    if (url === '/api/toa-nha') return json(TOA)
    if (url === '/api/thanh-vien/moi') return json({ daGui: true }, 202)
    return json(null, 204)
  }))
  container = document.createElement('div'); document.body.append(container); root = createRoot(container)
})
afterEach(() => { act(() => root.unmount()); container.remove(); vi.unstubAllGlobals() })

const nut = (ten: string) => { const l = [...document.querySelectorAll('button, a')]; const b = [...l].reverse().find((x) => x.textContent?.trim() === ten) ?? l.find((x) => x.textContent?.trim().startsWith(ten)); if (!b) throw new Error(`Không thấy nút ${ten}`); return b as HTMLElement }
const bam = async (ten: string) => { await act(async () => { nut(ten).click() }) }
const go = async (el: HTMLInputElement | HTMLSelectElement, v: string) => {
  const proto = el instanceof HTMLSelectElement ? HTMLSelectElement.prototype : HTMLInputElement.prototype
  await act(async () => { Object.getOwnPropertyDescriptor(proto, 'value')!.set!.call(el, v); el.dispatchEvent(new Event(el instanceof HTMLSelectElement ? 'change' : 'input', { bubbles: true })) })
}
const mo = async () => { await act(async () => { root.render(<ThanhVien token="t" />) }); await vi.waitFor(() => expect(container.textContent).toContain('Lan Quản Lý')) }
const nop = async () => { await act(async () => { document.querySelector<HTMLFormElement>('form[role="dialog"]')!.requestSubmit() }) }

describe('màn Thành viên', () => {
  it('tách quản lý và chủ nhà, thợ, người thuê; đổi nhóm bỏ từ khoá cũ', async () => {
    tra = (url) => url === '/api/thanh-vien' ? json([...TV, { ...TV[2], id: 8, hoTen: 'An thuê', vaiTro: 'NGUOI_THUE' }]) : undefined
    await mo()
    const ten = () => [...container.querySelectorAll('tbody b')].map((el) => el.textContent)
    expect(ten()).toEqual(['Chủ nhà · bạn', 'Lan Quản Lý', 'Mai QL'])
    await bam('Thợ')
    expect(ten()).toEqual(['Hùng Thợ'])
    await go(container.querySelector('input[type=search]')!, 'An thuê')
    expect(ten()).toEqual([])
    await bam('Người thuê')
    expect(container.querySelector<HTMLInputElement>('input[type=search]')!.value).toBe('')
    expect(ten()).toEqual(['An thuê'])
    await bam('Quản lý')
    expect(ten()).toContain('Lan Quản Lý')
  })

  it('tìm tên có dấu đúng dấu; tên không dấu và email vẫn tìm được', async () => {
    const ds = ['Nguyễn Hà', 'Hải', 'Khánh', 'Thanh', 'Ha'].map((hoTen, i) => ({
      ...TV[3], id: 20 + i, hoTen, emailChe: `${i}***@mail.vn`,
    }))
    tra = (url) => url === '/api/thanh-vien' ? json([...TV, ...ds]) : undefined
    await mo()
    const oTim = container.querySelector<HTMLInputElement>('input[type=search]')!
    const ten = () => [...container.querySelectorAll('tbody b')].map((el) => el.textContent)
    await go(oTim, ' HÀ ')
    expect(ten()).toEqual(['Nguyễn Hà'])
    await go(oTim, 'Hà'.normalize('NFD'))
    expect(ten()).toEqual(['Nguyễn Hà'])
    await go(oTim, 'ha')
    expect(ten()).toEqual(['Chủ nhà · bạn', 'Nguyễn Hà', 'Hải', 'Khánh', 'Thanh', 'Ha'])
    await go(oTim, 'N***@GMAIL.COM')
    expect(container.querySelector('tbody')?.textContent).toContain('n***@gmail.com')
    expect(ten()).toEqual([])
  })

  it('lời mời chờ nhận không hiện họ tên, chỉ email che', async () => {
    await mo()
    const hang = [...container.querySelectorAll('tr')].find((r) => r.textContent?.includes('n***@gmail.com'))!
    expect(hang.textContent).toContain('Đã mời n***@gmail.com · chờ nhận')
    expect(hang.querySelector('button')).toBeNull()
  })

  it('Duyệt, Từ chối, Khoá gọi đúng endpoint và tải lại', async () => {
    await mo()
    await bam('Duyệt'); expect(goi.some((g) => g.url === '/api/thanh-vien/5/duyet' && g.method === 'POST')).toBe(true)
    await bam('Từ chối'); expect(goi.some((g) => g.url === '/api/thanh-vien/5/tu-choi')).toBe(true)
    await bam('Thợ'); await bam('Khoá'); await bam('Khoá thành viên')
    expect(goi.some((g) => g.url === '/api/thanh-vien/6/khoa')).toBe(true)
    expect(goi.filter((g) => g.url === '/api/thanh-vien' && g.method === 'GET').length).toBeGreaterThan(1)
  })

  it('Đổi toà gọi PUT với danh sách toà', async () => {
    await mo()
    await bam('Đổi toà'); await act(async () => { [...document.querySelectorAll<HTMLInputElement>('form[role="dialog"] input[type=checkbox]')][1].click() }); await nop()
    expect(goi.find((g) => g.method === 'PUT')).toMatchObject({ url: expect.stringMatching(/^\/api\/thanh-vien\/\d+\/toa-nha$/), body: { toaNhaIds: expect.arrayContaining([2]) } })
  })

  it('Thêm thành viên: hai email khác nhau, cùng một câu "Đã gửi lời mời"', async () => {
    await mo()
    const tin: string[] = []
    for (const email of ['co-tai-khoan@mail.vn', 'chua-co@mail.vn']) {
      await bam('Thêm thành viên')
      await go(document.querySelector('input[type=email]')!, email)
      await go(document.querySelector('form[role="dialog"] select:not([required])')!, 'THO')
      await nop()
      await vi.waitFor(() => expect(container.querySelector('[role=status]')?.textContent).toContain(email))
      tin.push(container.querySelector('[role=status]')!.textContent!.replace(email, '{e}'))
    }
    expect(tin[0]).toBe('Đã gửi lời mời tới {e}.'); expect(tin[1]).toBe(tin[0])
    expect(goi.filter((g) => g.url === '/api/thanh-vien/moi').map((g) => g.body.email)).toEqual(['co-tai-khoan@mail.vn', 'chua-co@mail.vn'])
  })

  it('tạo mã: hiện mã một lần; đóng rồi không còn; mã QUAN_LY không tắt được "cần duyệt"; Zalo mở link đã mã hoá', async () => {
    await mo()
    await bam('Tạo mã tham gia')
    const duyet = document.querySelector<HTMLInputElement>('form[role="dialog"] input[type=checkbox]')!
    expect(duyet.checked).toBe(true); expect(duyet.disabled).toBe(true)
    await go(document.querySelector('form[role="dialog"] select[required]')!, '1')
    await bam('Tạo mã')
    await vi.waitFor(() => expect(document.querySelector('[data-testid=ma-moi]')?.textContent).toBe('ABCDE-FGHJK'))
    expect(goi.find((g) => g.url === '/api/ma-tham-gia' && g.method === 'POST')!.body).toMatchObject({ vaiTro: 'QUAN_LY', toaNhaId: 1, canDuyet: true })
    expect(document.body.textContent).toContain('Mã chỉ hiện một lần')
    expect(nut('Gửi qua Zalo').getAttribute('href')).toBe(`https://sp.zalo.me/plugins/share?url=${encodeURIComponent('https://ardo.vn/tham-gia#ma=ABCDE-FGHJK')}`)
    await bam('Đã lưu, đóng')
    expect(document.body.textContent).not.toContain('ABCDE-FGHJK')
    await bam('Tạo mã tham gia'); expect(document.body.textContent).not.toContain('ABCDE-FGHJK')
  })

  it('tab Mã tham gia: bảng 4 ký tự cuối và Thu hồi có xác nhận', async () => {
    await mo(); await bam('Mã tham gia')
    expect(container.textContent).toContain('…AB12C'); expect(container.textContent).toContain('0/3')
    await bam('Thu hồi'); expect(goi.some((g) => g.url.includes('thu-hoi'))).toBe(false)
    await bam('Thu hồi mã')
    expect(goi.some((g) => g.url === '/api/ma-tham-gia/9/thu-hoi' && g.method === 'POST')).toBe(true)
  })
})

describe('Mời vào Lumor (hồ sơ người thuê)', () => {
  it('gửi tới email với vaiTro NGUOI_THUE + nguoiThueId', async () => {
    await act(async () => { root.render(<MoiVaoArdo token="t" nguoiThueId={77} ten="An" onDong={() => undefined} />) })
    await bam('Gửi tới email'); await go(document.querySelector('input[type=email]')!, 'an@mail.vn')
    await act(async () => { document.querySelector('form')!.requestSubmit() })
    expect(goi.find((g) => g.url === '/api/thanh-vien/moi')!.body).toEqual({ email: 'an@mail.vn', vaiTro: 'NGUOI_THUE', nguoiThueId: 77 })
  })
  it('tạo mã 1 lần cho người này → hộp mã', async () => {
    await act(async () => { root.render(<MoiVaoArdo token="t" nguoiThueId={77} ten="An" onDong={() => undefined} />) })
    await bam('Tạo mã cho người này')
    await vi.waitFor(() => expect(document.querySelector('[data-testid=ma-moi]')).not.toBeNull())
    expect(goi.find((g) => g.url === '/api/ma-tham-gia' && g.method === 'POST')!.body).toEqual({ vaiTro: 'NGUOI_THUE', nguoiThueId: 77 })
  })
})

describe('Nền tảng', () => {
  const TC = [
    { id: 1, ma: 'ACME', ten: 'Nhà Acme', taoLuc: '2026-11-01T00:00:00Z', trangThai: 'HOAT_DONG', lyDoKhoa: null, soToaNha: 2, soPhong: 20, thanhVienTheoVai: { CHU: 1, QUAN_LY: 2 }, dangNhapGanNhat: null },
    { id: 2, ma: 'BETA', ten: 'Nhà Beta', taoLuc: '2026-11-05T00:00:00Z', trangThai: 'BI_KHOA', lyDoKhoa: 'x', soToaNha: 1, soPhong: 5, thanhVienTheoVai: { CHU: 1 }, dangNhapGanNhat: null },
  ]
  beforeEach(() => { tra = (url) => url === '/api/nen-tang/to-chuc' ? json(TC) : url === '/api/nen-tang/so-lieu' ? json({ toChucTheoTrangThai: { HOAT_DONG: 1, BI_KHOA: 1 }, taiKhoanMoi7Ngay: 4, taiKhoanMoi30Ngay: 9, toChucMoi7Ngay: 2, toChucMoi30Ngay: 2, toChucCoDangNhap7Ngay: 1 }) : undefined })
  it('hiện số liệu, khoá cần lý do, mở khoá', async () => {
    await act(async () => { root.render(<NenTang token="t" />) })
    await vi.waitFor(() => expect(container.textContent).toContain('Nhà Beta'))
    expect(container.textContent).toContain('2 tổ chức'); expect(container.textContent).toContain('Tài khoản mới')
    await bam('Khoá'); await bam('Khoá tổ chức')
    expect(goi.some((g) => g.url.endsWith('/khoa'))).toBe(false) // thiếu lý do
    await go(document.querySelector('input[aria-label="Lý do khoá"]')!, 'Nợ phí'); await bam('Khoá tổ chức')
    expect(goi.find((g) => g.url === '/api/nen-tang/to-chuc/1/khoa')!.body).toEqual({ lyDo: 'Nợ phí' })
    await bam('Mở khoá'); expect(goi.some((g) => g.url === '/api/nen-tang/to-chuc/2/mo-khoa')).toBe(true)
  })
})

describe('menu', () => {
  it('QTHT chỉ còn Nền tảng, không có mục nghiệp vụ; CHU có Thành viên', () => {
    expect(layMenuTheoVaiTro('QTHT').map((m) => m.nhan)).toEqual(['Nền tảng'])
    expect(layMenuTheoVaiTro('CHU').map((m) => m.nhan)).toContain('Thành viên')
  })
})