// @vitest-environment jsdom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import BaoHongKhach from './BaoHongKhach'

let container: HTMLDivElement
let root: Root | undefined
beforeEach(() => { globalThis.IS_REACT_ACT_ENVIRONMENT = true; container = document.createElement('div'); document.body.append(container) })
afterEach(async () => { await act(async () => root?.unmount()); root = undefined; container.remove(); vi.unstubAllGlobals() })
const json = (body: unknown) => new Response(JSON.stringify(body), { headers: { 'Content-Type': 'application/json' } })
const set = (el: HTMLInputElement | HTMLTextAreaElement, v: string) => {
  const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype
  Object.getOwnPropertyDescriptor(proto, 'value')?.set?.call(el, v)
  el.dispatchEvent(new Event('input', { bubbles: true }))
}

describe('Báo hỏng (khách thuê)', () => {
  it.each(['DA_DONG', 'DA_HUY'])('yêu cầu %s không còn dòng điều phối thợ hoặc mức khẩn', async (trangThai) => {
    vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input)
      if (url === '/api/cong/hop-dong') return json([])
      if (url.startsWith('/api/cong/yeu-cau-sua-chua')) return json([{ id: 332, maYeuCau: 'SC-202612-0332', soPhong: '101', hangMuc: 'Điều hoà', moTa: 'Điều hoà không mát', mucDo: 'KHAN_CAP', trangThai, tenTrangThai: trangThai === 'DA_DONG' ? 'Đã đóng' : 'Đã huỷ', nguoiXuLyId: 520, taoLuc: '2026-12-13T08:00:00Z', anh: [] }])
      throw new Error(`Unexpected request ${url}`)
    }))
    root = createRoot(container)
    await act(async () => root!.render(<BaoHongKhach token="tenant-token" />))
    expect(container.textContent).toContain('SC-202612-0332')
    expect(container.textContent).toContain('Phòng 101')
    expect(container.querySelector('.nt-su-co')?.textContent).not.toMatch(/đã có thợ nhận|chưa giao thợ|khẩn cấp/i)
  })

  it('liệt kê yêu cầu của mình, chọn sẵn phòng duy nhất, gửi form bằng POST /api/yeu-cau-sua-chua', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input)
      if (url === '/api/cong/hop-dong') return json([{ id: 4, phongId: 11, soPhong: '101', trangThai: 'HIEU_LUC' }])
      if (url.startsWith('/api/cong/yeu-cau-sua-chua')) return json([{ id: 7, maYeuCau: 'SC-7', soPhong: '101', hangMuc: 'Điện', moTa: 'Đèn hành lang hỏng', tenMucDo: 'Bình thường', trangThai: 'MOI_TIEP_NHAN', tenTrangThai: 'Mới', taoLuc: '2026-11-20T08:00:00', anh: [] }])
      if (url === '/api/yeu-cau-sua-chua' && init?.method === 'POST') return json({ id: 8 })
      throw new Error(`Unexpected request ${url}`)
    })
    vi.stubGlobal('fetch', fetchMock)
    root = createRoot(container)
    await act(async () => root!.render(<BaoHongKhach token="tenant-token" />))
    await vi.waitFor(() => expect(container.textContent).toContain('SC-7'))
    expect(container.textContent).toContain('Mới')
    expect(container.textContent).not.toContain('Phân công thợ')
    expect(fetchMock.mock.calls.some(([u]) => String(u) === '/api/toa-nha')).toBe(false)
    await vi.waitFor(() => expect(container.textContent).toContain('Phòng 101'))
    // Nút chính duy nhất nằm trong ChanDinh và gắn với form báo hỏng.
    const nutChinh = container.querySelector('.ma-chandinh button.btn-primary') as HTMLButtonElement
    expect(nutChinh.textContent).toBe('Gửi báo hỏng')
    expect(container.querySelectorAll('.btn-primary')).toHaveLength(1)
    expect(nutChinh.getAttribute('form')).toBe('bao-hong-form')

    const form = container.querySelector('form') as HTMLFormElement
    await act(async () => {
      ;(Array.from(form.querySelectorAll('.nt-o')).find((b) => b.textContent === 'Nước') as HTMLButtonElement).click()
      set(form.querySelector('textarea') as HTMLTextAreaElement, 'Vòi bếp rỉ nước liên tục')
    })
    await act(async () => {
      form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
    })
    const post = fetchMock.mock.calls.find(([u, i]) => String(u) === '/api/yeu-cau-sua-chua' && i?.method === 'POST')
    expect(post).toBeTruthy()
    const body = (post![1] as RequestInit).body as FormData
    expect(body.get('phongId')).toBe('11')
    expect(body.get('hangMuc')).toBe('Nước')
    expect(body.get('moTa')).toBe('Vòi bếp rỉ nước liên tục')
    expect(body.get('mucDo')).toBe('THUONG')
  })
})
