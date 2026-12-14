// @vitest-environment jsdom

import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App, { layDinhDanhHoaDonTuUrl } from './App'
import { clearStoredToken } from './authSession'
import { dangNhapMau, meMau } from './phienMau'
import type { ThongTinNguoiDung, ThongTinPhong, ThongTinQuanLyNguoiDung, ThongTinToaNha } from './api'

declare global {
  var IS_REACT_ACT_ENVIRONMENT: boolean | undefined
}

type MountedApp = {
  container: HTMLDivElement
  root: Root
}

const MENU_BY_ROLE: Array<{
  nguoiDung: ThongTinNguoiDung
  menuLabels: string[]
}> = [
  {
    nguoiDung: {
      id: 1,
      hoTen: 'Quản trị hệ thống',
      soDienThoai: '0900000001',
      vaiTro: 'QTHT',
      tenVaiTro: 'Quản trị hệ thống',
    },
    menuLabels: ['Nền tảng'],
  },
  {
    nguoiDung: {
      id: 2,
      hoTen: 'Chủ nhà mẫu',
      soDienThoai: '0900000002',
      vaiTro: 'CHU',
      tenVaiTro: 'Chủ nhà',
    },
    menuLabels: ['Hôm nay', 'Thông báo', 'Tiền', 'Đơn thanh toán', 'Báo cáo', 'Toà & phòng', 'Sự cố', 'Người thuê', 'Hợp đồng', 'Giá dịch vụ & cài đặt', 'Thành viên', 'Thanh toán tự động', 'Lịch xem phòng', 'An toàn PCCC', 'Nhật ký'],
  },
  {
    nguoiDung: {
      id: 3,
      hoTen: 'Quản lý Toà A',
      soDienThoai: '0900000003',
      vaiTro: 'QUAN_LY',
      tenVaiTro: 'Quản lý toà nhà',
    },
    menuLabels: ['Hôm nay', 'Thông báo', `Tháng ${new Date().getMonth() + 1}`, 'Thu tiền', 'Đơn thanh toán', 'Phòng', 'Sự cố', 'Lịch xem phòng', 'Người thuê', 'Hợp đồng', 'An toàn PCCC', 'Giá dịch vụ'],
  },
  {
    nguoiDung: {
      id: 4,
      hoTen: 'Thợ sửa chữa mẫu',
      soDienThoai: '0900000004',
      vaiTro: 'THO',
      tenVaiTro: 'Thợ sửa chữa',
    },
    menuLabels: ['Việc', 'Tiền công'],
  },
  {
    nguoiDung: {
      id: 5,
      hoTen: 'Người thuê mẫu',
      soDienThoai: '0900000006',
      vaiTro: 'NGUOI_THUE',
      tenVaiTro: 'Người thuê',
    },
    menuLabels: ['Tiền nhà', 'Báo hỏng', 'Phòng tôi', 'Lịch sử'],
  },
]

const ORIGINAL_INNER_WIDTH = window.innerWidth

