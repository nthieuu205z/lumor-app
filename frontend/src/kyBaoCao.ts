import { dauThangLui, khoangCuaThang, ngayKinhDoanhHienTai } from './khoangThoiGianBaoCao'

export type Ky = { tuNgay: string; denNgay: string; tatCa?: boolean; dauNam?: boolean }

export function kyNhanh(homNay: string): [string, Ky][] {
  const lui = (n: number) => ({ tuNgay: dauThangLui(homNay, n - 1), denNgay: homNay })
  const truoc = dauThangLui(homNay, 1)
  const nam = Number(homNay.slice(0, 4))
  return [
    ['Tháng này', lui(1)], ['Tháng trước', khoangCuaThang(Number(truoc.slice(0, 4)), Number(truoc.slice(5, 7)))],
    ['3 tháng', lui(3)], ['5 tháng', lui(5)], ['6 tháng gần nhất', lui(6)], ['12 tháng', lui(12)],
    ['Từ đầu năm', { tuNgay: `${nam}-01-01`, denNgay: homNay, dauNam: true }],
    // Bảo trì không nhận tatCa; dùng cùng giới hạn lịch sử 10 năm của API báo cáo.
    ['Tất cả', { tuNgay: dauThangLui(homNay, 120), denNgay: homNay, tatCa: true }],
  ]
}

export function hopLe(tu: string, den: string) {
  const ngay = (s: string) => /^[1-9]\d{3}-\d{2}-\d{2}$/.test(s) && Number.isFinite(Date.parse(s)) && new Date(s).toISOString().slice(0, 10) === s
  if (!ngay(tu) || !ngay(den) || tu > den) return false
  const moc = new Date(den)
  moc.setUTCFullYear(moc.getUTCFullYear() - 10)
  if (moc.getUTCMonth() !== Number(den.slice(5,7))-1) moc.setUTCDate(0)
  return new Date(tu) >= moc
}

export function docKy(search = window.location.search): Ky {
  const q = new URLSearchParams(search)
  const homNay = ngayKinhDoanhHienTai()
  if (q.get('tatCa') === 'true') return kyNhanh(homNay).at(-1)![1]
  const tuNgay = q.get('tuNgay') ?? '', denNgay = q.get('denNgay') ?? ''
  const dauNam = q.get('dauNam') === '1' && tuNgay === `${homNay.slice(0,4)}-01-01` && denNgay === homNay
  return hopLe(tuNgay, denNgay) ? { tuNgay, denNgay, ...(dauNam && { dauNam }) } : { tuNgay: dauThangLui(homNay, 5), denNgay: homNay }
}

export function thamSoKy(ky: Ky) {
  return ky.tatCa ? 'tatCa=true' : `tuNgay=${ky.tuNgay}&denNgay=${ky.denNgay}${ky.dauNam ? '&dauNam=1' : ''}`
}

export function doiKy(ky: Ky, thayThe = false) {
  const q = new URLSearchParams(window.location.search)
  for (const key of ['kyId','tuNgay','denNgay','tatCa','dauNam']) q.delete(key)
  new URLSearchParams(thamSoKy(ky)).forEach((value, key) => q.set(key, value))
  const href = `${window.location.pathname}?${q}`
  if (thayThe) window.history.replaceState({}, '', href)
  else window.history.pushState({}, '', href)
  window.dispatchEvent(new PopStateEvent('popstate'))
}

// Điện nước chỉ có số theo tháng ghi chỉ số, không nội suy theo ngày.
export function trongKy(ky: Ky, item: { nam: number; thang: number }) {
  const ym = `${item.nam}-${String(item.thang).padStart(2, '0')}`
  return ym >= ky.tuNgay.slice(0, 7) && ym <= ky.denNgay.slice(0, 7)
}

export function doiSoatTrongKy(ky: Ky, ten?: string | null) {
  const m = ten?.match(/(\d{1,2})\/(\d{4})/)
  return !m || trongKy(ky, { nam: Number(m[2]), thang: Number(m[1]) })
}