describe('App role navigation', () => {
  let mountedApp: MountedApp | null = null

  beforeEach(() => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true
    vi.restoreAllMocks()
    clearStoredToken()
    localStorage.removeItem('ma.toaNhaId')
    window.history.replaceState({}, '', '/')
    document.body.innerHTML = ''
  })

  afterEach(async () => {
    if (mountedApp) {
      await act(async () => {
        mountedApp?.root.unmount()
      })
      mountedApp = null
    }
    clearStoredToken()
    vi.restoreAllMocks()
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: ORIGINAL_INNER_WIDTH })
  })

  it.each(MENU_BY_ROLE.filter(({ nguoiDung }) => nguoiDung.vaiTro !== 'THO'))(
    'FR-AUT-04 shows the exact menu for server role $nguoiDung.vaiTro',
    async ({ nguoiDung, menuLabels }) => {
      mountedApp = await mountAppAndLogin(nguoiDung)
      await vi.waitFor(() => {
        expect(readMenuLabels(mountedApp!.container)).toEqual(menuLabels)
      })

      expect(mountedApp.container.textContent).toContain(nguoiDung.tenVaiTro)
    },
  )

  describe('chuyển cảnh khi điều hướng', () => {
    type CapNhat = () => void | Promise<void>
    let startViewTransition: ReturnType<typeof vi.fn<(cb: CapNhat) => ReturnType<typeof taoChuyenCanh>>>
    let animate: ReturnType<typeof vi.fn>
    const html = document.documentElement
    const lienKet = (href: string) => mountedApp!.container.querySelector<HTMLAnchorElement>(`nav a[href="${href}"]`)!
    const bamChuot = (href: string) => lienKet(href).dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1 }))
    const taoChuyenCanh = (p: Promise<void>, finished = p) => ({ ready: p, finished, updateCallbackDone: p, skipTransition() {} })
    const choXong = async () => {
      await act(async () => { await startViewTransition.mock.results.at(-1)?.value.finished })
    }

    beforeEach(async () => {
      mountedApp = await mountAppAndLogin(MENU_BY_ROLE[2].nguoiDung, '/hom-nay')
      startViewTransition = vi.fn((cb: CapNhat) => taoChuyenCanh(Promise.resolve(cb())))
      animate = vi.fn(() => ({ cancel: vi.fn() }))
      Object.defineProperty(document, 'startViewTransition', { configurable: true, writable: true, value: startViewTransition })
      Object.defineProperty(Element.prototype, 'animate', { configurable: true, value: animate })
      vi.stubGlobal('matchMedia', () => ({ matches: false }))
    })

    afterEach(() => {
      Reflect.deleteProperty(document, 'startViewTransition')
      Reflect.deleteProperty(Element.prototype, 'animate')
      delete html.dataset.chuyenTrang
      vi.unstubAllGlobals()
    })

    it('chỉ chuyển cảnh khi đổi trang, không chạy lại khi đổi bộ lọc trên cùng trang', async () => {
      const nav = mountedApp!.container.querySelector('nav')
      expect(animate).not.toHaveBeenCalled()
      await act(async () => {
        bamChuot('/phong')
        expect(startViewTransition).toHaveBeenCalledTimes(1)
        expect(html.dataset.chuyenTrang).toBe('1')
        expect(mountedApp!.container.querySelector('main')?.dataset.url).toBe('/phong')
      })
      expect(window.location.pathname).toBe('/phong')
      expect(mountedApp!.container.querySelector('nav')).toBe(nav)
      expect(animate).not.toHaveBeenCalled()
      await choXong()
      expect(html.dataset.chuyenTrang).toBeUndefined()

      await act(async () => {
        window.history.pushState({}, '', '/phong?toaNhaId=2')
        window.dispatchEvent(new PopStateEvent('popstate'))
      })
      expect(startViewTransition).toHaveBeenCalledTimes(1)
      expect(animate).not.toHaveBeenCalled()
    })

    it('không chuyển cảnh khi Enter trên liên kết đang focus-visible', async () => {
      const link = lienKet('/phong')
      link.focus()
      // jsdom không mô phỏng focus-visible và click do Enter như trình duyệt thật.
      const matches = link.matches.bind(link)
      vi.spyOn(link, 'matches').mockImplementation((selector) => selector === ':focus-visible' || matches(selector))
      await act(async () => link.click())
      expect(window.location.pathname).toBe('/phong')
      expect(startViewTransition).not.toHaveBeenCalled()
      expect(animate).not.toHaveBeenCalled()
    })

    it('không chuyển cảnh khi bật giảm chuyển động', async () => {
      vi.stubGlobal('matchMedia', (query: string) => ({ matches: query === '(prefers-reduced-motion: reduce)' }))
      await act(async () => { bamChuot('/phong') })
      expect(window.location.pathname).toBe('/phong')
      expect(startViewTransition).not.toHaveBeenCalled()
      expect(animate).not.toHaveBeenCalled()
    })

    it('dùng WAAPI khi trình duyệt không có View Transitions', async () => {
      const cancel = vi.fn()
      animate.mockReturnValue({ cancel })
      Reflect.deleteProperty(document, 'startViewTransition')
      await act(async () => { bamChuot('/phong') })
      expect(animate).toHaveBeenCalledExactlyOnceWith(
        [{ opacity: 0.72, transform: 'translateY(8px)' }, { opacity: 1, transform: 'translateY(0)' }],
        { duration: 240, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' },
      )
      expect(html.dataset.chuyenTrang).toBeUndefined()
      await act(async () => { bamChuot('/hom-nay') })
      expect(cancel).toHaveBeenCalledTimes(1)
      expect(animate).toHaveBeenCalledTimes(2)
    })

    it('giữ tên chuyển cảnh khi bấm nhanh và đến đúng trang dù cập nhật còn chờ', async () => {
      const capNhat: CapNhat[] = []
      const ketThuc: Array<() => void> = []
      startViewTransition.mockImplementation((cb) => {
        capNhat.push(cb)
        return taoChuyenCanh(Promise.resolve(), new Promise((resolve) => ketThuc.push(resolve)))
      })
      await act(async () => {
        bamChuot('/phong')
        bamChuot('/hom-nay')
        expect(startViewTransition).toHaveBeenCalledTimes(2)
        expect(html.dataset.chuyenTrang).toBe('1')
        expect(window.location.pathname).toBe('/hom-nay')
        await capNhat[0]()
        ketThuc[0]()
      })
      expect(html.dataset.chuyenTrang).toBe('1')
      await act(async () => {
        await capNhat[1]()
        ketThuc[1]()
      })
      expect(window.location.pathname).toBe('/hom-nay')
      expect(html.dataset.chuyenTrang).toBeUndefined()
      expect(animate).not.toHaveBeenCalled()
    })
  })

  it('giữ lựa chọn giao diện tối khi dựng lại khung và trở về sáng bằng cùng nút', async () => {
    const html = document.documentElement
    const nut = () => mountedApp!.container.querySelector<HTMLButtonElement>('button[aria-label="Giao diện tối"]')!
    localStorage.removeItem('ma.theme')
    delete html.dataset.theme
    try {
      mountedApp = await mountAppAndLogin(MENU_BY_ROLE[2].nguoiDung)
      expect(nut()).not.toBeNull()
      expect(nut().getAttribute('aria-pressed')).toBe('false')
      expect(html.dataset.theme).not.toBe('dark')
      await act(async () => nut().click())
      expect(nut().getAttribute('aria-pressed')).toBe('true')
      expect(html.dataset.theme).toBe('dark')
      await act(async () => mountedApp!.root.unmount())
      mountedApp = null
      delete html.dataset.theme
      mountedApp = await mountAppAndLogin(MENU_BY_ROLE[2].nguoiDung)
      expect(nut().getAttribute('aria-pressed')).toBe('true')
      expect(html.dataset.theme).toBe('dark')
      await act(async () => nut().click())
      expect(nut().getAttribute('aria-pressed')).toBe('false')
      expect(html.dataset.theme).not.toBe('dark')
    } finally {
      localStorage.removeItem('ma.theme')
      delete html.dataset.theme
    }
  })

  it('FR-AUT-04 shows the manager shell with job-based groups, a fixed building box and a slim top bar', async () => {
    const quanLyToaNha = MENU_BY_ROLE[2]
    mountedApp = await mountAppAndLogin(quanLyToaNha.nguoiDung)

    await vi.waitFor(() => {
      expect(mountedApp!.container.textContent).toContain('Hôm nay')
      expect(mountedApp!.container.textContent).toContain('Sự cố')
      expect(mountedApp!.container.querySelector('.sb-toa')).not.toBeNull() // trước đây khớp nhầm chữ "Tất cả toà được phân công" của QuanLyDashboard cũ; hộp toà cố định đã có test ở designComponents.test.tsx
    })

    expect(mountedApp.container.textContent).toContain('Quản lý toà nhà')
    expect(mountedApp.container.textContent).not.toContain('Không gian quản lý')
    expect(mountedApp.container.textContent).not.toContain('Tháng 09/2026')
    const timNhanh = mountedApp.container.querySelector<HTMLButtonElement>('button[aria-label^="Tìm nhanh"]')
    expect(timNhanh?.textContent).toContain('Tìm phòng, người, hoá đơn')
    expect(timNhanh?.textContent).not.toContain('⌘K')
    expect(mountedApp.container.querySelector('.crumb')).toBeNull()
  })

  it('FR-MNT-02 shows the shared notification route and unread badge in the application shell', async () => {
    const quanLyToaNha = MENU_BY_ROLE[2]
    const fetchMock = buildFetchMock(quanLyToaNha.nguoiDung, {
      notificationsResponse: {
        thongBao: [{
          maThamChieu: '11111111-1111-4111-8111-111111111111',
          tieuDe: 'Yêu cầu sửa chữa mới',
          noiDung: 'Phòng 302 báo hỏng: vòi nước bị rỉ — Gấp',
          daDoc: false,
          docLuc: null,
          taoLuc: '2026-09-08T12:00:00Z',
        }],
        soChuaDoc: 1,
      },
    })
    mountedApp = await mountAppAndLogin(quanLyToaNha.nguoiDung, '/thong-bao', fetchMock)

    await vi.waitFor(() => {
      expect(mountedApp!.container.querySelector('[data-testid="notification-screen"]')).not.toBeNull()
    })

    expect(mountedApp.container.textContent).toContain('Thông báo')
    expect(mountedApp.container.textContent).toContain('Phòng 302 báo hỏng')
    expect(mountedApp.container.querySelector('[data-testid="topbar-notifications"]')?.textContent).toContain('1')
    expect(mountedApp.container.querySelector('nav a[href="/thong-bao"]')?.getAttribute('aria-current')).toBe('page')
    expect(mountedApp.container.querySelector('nav a[href="/thong-bao"] .count')?.textContent).toBe('1')
  })

  it('FR-MNT-02 removes the shell unread badge after the notification is marked as read', async () => {
    const quanLyToaNha = MENU_BY_ROLE[2]
    const notification = {
      maThamChieu: '11111111-1111-4111-8111-111111111111',
      tieuDe: 'Yêu cầu sửa chữa mới',
      noiDung: 'Phòng 302 báo hỏng: vòi nước bị rỉ — Gấp',
      daDoc: false,
      docLuc: null,
      taoLuc: '2026-09-08T12:00:00Z',
    }
    const fetchMock = buildFetchMock(quanLyToaNha.nguoiDung, {
      notificationsResponse: { thongBao: [notification], soChuaDoc: 1 },
      notificationReadResponse: { ...notification, daDoc: true, docLuc: '2026-09-08T12:05:00Z' },
    })
    mountedApp = await mountAppAndLogin(quanLyToaNha.nguoiDung, '/thong-bao', fetchMock)

    const markRead = await vi.waitFor(() => {
      const button = mountedApp!.container.querySelector('[data-testid="mark-read"]')
      expect(button).not.toBeNull()
      return button as HTMLButtonElement
    })
    expect(mountedApp.container.querySelector('[data-testid="topbar-unread-count"]')?.textContent).toBe('1')

    await act(async () => markRead.click())

    await vi.waitFor(() => {
      expect(mountedApp!.container.querySelector('[data-testid="topbar-unread-count"]')).toBeNull()
    })
  })

  it('FR-INV-02 isolates application chrome from the invoice A4 print surface', async () => {
    mountedApp = await mountAppAndLogin(MENU_BY_ROLE[2].nguoiDung, '/hoa-don')

    const appShell = mountedApp.container.querySelector('main') as HTMLElement
    const nav = await vi.waitFor(() => mountedApp!.container.querySelector('nav') as HTMLElement)

    expect(appShell.classList.contains('ma-app-shell')).toBe(true)
    expect(nav.classList.contains('ma-no-print')).toBe(true)
    expect(appShell.querySelectorAll('.ma-no-print')).toHaveLength(2)
  })

  it('NFR-USA-01 login screen at /dang-nhap exposes its named form in main', async () => {
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: 360 })
    window.history.replaceState({}, '', '/dang-nhap')
    vi.stubGlobal('fetch', buildFetchMock(MENU_BY_ROLE[2].nguoiDung))
    const container = document.createElement('div')
    document.body.appendChild(container)
    const root = createRoot(container)
    mountedApp = { container, root }
    await act(async () => { root.render(<App />) })
    await vi.waitFor(() => expect(container.querySelector('main form[aria-labelledby="auth-title"]')).not.toBeNull())
  })

  it('cập nhật tiêu đề tab sau đăng nhập và khi chuyển màn trong app', async () => {
    mountedApp = await mountAppAndLogin(MENU_BY_ROLE[2].nguoiDung)
    expect(window.location.pathname).toBe('/hom-nay')
    expect(document.title).toBe('Hôm nay — Lumor')
    await act(async () => {
      window.history.pushState({}, '', '/su-co?id=332')
      window.dispatchEvent(new PopStateEvent('popstate'))
    })
    expect(document.title).toBe('Sự cố — Lumor')
  })

  it('NFR-USA-01 hides the manager sidebar at 360px behind a ☰ drawer that traps focus, closes on Esc and returns focus', async () => {
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: 360 })
    const quanLyToaNha = MENU_BY_ROLE[2]
    mountedApp = await mountAppAndLogin(quanLyToaNha.nguoiDung)

    const menuButton = await vi.waitFor(() => {
      const element = mountedApp!.container.querySelector('button[aria-label="Mở menu"]')
      expect(element).not.toBeNull()
      return element as HTMLButtonElement
    })
    expect(mountedApp.container.querySelector('[data-testid="mobile-nav-bar"]')).toBeNull()
    expect(mountedApp.container.querySelector('nav a[href="/phong"]')).toBeNull()

    await act(async () => menuButton.focus())
    await act(async () => menuButton.click())
    const dialog = mountedApp.container.querySelector('[role="dialog"]') as HTMLElement
    expect(dialog).not.toBeNull()
    expect(dialog.getAttribute('aria-modal')).toBe('true')
    expect(document.body.style.overflow).toBe('hidden')
    expect(menuButton.getAttribute('aria-expanded')).toBe('true')
    expect([...dialog.querySelectorAll('a')].map((link) => link.textContent?.trim())).toEqual(quanLyToaNha.menuLabels)
    expect(dialog.querySelector('[data-testid="nav-logout"]')).not.toBeNull()

    await act(async () => { document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })) })
    expect(mountedApp.container.querySelector('[role="dialog"]')).toBeNull()
    expect(document.body.style.overflow).not.toBe('hidden')
    expect(document.activeElement).toBe(menuButton)

    await act(async () => menuButton.click())
    await act(async () => ((mountedApp!.container.querySelector('[role="dialog"] a[href="/phong"]')) as HTMLAnchorElement).click())
    expect(window.location.pathname).toBe('/phong')
    expect(mountedApp.container.querySelector('[role="dialog"]')).toBeNull()
  })

  it('NFR-USA-01 closes the drawer when the backdrop is pressed', async () => {
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: 360 })
    mountedApp = await mountAppAndLogin(MENU_BY_ROLE[2].nguoiDung)
    const menuButton = await vi.waitFor(() => mountedApp!.container.querySelector('button[aria-label="Mở menu"]') as HTMLButtonElement)
    await act(async () => menuButton.click())
    const backdrop = mountedApp.container.querySelector('.ngan-nen') as HTMLElement
    await act(async () => backdrop.click())
    expect(mountedApp.container.querySelector('[role="dialog"]')).toBeNull()
  })

  it('NFR-USA-01 gives the tenant a four-slot bottom bar at 360px and no drawer button', async () => {
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: 360 })
    const khach = MENU_BY_ROLE[4]
    mountedApp = await mountAppAndLogin(khach.nguoiDung)
    const bar = await vi.waitFor(() => {
      const element = mountedApp!.container.querySelector('[data-testid="mobile-nav-bar"]')
      expect(element).not.toBeNull()
      return element as HTMLElement
    })
    expect(bar.querySelectorAll('a')).toHaveLength(4)
    expect([...bar.querySelectorAll('a')].map((link) => link.getAttribute('aria-label') ?? link.textContent?.trim())).toEqual(['Tiền nhà', 'Báo hỏng', 'Phòng tôi', 'Lịch sử'])
    expect(mountedApp.container.querySelector('button[aria-label="Mở menu"]')).toBeNull()
    expect(mountedApp.container.querySelector('[data-testid="topbar-logout"]')).not.toBeNull()
  })

  it('NFR-USA-01 preserves the vertical left navigation contract at desktop width', async () => {
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: 1024 })
    mountedApp = await mountAppAndLogin(MENU_BY_ROLE[2].nguoiDung)

    const nav = await vi.waitFor(() => mountedApp!.container.querySelector('nav') as HTMLElement)
    const appShell = mountedApp.container.querySelector('main') as HTMLElement

    expect(nav.dataset.navigationLayout).toBe('side')
    expect(nav.style.position).toBe('')
    expect(nav.style.width).toBe('var(--ma-nav-width)')
    expect(appShell.style.gridTemplateColumns).toBe('var(--ma-nav-width) minmax(0, 1fr)')
    expect(readMenuLabels(mountedApp.container)).toEqual(MENU_BY_ROLE[2].menuLabels)
  })

  it('NFR-USA-03 gives every role-navigation link the 44px mobile hit target', async () => {
    const quanLyToaNha = MENU_BY_ROLE[2]
    mountedApp = await mountAppAndLogin(quanLyToaNha.nguoiDung)

    await vi.waitFor(() => {
      expect(mountedApp!.container.querySelectorAll('nav a')).not.toHaveLength(0)
    })

    for (const link of mountedApp.container.querySelectorAll('nav a')) {
      expect((link as HTMLElement).style.minHeight).toBe('var(--ma-hit-mobile)')
    }
  })

  it('FR-MTR-01 ensures the connection status panel is removed from business routes', async () => {
    const quanLyToaNha = MENU_BY_ROLE[2]
    mountedApp = await mountAppAndLogin(quanLyToaNha.nguoiDung, '/ghi-chi-so')

    await vi.waitFor(() => {
      expect(mountedApp!.container.querySelector('h1')?.textContent).toMatch(/^Tháng/)
    })
    expect(mountedApp!.container.querySelector('#status-title')).toBeNull()
    expect(mountedApp!.container.textContent).not.toContain('BẢN KIỂM TRA KẾT NỐI')
  })

  it('FR-MTR-01 routes CHU to the scoped meter-reading screen from dashboard links', async () => {
    const chuSoHuu = MENU_BY_ROLE[1]
    mountedApp = await mountAppAndLogin(chuSoHuu.nguoiDung, '/ghi-chi-so?toaNhaId=1')

    await vi.waitFor(() => {
      expect(mountedApp!.container.querySelector('h1')?.textContent).toMatch(/^Tháng/)
    })
    expect(mountedApp.container.querySelectorAll('h1')).toHaveLength(1)
  })

  it('FR-RPT-01 routes CHU to the financial and operational overview screen', async () => {
    const chuSoHuu = MENU_BY_ROLE[1]
    mountedApp = await mountAppAndLogin(chuSoHuu.nguoiDung, '/bao-cao')

    await vi.waitFor(() => {
      expect(mountedApp!.container.querySelector('[data-testid="report-overview-screen"]')).not.toBeNull()
    })
  })

  it('FR-RPT-02 sends the old CHU /cong-no route to the Thu tiền screen and keeps its query', async () => {
    const chuSoHuu = MENU_BY_ROLE[1]
    mountedApp = await mountAppAndLogin(chuSoHuu.nguoiDung, '/cong-no?toaNhaId=2')

    await vi.waitFor(() => {
      expect(window.location.pathname).toBe('/thu-tien')
      expect(window.location.search).toBe('?toaNhaId=2')
    })
  })

  it('FR-RPT-02/FR-RPT-08 routes CHU to the maintenance-cost report and keeps the route out of manager navigation', async () => {
    const chuSoHuu = MENU_BY_ROLE[1]
    const fetchMock = buildFetchMock(chuSoHuu.nguoiDung, {
      maintenanceCostResponse: maintenanceCostFixture(),
    })
    mountedApp = await mountAppAndLogin(chuSoHuu.nguoiDung, '/bao-cao/chi-phi-bao-tri', fetchMock)

    await vi.waitFor(() => {
      expect(mountedApp!.container.querySelector('[data-testid="maintenance-cost-report-screen"]')).not.toBeNull()
    })
    expect(mountedApp.container.querySelector('nav[aria-label="Báo cáo"] a[aria-current="page"]')?.textContent).toBe('Chi phí bảo trì')
    expect(mountedApp.container.querySelector('nav[data-navigation-layout] a[aria-current="page"]')?.textContent).toBe('Báo cáo')

    const quanLy = MENU_BY_ROLE[2]
    const managerApp = await mountAppAndLogin(quanLy.nguoiDung, '/bao-cao/chi-phi-bao-tri')
    await vi.waitFor(() => expect(managerApp.container.textContent).toContain('Trang này dành cho'))
    expect(readMenuLabels(managerApp.container)).not.toContain('Chi phí bảo trì')
    await act(async () => managerApp.root.unmount())
  })

  it('FR-RPT-02/FR-RPT-08 follows a maintenance-cost source link into the scoped repair detail loader', async () => {
    const chuSoHuu = MENU_BY_ROLE[1]
    const fetchMock = buildFetchMock(chuSoHuu.nguoiDung, {
      maintenanceCostResponse: maintenanceCostDrillDownFixture(),
      repairDetailResponse: repairDetailFixture(),
    })
    mountedApp = await mountAppAndLogin(chuSoHuu.nguoiDung, '/bao-cao/chi-phi-bao-tri', fetchMock)

    const sourceLink = await vi.waitFor(() => {
      const link = mountedApp!.container.querySelector('[data-maintenance-cost-row="41"] a')
      expect(link).not.toBeNull()
      return link as HTMLAnchorElement
    })

    await act(async () => sourceLink.click())

    await vi.waitFor(() => {
      expect(window.location.pathname).toBe('/su-co')
      expect(window.location.search).toBe('?yeuCauId=41')
      expect(mountedApp!.container.querySelector('[data-repair-detail="41"]')).not.toBeNull()
    })
    expect(mountedApp.container.querySelector('[data-repair-detail="41"]')?.textContent).toContain('Thay aptomat')
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/yeu-cau-sua-chua/41',
      expect.objectContaining({ headers: { Authorization: 'Bearer header.payload.signature' } }),
    )
  })

  it('FR-RPT-03 opens a debt invoice with only its invoice id, including a settlement invoice', async () => {
    const chuSoHuu = MENU_BY_ROLE[1]
    const debtInvoiceResponse = {
      hoaDonId: 12,
      maHoaDon: 'QUYET-12',
      kyId: null,
      hopDongId: 21,
      soPhong: '102',
      nguoiThue: 'Người thuê quyết toán',
      ngayPhatHanh: '2040-08-10',
      hanThanhToan: '2040-08-17',
      trangThai: 'DA_PHAT_HANH',
      tongTien: '1250000.00',
      daThu: '0.00',
      conLai: '1250000.00',
      cacDong: [],
    }
    const fetchMock = buildFetchMock(chuSoHuu.nguoiDung, { debtInvoiceResponse })
    mountedApp = await mountAppAndLogin(chuSoHuu.nguoiDung, '/hoa-don?hoaDonId=12', fetchMock)

    await vi.waitFor(() => {
      expect(mountedApp!.container.querySelector('[data-testid="invoice-detail"]')).not.toBeNull()
    })
    expect(fetchMock).toHaveBeenCalledWith('/api/bao-cao/cong-no/hoa-don/12', expect.objectContaining({ headers: { Authorization: 'Bearer header.payload.signature' } }))
  })

  it('FR-AUT-04 shows a friendly no-permission state for a typed route outside the role menu', async () => {
    const chuSoHuu = MENU_BY_ROLE[1]
    mountedApp = await mountAppAndLogin(chuSoHuu.nguoiDung, '/nen-tang')

    await vi.waitFor(() => {
      expect(mountedApp!.container.textContent).toContain('Trang này dành cho')
    })

    expect(readMenuLabels(mountedApp.container)).toEqual(chuSoHuu.menuLabels)
    expect(mountedApp.container.querySelector('h1')?.textContent).toBe('Trang này dành cho Quản trị hệ thống')
    expect(mountedApp.container.textContent).toContain('Về Hôm nay')
  })


  it('FR-BLD-01 lets the owner create a building (form in drawer) while showing the February closing-day rule', async () => {
    const chuSoHuu = MENU_BY_ROLE[1]
    const fetchMock = buildFetchMock(chuSoHuu.nguoiDung)
    vi.stubGlobal('fetch', fetchMock)
    mountedApp = await mountAppAndLogin(chuSoHuu.nguoiDung, '/toa-nha', fetchMock)

    await vi.waitFor(() => {
      expect(mountedApp!.container.querySelector('[data-testid="building-catalog"]')).not.toBeNull()
      expect(mountedApp!.container.textContent).toContain('Toà A')
    })

    await act(async () => {
      findButton(mountedApp!.container, 'Khai báo toà mới').click()
    })

    const createForm = await vi.waitFor(() => {
      const form = document.querySelector('[data-testid="building-form"]')
      expect(form).not.toBeNull()
      return form as HTMLFormElement
    })
    expect(document.body.textContent).toContain('tháng hai')

    await act(async () => {
      setInputValue(createForm.querySelector('input[name="maToa"]') as HTMLInputElement, 'TN-C')
      setInputValue(createForm.querySelector('input[name="ten"]') as HTMLInputElement, 'Toà C')
      setTextAreaValue(createForm.querySelector('textarea[name="diaChi"]') as HTMLTextAreaElement, 'Địa chỉ mới')
      setInputValue(createForm.querySelector('input[name="soTang"]') as HTMLInputElement, '3')
      setInputValue(createForm.querySelector('input[name="ngayChotSo"]') as HTMLInputElement, '28')
      setInputValue(createForm.querySelector('input[name="soNgayHanTt"]') as HTMLInputElement, '5')
      setInputValue(createForm.querySelector('input[name="maNganHang"]') as HTMLInputElement, '970436')
      setInputValue(createForm.querySelector('input[name="tkNganHang"]') as HTMLInputElement, '0123456789')
      setInputValue(createForm.querySelector('input[name="nguongThatThoat"]') as HTMLInputElement, '12.35')
    })

    const mandatoryPhotoPolicy = createForm.querySelector('input[name="batBuocAnhCongTo"]') as HTMLInputElement
    expect(mandatoryPhotoPolicy.checked).toBe(false)

    await act(async () => {
      createForm.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
    })

    await vi.waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith('/api/toa-nha', expect.objectContaining({ method: 'POST' }))
      expect(mountedApp!.container.textContent).toContain('Toà C')
    })

    const createCall = fetchMock.mock.calls.find(([input, init]) => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.pathname : input.url
      return url === '/api/toa-nha' && init?.method === 'POST'
    })
    const chonToa = () => mountedApp!.container.querySelector<HTMLButtonElement>('button.sb-toa')!
    expect(chonToa().getAttribute('aria-label')).toBe('Toà đang xem: Toà C')
    await act(async () => chonToa().click())
    expect(mountedApp.container.querySelector('#ma-toa-3')?.textContent).toBe('Toà C')
    await act(async () => chonToa().click())
    await act(async () => mountedApp!.container.querySelector<HTMLAnchorElement>('[data-building-row="3"]')!.click())
    await vi.waitFor(() => expect(mountedApp!.container.querySelector('h1')?.textContent).toBe('Toà C'))
    expect(window.location.pathname).toBe('/toa-nha/3')
    expect(chonToa().getAttribute('aria-label')).toBe('Toà đang xem: Toà C')
    await act(async () => chonToa().click())
    await act(async () => mountedApp!.container.querySelector<HTMLElement>('#ma-toa-2')!.click())
    await vi.waitFor(() => expect(mountedApp!.container.querySelector('h1')?.textContent).toBe('Toà B'))
    expect(window.location.pathname).toBe('/toa-nha/2')
    expect(chonToa().getAttribute('aria-label')).toBe('Toà đang xem: Toà B')
    await act(async () => chonToa().click())
    await act(async () => mountedApp!.container.querySelector<HTMLElement>('#ma-toa-tat-ca')!.click())
    expect(window.location.pathname).toBe('/toa-nha')
    expect(chonToa().getAttribute('aria-label')).toBe('Toà đang xem: Tất cả 3 toà')

    expect(JSON.parse(String(createCall?.[1]?.body))).toEqual({
      maToa: 'TN-C',
      ten: 'Toà C',
      diaChi: 'Địa chỉ mới',
      soTang: 3,
      ngayChotSo: 28,
      soNgayHanTt: 5,
      maNganHang: '970436',
      tkNganHang: '0123456789',
      nguongThatThoat: '12.35',
      batBuocAnhCongTo: false,
    })
  })

  it('hồ sơ lấy toà từ đường dẫn đã xác thực, không lấy query cũ hoặc ID ngoài danh sách', async () => {
    const { nguoiDung } = MENU_BY_ROLE[1]
    localStorage.setItem('ma.toaNhaId', '1')
    mountedApp = await mountAppAndLogin(nguoiDung, '/toa-nha/2?toaNhaId=1')
    const nhanToa = () => mountedApp!.container.querySelector('.sb-toa')?.getAttribute('aria-label')
    await vi.waitFor(() => expect(nhanToa()).toBe('Toà đang xem: Toà B'))
    await act(async () => {
      window.history.pushState({}, '', '/toa-nha/999')
      window.dispatchEvent(new PopStateEvent('popstate'))
    })
    await vi.waitFor(() => expect(mountedApp!.container.textContent).toContain('Không tìm thấy toà nhà này'))
    expect(nhanToa()).toBe('Toà đang xem: Toà B')
  })

  it('Back/Forward đổi nhóm Người thuê mà không áp lại mã tòa cũ trong URL', async () => {
    const { nguoiDung } = MENU_BY_ROLE[1]
    const base = buildFetchMock(nguoiDung)
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => String(input) === '/api/nguoi-thue?q='
      ? new Response('[]', { headers: { 'Content-Type': 'application/json' } })
      : base(input, init))
    mountedApp = await mountAppAndLogin(nguoiDung, '/nguoi-thue?toaNhaId=1', fetchMock)
    const { container } = mountedApp
    const toa = () => container.querySelector<HTMLButtonElement>('button.sb-toa')!
    const nhom = () => container.querySelectorAll<HTMLButtonElement>('.nt-nhom button')[1]
    await vi.waitFor(() => expect(toa().getAttribute('aria-label')).toBe('Toà đang xem: Toà A'))
    await act(async () => toa().click())
    await act(async () => container.querySelector<HTMLElement>('#ma-toa-2')!.click())
    await vi.waitFor(() => expect(nhom().disabled).toBe(false))
    await act(async () => nhom().click())
    const urlNhom = window.location.href
    for (const url of ['/nguoi-thue?toaNhaId=1', urlNhom]) {
      await act(async () => {
        window.history.replaceState({}, '', url)
        window.dispatchEvent(new PopStateEvent('popstate'))
      })
      expect(toa().getAttribute('aria-label')).toBe('Toà đang xem: Toà B')
    }
    expect(nhom().getAttribute('aria-pressed')).toBe('true')
  })

  it('FR-BLD-02 lets the manager filter rooms by floor, create a room without client status, preview a batch, and confirm it later', async () => {
    const quanLy = MENU_BY_ROLE[2]
    const fetchMock = buildFetchMock(quanLy.nguoiDung)
    vi.stubGlobal('fetch', fetchMock)
    mountedApp = await mountAppAndLogin(quanLy.nguoiDung, '/phong', fetchMock)

    await vi.waitFor(() => {
      expect(mountedApp!.container.querySelector('[data-testid="room-catalog"]')).not.toBeNull()
      expect(mountedApp!.container.textContent).toContain('201')
      expect(mountedApp!.container.textContent).toContain('101')
    })

    expect(mountedApp.container.querySelector('[data-testid="room-form"]')).toBeNull()

    await act(async () => {
      setSelectValue(mountedApp!.container.querySelector('select[name="tangLoc"]') as HTMLSelectElement, '3')
    })

    await vi.waitFor(() => {
      expect(mountedApp!.container.textContent).toContain('301')
      expect(mountedApp!.container.textContent).not.toContain('201')
      expect(mountedApp!.container.textContent).not.toContain('101')
    })

    await act(async () => findButton(mountedApp!.container, 'Khai báo phòng mới').click())
    await act(async () => {
      const roomForm = mountedApp!.container.querySelector('[data-testid="room-form"]') as HTMLFormElement
      expect(roomForm.closest('dialog')).not.toBeNull()
      expect(roomForm.textContent).not.toContain('Trạng thái')
      setInputValue(roomForm.querySelector('input[name="soPhong"]') as HTMLInputElement, '305')
      setInputValue(roomForm!.querySelector('input[name="tang"]') as HTMLInputElement, '3')
      setInputValue(roomForm!.querySelector('input[name="dienTich"]') as HTMLInputElement, '22.50')
      setInputValue(roomForm!.querySelector('input[name="sucChua"]') as HTMLInputElement, '4')
      setInputValue(roomForm!.querySelector('input[name="giaThueMacDinh"]') as HTMLInputElement, '3.500.000,00')
      setInputValue(roomForm!.querySelector('input[name="loaiPhong"]') as HTMLInputElement, 'Studio')
      roomForm!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
    })

    await vi.waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith('/api/toa-nha/1/phong', expect.objectContaining({ method: 'POST' }))
      expect(mountedApp!.container.textContent).toContain('305')
    })
    expect(mountedApp.container.textContent).not.toContain('Chi tiết phòng 305')

    const createCall = fetchMock.mock.calls.find(([input, init]) => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.pathname : input.url
      return url === '/api/toa-nha/1/phong' && init?.method === 'POST'
    })
    expect(JSON.parse(String(createCall?.[1]?.body))).toEqual({
      soPhong: '305',
      tang: 3,
      dienTich: '22.50',
      sucChua: 4,
      giaThueMacDinh: '3500000.00',
      loaiPhong: 'Studio',
    })

    await act(async () => {
      setSelectValue(mountedApp!.container.querySelector('select[name="tangLoc"]') as HTMLSelectElement, '')
      findButton(mountedApp!.container, 'Khai báo phòng mới').click()
    })
    await act(async () => findButton(mountedApp!.container, 'Khai báo hàng loạt').click())

    const previewForm = await vi.waitFor(() => {
      const form = mountedApp!.container.querySelector('[data-testid="room-batch-form"]')
      expect(form).not.toBeNull()
      return form as HTMLFormElement
    })

    await act(async () => {
      setInputValue(previewForm.querySelector('input[name="soBatDau"]') as HTMLInputElement, '201')
      setInputValue(previewForm.querySelector('input[name="soKetThuc"]') as HTMLInputElement, '203')
      setInputValue(previewForm.querySelector('input[name="tang"]') as HTMLInputElement, '2')
      setInputValue(previewForm.querySelector('input[name="dienTich"]') as HTMLInputElement, '20.00')
      setInputValue(previewForm.querySelector('input[name="sucChua"]') as HTMLInputElement, '3')
      setInputValue(previewForm.querySelector('input[name="giaThueMacDinh"]') as HTMLInputElement, '3.200.000,00')
      setInputValue(previewForm.querySelector('input[name="loaiPhong"]') as HTMLInputElement, 'Studio')
      previewForm.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
    })

    await vi.waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith('/api/toa-nha/1/phong/hang-loat/xem-truoc', expect.objectContaining({ method: 'POST' }))
      expect(mountedApp!.container.textContent).toContain('201, 202, 203')
    })
    expect(mountedApp.container.textContent).not.toContain('Đã tạo dãy phòng')

    await act(async () => {
      findButton(mountedApp!.container, 'Xác nhận tạo dãy phòng').click()
    })

    await vi.waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith('/api/toa-nha/1/phong/hang-loat', expect.objectContaining({ method: 'POST' }))
      expect(mountedApp!.container.textContent).toContain('Đã tạo dãy phòng 201 - 203.')
      expect(mountedApp!.container.textContent).toContain('203')
    })
    expect(mountedApp.container.textContent).not.toContain('Chi tiết phòng 201')
  })

  it('FR-BLD-02 confirms the exact batch payload that was previewed even after the form changes', async () => {
    const quanLy = MENU_BY_ROLE[2]
    const fetchMock = buildFetchMock(quanLy.nguoiDung)
    vi.stubGlobal('fetch', fetchMock)
    mountedApp = await mountAppAndLogin(quanLy.nguoiDung, '/phong', fetchMock)

    await vi.waitFor(() => {
      expect(mountedApp!.container.querySelector('[data-testid="room-catalog"]')).not.toBeNull()
    })

    await act(async () => findButton(mountedApp!.container, 'Khai báo phòng mới').click())
    await act(async () => findButton(mountedApp!.container, 'Khai báo hàng loạt').click())

    const previewForm = await vi.waitFor(() => {
      const form = mountedApp!.container.querySelector('[data-testid="room-batch-form"]')
      expect(form).not.toBeNull()
      return form as HTMLFormElement
    })

    const previewPayload = {
      soBatDau: '401',
      soKetThuc: '403',
      tang: 4,
      dienTich: '21.50',
      sucChua: 4,
      giaThueMacDinh: '4500000.00',
      loaiPhong: 'Penthouse',
    }

    await act(async () => {
      setInputValue(previewForm.querySelector('input[name="soBatDau"]') as HTMLInputElement, previewPayload.soBatDau)
      setInputValue(previewForm.querySelector('input[name="soKetThuc"]') as HTMLInputElement, previewPayload.soKetThuc)
      setInputValue(previewForm.querySelector('input[name="tang"]') as HTMLInputElement, String(previewPayload.tang))
      setInputValue(previewForm.querySelector('input[name="dienTich"]') as HTMLInputElement, previewPayload.dienTich)
      setInputValue(previewForm.querySelector('input[name="sucChua"]') as HTMLInputElement, String(previewPayload.sucChua))
      setInputValue(previewForm.querySelector('input[name="giaThueMacDinh"]') as HTMLInputElement, '4.500.000,00 đ')
      setInputValue(previewForm.querySelector('input[name="loaiPhong"]') as HTMLInputElement, previewPayload.loaiPhong)
      previewForm.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
    })

    await vi.waitFor(() => {
      expect(mountedApp!.container.textContent).toContain('401, 402, 403')
    })

    await act(async () => {
      setInputValue(previewForm.querySelector('input[name="soBatDau"]') as HTMLInputElement, '501')
      setInputValue(previewForm.querySelector('input[name="soKetThuc"]') as HTMLInputElement, '502')
      setInputValue(previewForm.querySelector('input[name="tang"]') as HTMLInputElement, '5')
      setInputValue(previewForm.querySelector('input[name="dienTich"]') as HTMLInputElement, '99.99')
      setInputValue(previewForm.querySelector('input[name="sucChua"]') as HTMLInputElement, '9')
      setInputValue(previewForm.querySelector('input[name="giaThueMacDinh"]') as HTMLInputElement, '9.999.999,99')
      setInputValue(previewForm.querySelector('input[name="loaiPhong"]') as HTMLInputElement, 'Loft')
      findButton(mountedApp!.container, 'Xác nhận tạo dãy phòng').click()
    })

    await vi.waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith('/api/toa-nha/1/phong/hang-loat', expect.objectContaining({ method: 'POST' }))
    })

    const confirmCall = fetchMock.mock.calls.find(([input, init]) => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.pathname : input.url
      return url === '/api/toa-nha/1/phong/hang-loat' && init?.method === 'POST'
    })
    expect(JSON.parse(String(confirmCall?.[1]?.body))).toEqual(previewPayload)
  })

  it('FR-BLD-02 does not append a newly created room outside the active floor filter', async () => {
    const quanLy = MENU_BY_ROLE[2]
    const fetchMock = buildFetchMock(quanLy.nguoiDung)
    vi.stubGlobal('fetch', fetchMock)
    mountedApp = await mountAppAndLogin(quanLy.nguoiDung, '/phong', fetchMock)

    await vi.waitFor(() => {
      expect(mountedApp!.container.querySelector('[data-testid="room-catalog"]')).not.toBeNull()
    })

    await act(async () => {
      setSelectValue(mountedApp!.container.querySelector('select[name="tangLoc"]') as HTMLSelectElement, '3')
    })

    await vi.waitFor(() => {
      expect(mountedApp!.container.textContent).toContain('301')
      expect(mountedApp!.container.textContent).not.toContain('201')
    })

    await act(async () => findButton(mountedApp!.container, 'Khai báo phòng mới').click())
    const roomForm = mountedApp!.container.querySelector('[data-testid="room-form"]') as HTMLFormElement
    await act(async () => {
      setInputValue(roomForm.querySelector('input[name="soPhong"]') as HTMLInputElement, '205')
      setInputValue(roomForm.querySelector('input[name="tang"]') as HTMLInputElement, '2')
      setInputValue(roomForm.querySelector('input[name="dienTich"]') as HTMLInputElement, '20.00')
      setInputValue(roomForm.querySelector('input[name="sucChua"]') as HTMLInputElement, '3')
      setInputValue(roomForm.querySelector('input[name="giaThueMacDinh"]') as HTMLInputElement, '3.200.000,00')
      setInputValue(roomForm.querySelector('input[name="loaiPhong"]') as HTMLInputElement, 'Studio')
      roomForm.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
    })

    await vi.waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith('/api/toa-nha/1/phong', expect.objectContaining({ method: 'POST' }))
    })
    expect(mountedApp!.container.querySelector('.room-management .building-list')?.textContent).not.toContain('205')
  })

  it('FR-BLD-03 groups rooms by floor, shows compact status totals, and opens room detail from existing room data', async () => {
    const quanLy = MENU_BY_ROLE[2]
    const fetchMock = buildFetchMock(quanLy.nguoiDung, {
      roomsByBuilding: new Map<number, ThongTinPhong[]>([
        [1, buildFloorMapRooms(1)],
        [2, []],
      ]),
    })
    vi.stubGlobal('fetch', fetchMock)
    mountedApp = await mountAppAndLogin(quanLy.nguoiDung, '/phong', fetchMock)

    await vi.waitFor(() => expect(mountedApp!.container.textContent).toContain('Sơ đồ tầng'))
    await act(async () => {
      ;[...mountedApp!.container.querySelectorAll('button')].find((b) => b.textContent?.trim() === 'Sơ đồ tầng')!.click()
    })
    const floorMap = await vi.waitFor(() => {
      const element = mountedApp!.container.querySelector('[data-testid="room-floor-map"]')
      expect(element).not.toBeNull()
      return element as HTMLElement
    })

    const floorSections = [...floorMap.querySelectorAll('[data-testid="room-floor-section"]')]
    expect(floorSections).toHaveLength(4)
    expect(floorSections.map((section) => section.querySelector('h4')?.textContent?.trim())).toEqual([
      'Tầng 4',
      'Tầng 3',
      'Tầng 2',
      'Tầng 1',
    ])

    const firstFloorRooms = [...floorSections[0].querySelectorAll('[data-testid="room-tile"]')].map(
      (tile) => tile.querySelector('.room-tile__number')?.textContent?.trim(),
    )
    expect(firstFloorRooms).toEqual(['401', '402', '403', '404', '405'])

    const compactGrid = floorMap.querySelector('[data-testid="room-floor-grid"]')
    expect(compactGrid?.getAttribute('data-compact-layout')).toBe('true')
    expect(floorMap.querySelectorAll('[data-testid="room-tile"]')).toHaveLength(20)
    expect(mountedApp.container.textContent).toContain('20 phòng')

    expect(mountedApp.container.querySelector('.ma-dautrang-phu')?.textContent).toContain('5 trống · 7 đang thuê · 4 đang sửa')

    // Lô x3: không còn ô chi tiết dưới danh sách phòng; bấm ô phòng mở hồ sơ phòng.
    expect(mountedApp.container.querySelector('[data-testid="room-detail"]')).toBeNull()

    const tile403 = [...mountedApp.container.querySelectorAll('[data-testid="room-tile"]')].find(
      (tile) => tile.querySelector('.room-tile__number')?.textContent?.trim() === '403',
    )
    expect(tile403).not.toBeUndefined()
    expect(tile403?.textContent).toContain('Đã đặt cọc')
    expect(tile403?.className).toContain('room-tile--da_coc')

    const tile204 = [...mountedApp.container.querySelectorAll('[data-testid="room-tile"]')].find(
      (tile) => tile.querySelector('.room-tile__number')?.textContent?.trim() === '204',
    )
    expect(tile204).not.toBeUndefined()
    expect(tile204?.textContent).toContain('Ngừng')
    expect(tile204?.className).toContain('room-tile--ngung')

    await act(async () => {
      ;(tile403 as HTMLButtonElement).click()
    })
    expect(window.location.pathname).toMatch(/^\/phong\/\d+$/)
    expect(window.location.search).toBe('?toaNhaId=1')
  })
})
async function mountAppAndLogin(nguoiDung: ThongTinNguoiDung, path = '/', fetchMock = buildFetchMock(nguoiDung)) {
  clearStoredToken() // lần mount trước (cùng test) đã lưu token; /api/auth/me giờ có mock nên sẽ khôi phục phiên cũ
  window.history.replaceState({}, '', '/dang-nhap') // đăng nhập nằm ở /dang-nhap; '/' giờ là trang chủ công khai
  vi.stubGlobal('fetch', fetchMock)

  const container = document.createElement('div')
  document.body.appendChild(container)
  const root = createRoot(container)

  await act(async () => {
    root.render(<App />)
  })

  const form = await vi.waitFor(() => {
    const loginForm = container.querySelector('form')
    expect(loginForm).not.toBeNull()
    return loginForm as HTMLFormElement
  })
  const phoneInput = form.querySelector('input[autocomplete="username"]') as HTMLInputElement
  const passwordInput = form.querySelector('input[type="password"]') as HTMLInputElement

  await act(async () => {
    setInputValue(phoneInput, '0900000099')
    setInputValue(passwordInput, 'runtime-ticket-05')
    form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
  })

  if (path !== '/') {
    await act(async () => {
      window.history.replaceState({}, '', path)
      window.dispatchEvent(new PopStateEvent('popstate'))
    })
  }

  return { container, root }
}

function setInputValue(input: HTMLInputElement, value: string) {
  const valueSetter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set
  valueSetter?.call(input, value)
  input.dispatchEvent(new Event('input', { bubbles: true }))
}

function setTextAreaValue(textarea: HTMLTextAreaElement, value: string) {
  const valueSetter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')?.set
  valueSetter?.call(textarea, value)
  textarea.dispatchEvent(new Event('input', { bubbles: true }))
}

function setSelectValue(select: HTMLSelectElement, value: string) {
  const valueSetter = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value')?.set
  valueSetter?.call(select, value)
  select.dispatchEvent(new Event('change', { bubbles: true }))
}

function findButton(container: HTMLDivElement, label: string) {
  const button = [...container.querySelectorAll('button')].find((candidate) => candidate.textContent?.trim() === label)
  expect(button).not.toBeUndefined()
  return button as HTMLButtonElement
}

function buildFetchMock(
  nguoiDung: ThongTinNguoiDung,
  options?: {
    roomsByBuilding?: Map<number, ThongTinPhong[]>
    invoiceResponse?: Record<string, unknown>
    latestTenantInvoiceResponse?: Record<string, unknown>
    historyResponse?: Record<string, unknown>[]
    consumptionResponse?: Record<string, unknown>
    contractResponse?: Record<string, unknown>[]
    managerInvoiceResponse?: Record<string, unknown>[]
    debtResponse?: Record<string, unknown>
    maintenanceCostResponse?: Record<string, unknown>
    repairDetailResponse?: Record<string, unknown>
    debtInvoiceResponse?: Record<string, unknown>
    notificationsResponse?: { thongBao: Record<string, unknown>[]; soChuaDoc: number }
    notificationReadResponse?: Record<string, unknown>
  },
) {
  const accounts: ThongTinQuanLyNguoiDung[] = [
    {
      id: 1,
      hoTen: 'Quản trị hệ thống',
      soDienThoai: '0900000001',
      vaiTro: 'QTHT',
      tenVaiTro: 'Quản trị hệ thống',
      trangThai: 'HOAT_DONG',
      tenTrangThai: 'Hoạt động',
      toaNhaIds: [],
    },
    {
      id: 2,
      hoTen: 'Chủ nhà mẫu',
      soDienThoai: '0900000002',
      vaiTro: 'CHU',
      tenVaiTro: 'Chủ nhà',
      trangThai: 'HOAT_DONG',
      tenTrangThai: 'Hoạt động (máy chủ)',
      toaNhaIds: [1, 2],
    },
  ]
  const buildings: ThongTinToaNha[] = [
    {
      id: 1,
      maToa: 'A',
      ten: 'Toà A',
      diaChi: 'Địa chỉ Toà A',
      soTang: 5,
      ngayChotSo: 25,
      soNgayHanTt: 7,
      maNganHang: '970405',
      tkNganHang: '123456789',
      nguongThatThoat: '20.00',
      batBuocAnhCongTo: false,
    },
    {
      id: 2,
      maToa: 'B',
      ten: 'Toà B',
      diaChi: 'Địa chỉ Toà B',
      soTang: 5,
      ngayChotSo: 25,
      soNgayHanTt: 7,
      maNganHang: '970422',
      tkNganHang: '987654321',
      nguongThatThoat: '20.00',
      batBuocAnhCongTo: false,
    },
  ]
  const roles = [
    { vaiTro: 'QTHT', tenVaiTro: 'Quản trị hệ thống' },
    { vaiTro: 'CHU', tenVaiTro: 'Chủ nhà' },
    { vaiTro: 'QUAN_LY', tenVaiTro: 'Quản lý toà nhà' },
    { vaiTro: 'THO', tenVaiTro: 'Thợ sửa chữa (máy chủ)' },
    { vaiTro: 'NGUOI_THUE', tenVaiTro: 'Người thuê' },
  ]
  const roomsByBuilding = options?.roomsByBuilding ?? new Map<number, ThongTinPhong[]>([
    [1, [
      {
        id: 11,
        toaNhaId: 1,
        soPhong: '101',
        tang: 1,
        dienTich: '18.00',
        sucChua: 2,
        giaThueMacDinh: '2800000.00',
        loaiPhong: 'Studio',
        trangThai: 'TRONG',
        tenTrangThai: 'Trống',
      },
      {
        id: 12,
        toaNhaId: 1,
        soPhong: '201',
        tang: 2,
        dienTich: '20.00',
        sucChua: 3,
        giaThueMacDinh: '3200000.00',
        loaiPhong: 'Studio',
        trangThai: 'TRONG',
        tenTrangThai: 'Trống',
      },
      {
        id: 13,
        toaNhaId: 1,
        soPhong: '301',
        tang: 3,
        dienTich: '24.00',
        sucChua: 4,
        giaThueMacDinh: '3900000.00',
        loaiPhong: 'Gác xép',
        trangThai: 'DANG_THUE',
        tenTrangThai: 'Đang thuê',
      },
    ]],
    [2, []],
  ])
  let nextAccountId = 6
  let nextBuildingId = 3
  let nextRoomId = 20

  return vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.pathname : input.url
    const method = init?.method ?? 'GET'

    if (url === '/api/health') {
      return new Response(JSON.stringify({ status: 'UP', database: 'UP' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    }

    if (url === '/api/auth/login') {
      return new Response(JSON.stringify(dangNhapMau(nguoiDung)), { status: 200, headers: { 'Content-Type': 'application/json' } })
    }
    if (url === '/api/auth/me') {
      return new Response(JSON.stringify(meMau(nguoiDung)), { status: 200, headers: { 'Content-Type': 'application/json' } })
    }

    if (url === '/api/cong/hoa-don-moi-nhat' && method === 'GET') {
      const body = options?.latestTenantInvoiceResponse
        ? { coHoaDon: true, hoaDon: options.latestTenantInvoiceResponse }
        : { coHoaDon: false, thongBao: 'Chưa có hoá đơn nào cho tài khoản này.' }
      return new Response(JSON.stringify(body), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    }

    if (url === '/api/thong-bao' && method === 'GET') {
      return new Response(JSON.stringify(options?.notificationsResponse ?? { thongBao: [], soChuaDoc: 0 }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    }

    if (url.match(/^\/api\/thong-bao\/[^/]+\/da-doc$/) && method === 'POST') {
      return new Response(JSON.stringify(options?.notificationReadResponse ?? { ...(options?.notificationsResponse?.thongBao[0] ?? {}), daDoc: true }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    }

    if (url === '/api/cong/hoa-don' && method === 'GET') {
      return new Response(JSON.stringify(options?.historyResponse ?? []), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    }

    if (url.startsWith('/api/cong/tieu-thu') && method === 'GET') {
      return new Response(JSON.stringify(options?.consumptionResponse ?? { dien: [], nuoc: [] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    }

    if (url === '/api/cong/hop-dong' && method === 'GET') {
      return new Response(JSON.stringify(options?.contractResponse ?? []), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    }

    if (url.startsWith('/api/hop-dong?') && method === 'GET') {
      return new Response(JSON.stringify(options?.contractResponse ?? []), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    }

    if (url.startsWith('/api/hoa-don?') && method === 'GET') {
      return new Response(JSON.stringify(options?.managerInvoiceResponse ?? []), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    }

    if (url.startsWith('/api/bao-cao/cong-no') && method === 'GET') {
      const debtInvoiceMatch = url.match(/^\/api\/bao-cao\/cong-no\/hoa-don\/(\d+)$/)
      if (debtInvoiceMatch && options?.debtInvoiceResponse) {
        return new Response(JSON.stringify(options.debtInvoiceResponse), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      }
      return new Response(JSON.stringify(options?.debtResponse ?? { toaNhaId: null, tinhLuc: '2040-08-15T10:00+07:00', congNo: [] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    }

    if (url.startsWith('/api/bao-cao/chi-phi-bao-tri?') && method === 'GET') {
      return new Response(JSON.stringify(options?.maintenanceCostResponse ?? maintenanceCostFixture()), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    }

    const repairDetailMatch = url.match(/^\/api\/yeu-cau-sua-chua\/(\d+)$/)
    if (repairDetailMatch && method === 'GET' && options?.repairDetailResponse) {
      return new Response(JSON.stringify(options.repairDetailResponse), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    }

    const tenantInvoiceMatch = url.match(/^\/api\/cong\/hoa-don\/(\d+)$/)
    if (tenantInvoiceMatch && method === 'GET' && options?.invoiceResponse) {
      return new Response(JSON.stringify(options.invoiceResponse), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    }

    if (url === '/api/nguoi-dung/vai-tro') {
      return new Response(JSON.stringify(roles), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    }

    if (url === '/api/nguoi-dung' && method === 'GET') {
      return new Response(JSON.stringify(accounts), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    }

    if (url === '/api/toa-nha') {
      if (method === 'POST') {
        const payload = JSON.parse(String(init?.body)) as Omit<ThongTinToaNha, 'id'>
        const created: ThongTinToaNha = { ...payload, id: nextBuildingId++ }
        buildings.push(created)
        return new Response(JSON.stringify(created), {
          status: 201,
          headers: { 'Content-Type': 'application/json' },
        })
      }

      return new Response(JSON.stringify(buildings), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    }

    const buildingIdMatch = url.match(/^\/api\/toa-nha\/(\d+)$/)
    if (buildingIdMatch && method === 'PUT') {
      const buildingId = Number(buildingIdMatch[1])
      const current = buildings.find((building) => building.id === buildingId)
      if (!current) throw new Error(`Unknown building: ${buildingId}`)
      const payload = JSON.parse(String(init?.body)) as Omit<ThongTinToaNha, 'id'>
      const updated = { ...current, ...payload, id: buildingId }
      const buildingIndex = buildings.findIndex((building) => building.id === buildingId)
      buildings[buildingIndex] = updated
      return new Response(JSON.stringify(updated), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    }

    const roomListMatch = url.match(/^\/api\/toa-nha\/(\d+)\/phong(?:\?tang=(\d+))?$/)
    if (roomListMatch && method === 'GET') {
      const buildingId = Number(roomListMatch[1])
      const tang = roomListMatch[2] ? Number(roomListMatch[2]) : null
      const rooms = roomsByBuilding.get(buildingId) ?? []
      const filtered = tang === null ? rooms : rooms.filter((room) => room.tang === tang)
      return new Response(JSON.stringify(filtered), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    }

    const roomCreateMatch = url.match(/^\/api\/toa-nha\/(\d+)\/phong$/)
    if (roomCreateMatch && method === 'POST') {
      const buildingId = Number(roomCreateMatch[1])
      const payload = JSON.parse(String(init?.body)) as Omit<ThongTinPhong, 'id' | 'toaNhaId' | 'trangThai' | 'tenTrangThai'>
      const created: ThongTinPhong = {
        ...payload,
        id: nextRoomId++,
        toaNhaId: buildingId,
        trangThai: 'TRONG',
        tenTrangThai: 'Trống',
      }
      const rooms = roomsByBuilding.get(buildingId) ?? []
      roomsByBuilding.set(buildingId, [...rooms, created])
      return new Response(JSON.stringify(created), {
        status: 201,
        headers: { 'Content-Type': 'application/json' },
      })
    }

    const roomPreviewMatch = url.match(/^\/api\/toa-nha\/(\d+)\/phong\/hang-loat\/xem-truoc$/)
    if (roomPreviewMatch && method === 'POST') {
      const buildingId = Number(roomPreviewMatch[1])
      const payload = JSON.parse(String(init?.body)) as {
        soBatDau: string
        soKetThuc: string
        tang: number
        dienTich: string
        sucChua: number
        giaThueMacDinh: string
        loaiPhong: string
      }
      const preview = buildPreviewRooms(buildingId, payload)
      return new Response(JSON.stringify({ phong: preview }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    }

    const roomBatchMatch = url.match(/^\/api\/toa-nha\/(\d+)\/phong\/hang-loat$/)
    if (roomBatchMatch && method === 'POST') {
      const buildingId = Number(roomBatchMatch[1])
      const payload = JSON.parse(String(init?.body)) as {
        soBatDau: string
        soKetThuc: string
        tang: number
        dienTich: string
        sucChua: number
        giaThueMacDinh: string
        loaiPhong: string
      }
      const preview = buildPreviewRooms(buildingId, payload).map((room) => ({
        ...room,
        id: nextRoomId++,
      }))
      const rooms = roomsByBuilding.get(buildingId) ?? []
      roomsByBuilding.set(buildingId, [...rooms, ...preview])
      return new Response(JSON.stringify({ phong: preview }), {
        status: 201,
        headers: { 'Content-Type': 'application/json' },
      })
    }

    if (url === '/api/nguoi-dung' && method === 'POST') {
      const payload = JSON.parse(String(init?.body)) as Omit<ThongTinQuanLyNguoiDung, 'id' | 'tenVaiTro' | 'trangThai' | 'tenTrangThai'>
      const created: ThongTinQuanLyNguoiDung = {
        ...payload,
        id: nextAccountId++,
        tenVaiTro: 'Thợ sửa chữa',
        trangThai: 'HOAT_DONG',
        tenTrangThai: 'Hoạt động',
      }
      accounts.push(created)
      return new Response(JSON.stringify(created), {
        status: 201,
        headers: { 'Content-Type': 'application/json' },
      })
    }

    if (url === '/api/toa-nha/1/ky-thanh-toan/8/hoa-don/10' && method === 'GET' && options?.invoiceResponse) {
      return new Response(JSON.stringify(options.invoiceResponse), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    }

    const accountIdMatch = url.match(/^\/api\/nguoi-dung\/(\d+)(?:\/khoa)?$/)
    if (accountIdMatch && method === 'PUT') {
      const accountId = Number(accountIdMatch[1])
      const current = accounts.find((account) => account.id === accountId)
      if (!current) throw new Error(`Unknown account: ${accountId}`)
      const payload = JSON.parse(String(init?.body)) as Omit<ThongTinQuanLyNguoiDung, 'id' | 'tenVaiTro' | 'trangThai' | 'tenTrangThai'>
      const updated = {
        ...current,
        ...payload,
        id: accountId,
        tenVaiTro: payload.vaiTro === 'THO' ? 'Thợ sửa chữa' : current?.tenVaiTro ?? 'Quản trị hệ thống',
        trangThai: current?.trangThai ?? 'HOAT_DONG',
      }
      const accountIndex = accounts.findIndex((account) => account.id === accountId)
      accounts[accountIndex] = updated
      return new Response(JSON.stringify(updated), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    }

    if (accountIdMatch && method === 'POST') {
      const accountId = Number(accountIdMatch[1])
      const accountIndex = accounts.findIndex((account) => account.id === accountId)
      if (accountIndex < 0) throw new Error(`Unknown account: ${accountId}`)
      const locked = { ...accounts[accountIndex], trangThai: 'BI_KHOA', tenTrangThai: 'Bị khoá' }
      accounts[accountIndex] = locked
      return new Response(JSON.stringify(locked), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    }

    throw new Error(`Unexpected fetch: ${url}`)
  })
}

function maintenanceCostFixture() {
  return {
    toaNhaId: null,
    phongId: null,
    tuNgay: '2026-09-01',
    denNgay: '2026-09-10',
    tinhLuc: '2040-08-15T10:00+07:00',
    tongChiPhiChuNha: '0.00',
    tongChiPhiNguoiThue: '0.00',
    soDong: 0,
    soDongCoChiPhi: 0,
    soDongThieuChiPhi: 0,
    soDongThieuBenChiuChiPhi: 0,
    cacDong: [],
    cacNhom: [],
    bieuDo: [],
  }
}

function maintenanceCostDrillDownFixture() {
  return {
    ...maintenanceCostFixture(),
    cacDong: [{
      id: 41,
      yeuCauId: 41,
      toaNhaId: 1,
      maToa: 'A',
      tenToaNha: 'Toà A',
      phongId: 11,
      soPhong: '101',
      hangMuc: 'Điện',
      thang: '2040-08',
      nhanThang: '08/2040',
      trangThai: 'DANG_XU_LY',
      tenTrangThai: 'Đang xử lý',
      chiPhi: '125.00',
      benChiuChiPhi: 'CHU_NHA',
      coChiPhi: true,
      trangThaiChiPhi: 'DA_GHI_NHAN',
      tenTrangThaiChiPhi: 'Đã ghi nhận',
      taoLuc: '2040-08-01T00:00:00Z',
      lienKet: '/su-co?yeuCauId=41',
    }],
    tongChiPhiChuNha: '125.00',
    bieuDo: [{ thang: '2040-08', nhan: '08/2040', chiPhiChuNha: '125.00', chiPhiNguoiThue: null, soDong: 1, soDongCoChiPhi: 1, soDongThieuChiPhi: 0, soDongThieuBenChiuChiPhi: 0 }],
  }
}

function repairDetailFixture() {
  return {
    id: 41,
    maYeuCau: 'SC-204008-0041',
    phongId: 11,
    toaNha: 'Toà A',
    soPhong: '101',
    tang: 1,
    hangMuc: 'Điện',
    moTa: 'Thay aptomat',
    mucDo: 'KHAN_CAP',
    tenMucDo: 'Khẩn cấp',
    trangThai: 'DANG_XU_LY',
    tenTrangThai: 'Đang xử lý',
    nguoiTiepNhanId: 3,
    tiepNhanLuc: '2040-08-01T01:00:00Z',
    nguoiXuLyId: 4,
    phanCongLuc: '2040-08-01T02:00:00Z',
    choXacNhanLuc: null,
    lyDoHuy: null,
    soDienThoaiLienHe: '0909000000',
    anh: [],
    chiPhi: '125.00',
    benChiuChiPhi: 'CHU_NHA',
    taoLuc: '2040-08-01T00:00:00Z',
  }
}

function buildFloorMapRooms(buildingId: number): ThongTinPhong[] {
  return [
    createRoom(buildingId, 101, 1, 'TRONG', 'Trống', '18.00', 2, '2800000.00', 'Studio'),
    createRoom(buildingId, 102, 1, 'TRONG', 'Trống', '18.50', 2, '2850000.00', 'Studio'),
    createRoom(buildingId, 103, 1, 'DANG_THUE', 'Đang thuê', '19.00', 2, '3000000.00', 'Studio'),
    createRoom(buildingId, 104, 1, 'DANG_THUE', 'Đang thuê', '19.50', 3, '3100000.00', 'Studio'),
    createRoom(buildingId, 105, 1, 'DANG_SUA', 'Đang sửa', '20.00', 3, '3150000.00', 'Studio'),
    createRoom(buildingId, 201, 2, 'TRONG', 'Trống', '21.00', 3, '3200000.00', 'Studio'),
    createRoom(buildingId, 202, 2, 'DA_COC', 'Đã đặt cọc', '21.50', 3, '3300000.00', 'Studio'),
    createRoom(buildingId, 203, 2, 'DANG_THUE', 'Đang thuê', '22.00', 3, '3400000.00', 'Studio'),
    createRoom(buildingId, 204, 2, 'NGUNG', 'Ngừng', '22.50', 3, '3450000.00', 'Studio'),
    createRoom(buildingId, 205, 2, 'DANG_SUA', 'Đang sửa', '23.00', 4, '3500000.00', 'Studio'),
    createRoom(buildingId, 301, 3, 'TRONG', 'Trống', '24.00', 4, '3900000.00', 'Gác xép'),
    createRoom(buildingId, 302, 3, 'DANG_THUE', 'Đang thuê', '24.50', 4, '4000000.00', 'Gác xép'),
    createRoom(buildingId, 303, 3, 'DANG_THUE', 'Đang thuê', '25.00', 4, '4100000.00', 'Gác xép'),
    createRoom(buildingId, 304, 3, 'DA_COC', 'Đã đặt cọc', '25.50', 4, '4200000.00', 'Gác xép'),
    createRoom(buildingId, 305, 3, 'DANG_SUA', 'Đang sửa', '26.00', 4, '4300000.00', 'Gác xép'),
    createRoom(buildingId, 401, 4, 'TRONG', 'Trống', '30.00', 5, '4800000.00', 'Duplex'),
    createRoom(buildingId, 402, 4, 'DANG_THUE', 'Đang thuê', '31.00', 5, '5000000.00', 'Duplex'),
    createRoom(buildingId, 403, 4, 'DA_COC', 'Đã đặt cọc', '31.50', 5, '5100000.00', 'Gác xép'),
    createRoom(buildingId, 404, 4, 'DANG_THUE', 'Đang thuê', '32.00', 5, '5200000.00', 'Duplex'),
    createRoom(buildingId, 405, 4, 'DANG_SUA', 'Đang sửa', '32.50', 5, '5300000.00', 'Duplex'),
  ]
}

function createRoom(
  buildingId: number,
  roomNumber: number,
  floor: number,
  trangThai: ThongTinPhong['trangThai'],
  tenTrangThai: string,
  dienTich: string,
  sucChua: number,
  giaThueMacDinh: string,
  loaiPhong: string,
): ThongTinPhong {
  return {
    id: roomNumber,
    toaNhaId: buildingId,
    soPhong: String(roomNumber),
    tang: floor,
    dienTich,
    sucChua,
    giaThueMacDinh,
    loaiPhong,
    trangThai,
    tenTrangThai,
  }
}

function buildPreviewRooms(
  buildingId: number,
  payload: {
    soBatDau: string
    soKetThuc: string
    tang: number
    dienTich: string
    sucChua: number
    giaThueMacDinh: string
    loaiPhong: string
  },
): ThongTinPhong[] {
  const start = Number(payload.soBatDau)
  const end = Number(payload.soKetThuc)
  const width = Math.max(payload.soBatDau.length, payload.soKetThuc.length)
  const rooms: ThongTinPhong[] = []

  for (let roomNumber = start; roomNumber <= end; roomNumber += 1) {
    rooms.push({
      id: 0,
      toaNhaId: buildingId,
      soPhong: String(roomNumber).padStart(width, '0'),
      tang: payload.tang,
      dienTich: payload.dienTich,
      sucChua: payload.sucChua,
      giaThueMacDinh: payload.giaThueMacDinh,
      loaiPhong: payload.loaiPhong,
      trangThai: 'TRONG',
      tenTrangThai: 'Trống',
    })
  }

  return rooms
}

function readMenuLabels(container: HTMLDivElement) {
  return [...container.querySelectorAll('nav[data-navigation-layout] a')].map((link) => link.textContent?.trim() ?? '')
}

describe('invoice navigation', () => {
  let mountedApp: MountedApp | null = null

  beforeEach(() => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true
    clearStoredToken()
    localStorage.removeItem('ma.toaNhaId')
    window.history.replaceState({}, '', '/')
    document.body.innerHTML = ''
  })

  afterEach(async () => {
    if (mountedApp) {
      await act(async () => mountedApp?.root.unmount())
      mountedApp = null
    }
    clearStoredToken()
    vi.restoreAllMocks()
  })

  it('FR-INV-02 opens the identified invoice from the tenant query route', async () => {
    const nguoiThue = MENU_BY_ROLE[4].nguoiDung
    const fetchMock = buildFetchMock(nguoiThue, {
      invoiceResponse: {
        hoaDonId: 10,
        maHoaDon: 'TN-A-101-202608',
        kyId: 8,
        hopDongId: 11,
        soPhong: '101',
        nguoiThue: 'Người thuê 101',
        ngayPhatHanh: '2026-08-31',
        hanThanhToan: '2026-09-07',
        trangThai: 'DA_PHAT_HANH',
        tongTien: '3889500.00',
        daThu: '0.00',
        conLai: '3889500.00',
        cacDong: [],
      },
    })

    mountedApp = await mountAppAndLogin(nguoiThue, '/hoa-don-cua-toi?toaNhaId=1&kyId=8&hoaDonId=10', fetchMock)

    await vi.waitFor(() => {
      expect(mountedApp!.container.querySelector('[data-testid="invoice-detail"]')).not.toBeNull()
      expect(mountedApp!.container.textContent).toContain('TN-A-101-202608')
    })

    expect(fetchMock).toHaveBeenCalledWith(
      '/api/cong/hoa-don/10',
      expect.objectContaining({ headers: { Authorization: 'Bearer header.payload.signature' } }),
    )
  })

  it('FR-POR-01 shows the tenant latest invoice immediately after login', async () => {
    const nguoiThue = MENU_BY_ROLE[4].nguoiDung
    const fetchMock = buildFetchMock(nguoiThue, {
      latestTenantInvoiceResponse: {
        hoaDonId: 10,
        maHoaDon: 'TN-A-101-202608',
        kyId: 8,
        hopDongId: 11,
        soPhong: '101',
        nguoiThue: 'Người thuê 101',
        ngayPhatHanh: '2026-08-31',
        hanThanhToan: '2026-09-07',
        trangThai: 'DA_PHAT_HANH',
        tongTien: '3889500.00',
        daThu: '0.00',
        conLai: '3889500.00',
        cacDong: [],
      },
    })

    mountedApp = await mountAppAndLogin(nguoiThue, '/', fetchMock)

    await vi.waitFor(() => {
      expect(mountedApp!.container.querySelector('[data-testid="invoice-detail"]')).not.toBeNull()
      expect(mountedApp!.container.textContent).toContain('Phòng 101')
    })

    expect(fetchMock).toHaveBeenCalledWith(
      '/api/cong/hoa-don-moi-nhat',
      expect.objectContaining({ headers: { Authorization: 'Bearer header.payload.signature' } }),
    )
  })

  it('FR-POR-01 renders the tenant portal empty state when no invoice exists', async () => {
    const nguoiThue = MENU_BY_ROLE[4].nguoiDung
    const fetchMock = buildFetchMock(nguoiThue)

    mountedApp = await mountAppAndLogin(nguoiThue, '/', fetchMock)

    await vi.waitFor(() => {
      expect(mountedApp!.container.textContent).toContain('Chưa có hoá đơn nào cho tài khoản này.')
    })
    expect(mountedApp.container.querySelector('[data-testid="invoice-detail"]')).toBeNull()
  })

  it('FR-POR-03 renders the tenant invoice history newest first and opens the selected invoice', async () => {
    const nguoiThue = MENU_BY_ROLE[4].nguoiDung
    const historyResponse = [
      {
        hoaDonId: 12,
        maHoaDon: 'TN-A-101-202608',
        toaNhaId: 1,
        kyId: 8,
        hopDongId: 11,
        nam: 2026,
        thang: 8,
        ngayBatDau: '2026-08-01',
        ngayKetThuc: '2026-08-31',
        soPhong: '101',
        trangThai: 'DA_PHAT_HANH',
        trangThaiThanhToan: 'CHUA_THANH_TOAN',
        tongTien: '3889500.00',
        daThu: '0.00',
        conLai: '3889500.00',
        hopDongTrangThai: 'HIEU_LUC',
      },
      {
        hoaDonId: 11,
        maHoaDon: 'TN-B-202-202607',
        toaNhaId: 2,
        kyId: 7,
        hopDongId: 19,
        nam: 2026,
        thang: 7,
        ngayBatDau: '2026-07-01',
        ngayKetThuc: '2026-07-31',
        soPhong: '202',
        trangThai: 'DA_THANH_TOAN',
        trangThaiThanhToan: 'DA_THANH_TOAN',
        tongTien: '1500000.00',
        daThu: '1500000.00',
        conLai: '0.00',
        hopDongTrangThai: 'DA_THANH_LY',
      },
      {
        hoaDonId: 13,
        maHoaDon: 'QT-A-11',
        toaNhaId: 1,
        kyId: null,
        hopDongId: 20,
        nam: null,
        thang: null,
        ngayBatDau: null,
        ngayKetThuc: null,
        soPhong: '303',
        trangThai: 'DA_PHAT_HANH',
        trangThaiThanhToan: 'CHUA_THANH_TOAN',
        tongTien: '120000.00',
        daThu: '0.00',
        conLai: '120000.00',
        hopDongTrangThai: 'DA_THANH_LY',
      },
    ]
    const detailResponse = {
      hoaDonId: 12,
      maHoaDon: 'TN-A-101-202608',
      kyId: 8,
      hopDongId: 11,
      soPhong: '101',
      nguoiThue: 'Người thuê mẫu',
      ngayPhatHanh: '2026-08-31',
      hanThanhToan: '2026-09-07',
      trangThai: 'DA_PHAT_HANH',
      tongTien: '3889500.00',
      daThu: '0.00',
      conLai: '3889500.00',
      cacDong: [],
    }
    const fetchMock = buildFetchMock(nguoiThue, { historyResponse, invoiceResponse: detailResponse })
    mountedApp = await mountAppAndLogin(nguoiThue, '/lich-su', fetchMock)

    const rows = await vi.waitFor(() => {
      const elements = [...mountedApp!.container.querySelectorAll('[data-history-invoice]')]
      expect(elements).toHaveLength(3)
      return elements
    })
    expect(rows[0].textContent).toContain('Tháng 8/2026')
    expect(rows[0].textContent).toContain('Phòng 101')
    expect(rows[0].textContent).toContain('3.889.500')
    expect(rows[1].textContent).toContain('Đã thanh toán')
    expect(rows[2].textContent).toContain('Quyết toán hợp đồng')
    expect(mountedApp.container.querySelector('[data-history-empty]')).toBeNull()

    const firstRow = rows[0] as HTMLElement
    const openButton = firstRow.matches('button') ? firstRow : firstRow.querySelector('button')
    expect(openButton).not.toBeNull()
    await act(async () => (openButton as HTMLButtonElement).click())

    expect(window.location.pathname).toBe('/hoa-don-cua-toi')
    expect(window.location.search).toBe('?hoaDonId=12')
    await vi.waitFor(() => expect(mountedApp!.container.textContent).toContain('TN-A-101-202608'))
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/cong/hoa-don/12',
      expect.objectContaining({ headers: { Authorization: 'Bearer header.payload.signature' } }),
    )
  })

  it('FR-POR-03 shows a first-use empty state instead of an error when history has no periods', async () => {
    const nguoiThue = MENU_BY_ROLE[4].nguoiDung
    const fetchMock = buildFetchMock(nguoiThue, { historyResponse: [] })
    mountedApp = await mountAppAndLogin(nguoiThue, '/lich-su', fetchMock)

    await vi.waitFor(() => expect(mountedApp!.container.querySelector('[data-history-empty]')).not.toBeNull())
    expect(mountedApp.container.textContent).toContain('Chưa có hoá đơn nào')
    expect(mountedApp.container.querySelector('[role="alert"]')).toBeNull()
  })

  it('FR-POR-03 renders the settlement history card on a narrow screen', async () => {
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: 360 })
    const nguoiThue = MENU_BY_ROLE[4].nguoiDung
    const fetchMock = buildFetchMock(nguoiThue, {
      historyResponse: [{
        hoaDonId: 13,
        maHoaDon: 'QT-A-11',
        toaNhaId: 1,
        kyId: null,
        hopDongId: 20,
        nam: null,
        thang: null,
        ngayBatDau: null,
        ngayKetThuc: null,
        soPhong: '303',
        trangThai: 'DA_PHAT_HANH',
        trangThaiThanhToan: 'CHUA_THANH_TOAN',
        tongTien: '120000.00',
        daThu: '0.00',
        conLai: '120000.00',
        hopDongTrangThai: 'DA_THANH_LY',
      }],
    })
    mountedApp = await mountAppAndLogin(nguoiThue, '/lich-su', fetchMock)

    await vi.waitFor(() => {
      expect(mountedApp!.container.querySelector('[data-history-list="mobile"]')).not.toBeNull()
    })
    expect(mountedApp.container.textContent).toContain('Quyết toán hợp đồng')
  })

  it('FR-POR-05 renders separate electricity and water charts with an accessible table and touch detail', async () => {
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: 360 })
    const nguoiThue = MENU_BY_ROLE[4].nguoiDung
    const fetchMock = buildFetchMock(nguoiThue, {
      consumptionResponse: {
        dien: [{
          kyId: 8,
          hoaDonId: 12,
          nam: 2026,
          thang: 8,
          soPhong: '101',
          dichVuId: 21,
          tenDichVu: 'Điện cổng người thuê',
          donVi: 'kWh',
          chiSoDau: '100.00',
          chiSoCuoi: '125.00',
          mucTieuThu: '25.00',
        }],
        nuoc: [{
          kyId: 8,
          hoaDonId: 12,
          nam: 2026,
          thang: 8,
          soPhong: '101',
          dichVuId: 22,
          tenDichVu: 'Nước cổng người thuê',
          donVi: 'm3',
          chiSoDau: '40.00',
          chiSoCuoi: '46.25',
          mucTieuThu: '6.25',
        }],
      },
    })
    mountedApp = await mountAppAndLogin(nguoiThue, '/tieu-thu', fetchMock)

    await vi.waitFor(() => {
      expect(mountedApp!.container.querySelector('[data-testid="consumption-screen"]')).not.toBeNull()
    })
    expect(mountedApp.container.querySelector('[data-layout-variant="mobile"]')).not.toBeNull()
    expect(mountedApp.container.querySelector('[data-consumption-chart="electricity"]')).not.toBeNull()
    expect(mountedApp.container.querySelector('[data-consumption-chart="water"]')).not.toBeNull()
    expect(mountedApp.container.querySelectorAll('[data-consumption-table]')).toHaveLength(2)
    expect(mountedApp.container.textContent).toContain('25 kWh')
    expect(mountedApp.container.textContent).toContain('6,25 m3')
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/cong/tieu-thu?soKy=12',
      expect.objectContaining({ headers: { Authorization: 'Bearer header.payload.signature' } }),
    )

    const electricityBar = mountedApp.container.querySelector('[data-consumption-bar="electricity-8"]') as HTMLButtonElement
    expect(electricityBar).not.toBeNull()
    await act(async () => electricityBar.click())
    expect(mountedApp.container.textContent).toContain('Tháng 8/2026 · Phòng 101: 25 kWh')
  })

  it('FR-POR-05 shows a clear first-use empty state when no meter history exists', async () => {
    const nguoiThue = MENU_BY_ROLE[4].nguoiDung
    const fetchMock = buildFetchMock(nguoiThue, { consumptionResponse: { dien: [], nuoc: [] } })
    mountedApp = await mountAppAndLogin(nguoiThue, '/tieu-thu', fetchMock)

    await vi.waitFor(() => expect(mountedApp!.container.querySelector('[data-consumption-empty]')).not.toBeNull())
    expect(mountedApp.container.textContent).toContain('Chưa có dữ liệu tiêu thụ')
    expect(mountedApp.container.querySelector('[role="alert"]')).toBeNull()
  })

  it('FR-POR-07 BR-14 opens the tenant contract screen from the role menu', async () => {
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: 360 })
    const nguoiThue = MENU_BY_ROLE[4].nguoiDung
    const fetchMock = buildFetchMock(nguoiThue, {
      contractResponse: [{
        id: 21,
        phongId: 101,
        soPhong: '101',
        nguoiThueId: 10,
        hoTenNguoiThue: 'Người thuê 101',
        ngayBatDau: '2026-01-01',
        ngayKetThuc: '2026-09-10',
        giaThue: '3500000.00',
        tienCoc: '3500000.00',
        soNgayBaoTruoc: 30,
        trangThai: 'HIEU_LUC',
        tenTrangThai: 'Hiệu lực',
        sapHetHan: true,
        soNgayConLai: 12,
        dichVuApDung: [{ dichVuId: 7, tenDichVu: 'Điện', donGiaApDung: '3500.00' }],
        quyetToan: null,
      }],
    })
    mountedApp = await mountAppAndLogin(nguoiThue, '/hop-dong', fetchMock)

    await vi.waitFor(() => {
      expect(mountedApp!.container.querySelector('[data-testid="tenant-contract-screen"]')).not.toBeNull()
    })

    expect(mountedApp.container.textContent).toContain('Hợp đồng còn 12 ngày (hết hạn 10/09/2026).')
    expect(mountedApp.container.textContent).toContain('Tiền cọc thoả thuận')
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/cong/hop-dong',
      expect.objectContaining({ headers: { Authorization: 'Bearer header.payload.signature' } }),
    )
  })

  it('FR-BLD-06 routes CHU/QUAN_LY to the scoped contract list and applies sapHetHan=true locally', async () => {
    const quanLy = MENU_BY_ROLE[2].nguoiDung
    const fetchMock = buildFetchMock(quanLy, {
      contractResponse: [
        {
          id: 21, phongId: 101, soPhong: '101', nguoiThueId: 10, hoTenNguoiThue: 'Người thuê 101',
          ngayBatDau: '2026-01-01', ngayKetThuc: '2026-09-20', giaThue: '3500000.00', tienCoc: '3500000.00',
          soNgayBaoTruoc: 30, trangThai: 'HIEU_LUC', tenTrangThai: 'Hiệu lực', sapHetHan: true, soNgayConLai: 10,
          dichVuApDung: [], quyetToan: null,
        },
        {
          id: 22, phongId: 102, soPhong: '102', nguoiThueId: 11, hoTenNguoiThue: 'Người thuê 102',
          ngayBatDau: '2026-01-01', ngayKetThuc: '2027-01-01', giaThue: '3600000.00', tienCoc: '3600000.00',
          soNgayBaoTruoc: 30, trangThai: 'HIEU_LUC', tenTrangThai: 'Hiệu lực', sapHetHan: false, soNgayConLai: 113,
          dichVuApDung: [], quyetToan: null,
        },
      ],
    })
    mountedApp = await mountAppAndLogin(quanLy, '/hop-dong?toaNhaId=1&sapHetHan=true', fetchMock)

    await vi.waitFor(() => expect(mountedApp!.container.querySelector('[data-testid="manager-contract-screen"]')).not.toBeNull())
    expect(mountedApp.container.querySelector('[data-contract-row="21"]')).not.toBeNull()
    expect(mountedApp.container.querySelector('[data-contract-row="22"]')).toBeNull()
    expect(fetchMock).toHaveBeenCalledWith('/api/hop-dong?toaNhaId=1', expect.objectContaining({ headers: { Authorization: 'Bearer header.payload.signature' } }))
    expect(mountedApp.container.textContent).toContain('Đang lọc hợp đồng sắp hết hạn')
  })

  it('FR-INV-02 routes manager invoice worklists and keeps each row linked to HoaDon detail identifiers', async () => {
    const quanLy = MENU_BY_ROLE[2].nguoiDung
    const fetchMock = buildFetchMock(quanLy, {
      managerInvoiceResponse: [{
        hoaDonId: 10, maHoaDon: 'TN-A-101-202608', kyId: 8, hopDongId: 11, soPhong: '101', nguoiThue: 'Người thuê 101',
        hanThanhToan: '2026-09-07', trangThai: 'DA_PHAT_HANH', tongTien: '3889500.00', daThu: '0.00', conLai: '3889500.00',
      }],
    })
    mountedApp = await mountAppAndLogin(quanLy, '/hoa-don?toaNhaId=1&trangThai=NO_QUA_HAN', fetchMock)

    await vi.waitFor(() => expect(mountedApp!.container.querySelector('[data-testid="manager-invoice-screen"]')).not.toBeNull())
    expect(mountedApp.container.querySelector('[data-invoice-row="10"]')?.textContent).toContain('TN-A-101-202608')
    expect(mountedApp.container.querySelector('[data-invoice-row="10"] a')?.getAttribute('href')).toBe('/hoa-don?toaNhaId=1&kyId=8&hoaDonId=10')
    expect(fetchMock).toHaveBeenCalledWith('/api/hoa-don?toaNhaId=1&trangThai=NO_QUA_HAN', expect.objectContaining({ headers: { Authorization: 'Bearer header.payload.signature' } }))
  })

  it('FR-INV-02 does not create a broken detail link for a settlement invoice without a payment period', async () => {
    const quanLy = MENU_BY_ROLE[2].nguoiDung
    const fetchMock = buildFetchMock(quanLy, {
      managerInvoiceResponse: [{
        hoaDonId: 11, maHoaDon: 'QT-11', kyId: null, hopDongId: 12, soPhong: '102', nguoiThue: 'Người thuê 102',
        ngayPhatHanh: '2026-09-01', hanThanhToan: '2026-09-08', trangThai: 'DA_PHAT_HANH', tongTien: '1000.00', daThu: '0.00', conLai: '1000.00',
      }],
    })
    mountedApp = await mountAppAndLogin(quanLy, '/hoa-don?toaNhaId=1&trangThai=NO_QUA_HAN', fetchMock)

    await vi.waitFor(() => expect(mountedApp!.container.querySelector('[data-invoice-row="11"]')).not.toBeNull())
    expect(mountedApp.container.querySelector('[data-invoice-row="11"] [data-invoice-detail-link]')).toBeNull()
    expect(mountedApp.container.querySelector('[data-invoice-without-period]')?.textContent).toBe('QT-11')
    expect(mountedApp.container.textContent).toContain('không thuộc tháng tính tiền')
  })

  it('FR-INV-02 opens manager HoaDon detail only when all three identifiers are present', async () => {
    const quanLy = MENU_BY_ROLE[2].nguoiDung
    const invoiceResponse = {
      hoaDonId: 10, maHoaDon: 'TN-A-101-202608', kyId: 8, hopDongId: 11, soPhong: '101', nguoiThue: 'Người thuê 101',
      ngayPhatHanh: '2026-08-31', hanThanhToan: '2026-09-07', trangThai: 'DA_PHAT_HANH', tongTien: '1000.00', daThu: '0.00', conLai: '1000.00', cacDong: [],
    }
    const fetchMock = buildFetchMock(quanLy, { invoiceResponse })
    mountedApp = await mountAppAndLogin(quanLy, '/hoa-don?toaNhaId=1&kyId=8&hoaDonId=10', fetchMock)

    await vi.waitFor(() => expect(mountedApp!.container.querySelector('[data-testid="invoice-detail"]')).not.toBeNull())
    expect(fetchMock).toHaveBeenCalledWith('/api/toa-nha/1/ky-thanh-toan/8/hoa-don/10', expect.objectContaining({ headers: { Authorization: 'Bearer header.payload.signature' } }))
  })

  it('FR-INV-02 reads all invoice identifiers from the detail query link', () => {
    expect(layDinhDanhHoaDonTuUrl('https://miniapart.test/hoa-don?toaNhaId=1&kyId=8&hoaDonId=10')).toEqual({
      toaNhaId: 1,
      kyId: 8,
      hoaDonId: 10,
    })
  })

  it('FR-INV-02 ignores an incomplete invoice query instead of opening an ambiguous invoice', () => {
    expect(layDinhDanhHoaDonTuUrl('https://miniapart.test/hoa-don?toaNhaId=1&kyId=8')).toEqual({})
  })
})

// Lưới an toàn cho UX v2 x0: chuỗi hienThi* → bảng định tuyến không được đổi quyền của bất kỳ vai trò nào.
const MENU_CU: Record<string, string[]> = {
  QTHT: ['/nen-tang', '/toa-nha', '/nhat-ky-thao-tac'],
  CHU: ['/tong-quan', '/toa-nha', '/nguoi-thue', '/hop-dong', '/dich-vu', '/ghi-chi-so', '/thu-tien', '/cu-tru', '/lich-hen', '/hoa-don', '/cong-no', '/bao-cao', '/bao-cao/tieu-thu', '/bao-cao/chi-phi-bao-tri', '/su-co', '/an-toan', '/nhat-ky-thao-tac'],
  QUAN_LY: ['/nhac-viec', '/ghi-chi-so', '/hoa-don', '/thu-tien', '/phong', '/hop-dong', '/nguoi-thue', '/dich-vu', '/cu-tru', '/an-toan', '/lich-hen', '/su-co', '/thong-bao'],
  THO: ['/tho/tong-quan', '/viec-cua-toi', '/tho/chi-phi', '/thong-bao'],
  NGUOI_THUE: ['/hoa-don-cua-toi', '/lich-su', '/tieu-thu', '/hop-dong', '/bao-hong'],
}

describe('định tuyến cũ — không đổi quyền', () => {
  let mountedApp: MountedApp | null = null
  const nguoiTheoVaiTro = (vaiTro: string) => MENU_BY_ROLE.find((m) => m.nguoiDung.vaiTro === vaiTro)!.nguoiDung

  // Dùng mock sẵn của file; API nào mock chưa có thì trả lỗi 500 (màn tự hiện trạng thái lỗi; mảng rỗng làm vài màn vỡ vì sai hình dạng): chỉ kiểm khung chọn đúng màn, không kiểm nội dung màn.
  function fetchRong(nguoiDung: ThongTinNguoiDung) {
    const goc = buildFetchMock(nguoiDung)
    return vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      try {
        return await goc(input, init)
      } catch {
        return new Response(JSON.stringify({ thongBao: 'Mock chưa có API này.' }), { status: 500, headers: { 'Content-Type': 'application/json' } })
      }
    })
  }

  async function mo(vaiTro: string, path: string) {
    const nguoiDung = nguoiTheoVaiTro(vaiTro)
    mountedApp = await mountAppAndLogin(nguoiDung, path, fetchRong(nguoiDung))
    await act(async () => { await new Promise((resolve) => setTimeout(resolve, 30)) })
    return mountedApp.container
  }

  beforeEach(() => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true
    vi.restoreAllMocks()
    clearStoredToken()
    localStorage.removeItem('ma.toaNhaId')
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: ORIGINAL_INNER_WIDTH })
    window.history.replaceState({}, '', '/')
    document.body.innerHTML = ''
  })

  afterEach(async () => {
    if (mountedApp) await act(async () => { mountedApp?.root.unmount() })
    mountedApp = null
    clearStoredToken()
    vi.restoreAllMocks()
  })

  for (const [vaiTro, danhSach] of Object.entries(MENU_CU)) {
    for (const duongDan of danhSach) {
      it(`${vaiTro} mở được ${duongDan} (không "Không có quyền")`, async () => {
        const container = await mo(vaiTro, duongDan)
        expect(container.querySelector('nav')).not.toBeNull()
        expect(container.textContent).not.toContain('Trang này dành cho')
      })
    }
  }

  for (const [vaiTro, duongDan] of [['QUAN_LY', '/bao-cao'], ['QUAN_LY', '/cong-no'], ['QUAN_LY', '/nen-tang'], ['NGUOI_THUE', '/thu-tien']] as const) {
    it(`${vaiTro} ở ${duongDan} → "Không có quyền"`, async () => {
      const container = await mo(vaiTro, duongDan)
      expect(container.textContent).toContain('Trang này dành cho')
    })
  }

  it('QTHT vẫn mở được /hoa-don như app cũ', async () => {
    const container = await mo('QTHT', '/hoa-don')
    expect(container.textContent).not.toContain('Trang này dành cho')
  })

  it('Thợ ở /thu-tien bị đưa về màn việc của thợ', async () => {
    const container = await mo('THO', '/thu-tien')
    expect(container.textContent).not.toContain('Trang này dành cho')
    expect(['/tho/tong-quan', '/viec-cua-toi']).toContain(window.location.pathname)
  })
})
