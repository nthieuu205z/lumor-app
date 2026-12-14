import { useEffect, useMemo, useRef, useState, type FormEvent, type MouseEvent } from 'react'
import { managementRequest, type Tenant } from './managementApi'
import { Feedback, useAction } from './ManagementShared'
import { CSS_BANG_QUAN_TRI, chuCaiDau } from './bangQuanTriChung'
import { Button } from './design/core/Button'
import { fetchCongNoBaoCao, fetchHoaDonQuanLy, fetchHopDongQuanLy, fetchLienKetAnh, type ThongTinHopDong } from './api'
import { Icon } from './design/core/Icon'
import { StatusTag } from './design/core/StatusTag'
import { EmptyState } from './design/feedback/EmptyState'
import { Field } from './design/forms/Field'
import { Card } from './design/layout/Card'
import { useDialogTrap } from './design/feedback/useDialogTrap'
import './HoSoNguoiPhong.css'
import { DataTable, type DataTableColumn } from './design/table/DataTable'
import { chuanHoaTimKiem } from './design/table/bangDuLieu'
import { DauTrang } from './design/layout/DauTrang'
import { dinhDangNgayIso, dinhDangTien } from './design/core/format'
import { chuanSdt, dinhDangSdt } from './tienTheoNguoi'
import { nhomNo, tuCongNo, tuHoaDonQuanLy, type DongNo } from './nhomNoTheoNguoi'
import { today, useBuildings } from './ManagementShared'

const empty = { hoTen: '', ngaySinh: '', soDienThoai: '', soGiayTo: '', queQuan: '' }
const CSS_NGUOI_THUE = `${CSS_BANG_QUAN_TRI}
.nt-luoi { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 220px), 1fr)); gap: 12px; }
.nt-canh-bao { display: flex; flex-wrap: wrap; gap: 6px; }
.nt-lien-ket { color: inherit; display: block; }
.nt-lien-ket:hover { text-decoration: none; }`

/** Cùng hai dòng với `dieuHuongToi` của App: màn chưa được App truyền `dieuHuong` thì tự đẩy lịch sử rồi báo popstate. */
export function dieuHuongMacDinh(href: string) {
  window.history.pushState({}, '', href)
  window.dispatchEvent(new PopStateEvent('popstate'))
}

/** Ngăn bên phải chứa form hồ sơ + ảnh giấy tờ (form cũ giữ nguyên trường, kiểm tra, payload, tải ảnh). `id` null = tạo mới. */
export function NganFormNguoiThue({ token, id: idVao, onSaved, onClose }: { token: string; id: number | null; onSaved: () => void; onClose: () => void }) {
  const [id, setId] = useState<number | null>(idVao)
  const [ten, setTen] = useState('')
  const [form, setForm] = useState(empty)
  const [dangTai, setDangTai] = useState(idVao !== null)
  const [photo, setPhoto] = useState<File | null>(null)
  const [anh, setAnh] = useState<{ soAnh: number; ids: number[] } | null>(null)
  const [loiTaiAnh, setLoiTaiAnh] = useState(false)
  const [lanTaiAnh, setLanTaiAnh] = useState(0)
  const [photoUrls, setPhotoUrls] = useState<Record<number, string>>({})
  const inputAnh = useRef<HTMLInputElement>(null)
  const initialFormRef = useRef(empty)
  const hopRef = useRef<HTMLDivElement>(null)
  const action = useAction()

  useEffect(() => {
    if (idVao === null) return undefined
    let active = true
    managementRequest<Tenant>(token, `/api/nguoi-thue/${idVao}`)
      .then((row) => {
        if (!active) return
        const loadedForm = { hoTen: row.hoTen, ngaySinh: row.ngaySinh, soDienThoai: row.soDienThoai, soGiayTo: row.soGiayTo ?? '', queQuan: row.queQuan }
        setTen(row.hoTen); setForm(loadedForm); initialFormRef.current = loadedForm
      })
      .catch((e: unknown) => { if (active) action.setError(e instanceof Error ? e.message : 'Không thể mở hồ sơ người thuê.') })
      .finally(() => { if (active) setDangTai(false) })
    return () => { active = false }
  }, [token, idVao])

  useEffect(() => {
    if (id === null) return undefined
    let active = true
    setLoiTaiAnh(false)
    managementRequest<{ soAnh: number; ids: number[] }>(token, `/api/nguoi-thue/${id}/anh`)
      .then((data) => {
        if (!Number.isInteger(data?.soAnh) || !Array.isArray(data?.ids)) throw new Error('Danh sách ảnh không hợp lệ')
        if (active) setAnh(data)
      })
      .catch(() => { if (active) setLoiTaiAnh(true) })
    return () => { active = false }
  }, [token, id, lanTaiAnh])

  const isDirty = () => Boolean(photo) || (id ? JSON.stringify(form) !== JSON.stringify(initialFormRef.current) : Object.values(form).some((v) => v !== ''))
  function dong() {
    if (action.busy) return
    if (isDirty() && !window.confirm('Bạn có thay đổi chưa lưu. Bạn có chắc muốn đóng form?')) return
    onClose()
  }
  useDialogTrap({ dialogRef: hopRef, onClose: dong })

  async function save(event: FormEvent) {
    event.preventDefault()
    await action.run(async () => {
      const row = await managementRequest<Tenant>(token, `/api/nguoi-thue${id ? `/${id}` : ''}`, id ? 'PUT' : 'POST', form)
      setId(row.id); setTen(form.hoTen)
      initialFormRef.current = form
      onSaved()
    }, id ? 'Đã cập nhật thông tin hồ sơ người thuê.' : 'Đã tạo hồ sơ người thuê mới thành công.')
  }

  async function upload() {
    if (!id || !photo) return
    await action.run(async () => {
      const data = new FormData()
      data.set('tep', photo)
      await managementRequest(token, `/api/nguoi-thue/${id}/anh`, 'POST', data)
      if (inputAnh.current) inputAnh.current.value = ''
      setPhoto(null)
      setLanTaiAnh((n) => n + 1)
      onSaved()
    }, 'Đã lưu ảnh giấy tờ tùy thân.')
  }

  return (
    <div className="ngan-ben-nen" onMouseDown={(e) => { if (e.target === e.currentTarget) dong() }}>
      <div ref={hopRef} className="ngan-ben" role="dialog" aria-modal="true" aria-label={id ? 'Sửa hồ sơ người thuê' : 'Thêm người thuê'}>
        <div className="ngan-ben-h">
          <h2 className="h2">{id ? `Chỉnh sửa hồ sơ: ${ten || `#${id}`}` : 'Thêm hồ sơ người thuê mới'}</h2>
          <button type="button" className="icon-btn" aria-label="Đóng ngăn" onClick={dong}><Icon name="x" /></button>
        </div>
        <div className="ngan-ben-b">
          <Feedback error={action.error} success={action.success} />
          {dangTai ? <EmptyState kind="loading" title="Đang mở hồ sơ…" /> : (
            <form onSubmit={save} style={{ display: 'grid', gap: 16 }}>
              <p className="t-sm">Thông tin phải khớp với CCCD/Hộ chiếu để phục vụ ký hợp đồng và đăng ký tạm trú.</p>
              <div className="nt-luoi">
                {Object.entries({ hoTen: 'Họ và tên', ngaySinh: 'Ngày sinh', soDienThoai: 'Số điện thoại', soGiayTo: 'Số CCCD / Hộ chiếu', queQuan: 'Quê quán' }).map(([key, label]) => (
                  <Field key={key} label={label}>
                    <input className="input" required type={key === 'ngaySinh' ? 'date' : key === 'soDienThoai' ? 'tel' : 'text'} value={form[key as keyof typeof form]} onChange={(e) => setForm({ ...form, [key]: e.target.value })} />
                  </Field>
                ))}
              </div>
              <div className="row-wrap">
                <Button type="submit" blocked={action.busy} blockedReason={action.busy ? 'Đang lưu, vui lòng chờ.' : undefined}>Lưu hồ sơ</Button>
                <Button variant="secondary" onClick={dong}>Đóng form</Button>
              </div>
            </form>
          )}
          {id && !dangTai ? (
            <section className="v-docs" style={{ display: 'grid', gap: 14 }}>
              <div>
                <h3 className="h3">Ảnh giấy tờ của hồ sơ #{id}</h3>
                <p className="t-sm">Chọn từng mặt CCCD hoặc trang thông tin hộ chiếu, rồi bấm Lưu ảnh giấy tờ. Hỗ trợ JPG, PNG tối đa 5 MB.</p>
              </div>
              <Field label="Chọn ảnh giấy tờ tùy thân">
                <input ref={inputAnh} className="input" style={{ padding: 8, height: 'auto' }} type="file" accept="image/jpeg,image/png" disabled={action.busy} onChange={(e) => setPhoto(e.target.files?.[0] ?? null)} />
              </Field>
              <div className="row-wrap">
                <Button variant="secondary" blocked={action.busy || !photo} blockedReason={!photo ? 'Chọn ảnh để tải lên.' : undefined} onClick={() => void upload()}>
                  <Icon name="image" />Lưu ảnh giấy tờ
                </Button>
              </div>
              {loiTaiAnh ? <div role="alert">Không tải được danh sách ảnh giấy tờ. <Button variant="secondary" onClick={() => setLanTaiAnh((n) => n + 1)}>Thử tải lại</Button></div>
                : !anh ? <p role="status">Đang kiểm tra ảnh đã lưu…</p>
                  : <p role="status">{anh.soAnh ? `Đã lưu ${anh.soAnh} ảnh${anh.ids.length ? '' : ' · Chỉ được xem khi hồ sơ có hợp đồng thuộc tòa được phân quyền.'}` : 'Chưa có ảnh giấy tờ.'}</p>}
              {anh?.ids.map((anhId, i) => (
                <div key={anhId} className="card-sunken" style={{ display: 'grid', gap: 8, justifyItems: 'start' }}>
                  <Button variant="secondary" blocked={action.busy} onClick={() => void action.run(async () => {
                    const url = await fetchLienKetAnh(token, anhId)
                    setPhotoUrls((urls) => ({ ...urls, [anhId]: url }))
                  }, 'Đã mở ảnh giấy tờ.')}>Xem ảnh giấy tờ {i + 1}</Button>
                  {photoUrls[anhId] && <img src={photoUrls[anhId]} alt={`Ảnh giấy tờ ${i + 1}`} style={{ maxWidth: '100%', maxHeight: 320, objectFit: 'contain' }} />}
                </div>
              ))}
            </section>
          ) : null}
        </div>
      </div>
    </div>
  )
}

type HopDongTheoToa = ThongTinHopDong & { toa: string }
type Dong = Tenant & { hopDong?: HopDongTheoToa; no: number | null }
type Nguon<T> = { khoa: string; du: T | null; loi: boolean }
type Nhom = 'dang-thue' | 'ho-so-khac'
type Loc = 'tat-ca' | 'con-no' | 'sap-het'
const HAN_SAP = 30
const NHAN_NHOM = { 'dang-thue': 'Đang thuê', 'ho-so-khac': 'Hồ sơ khác' }
const TIM_CHIP = { 'tat-ca': () => true, 'con-no': (r: Dong) => (r.no ?? 0) > 0, 'sap-het': (r: Dong) => r.hopDong?.trangThai === 'HIEU_LUC' && r.hopDong.soNgayConLai >= 0 && r.hopDong.soNgayConLai <= HAN_SAP }
const nhomThuTu = (r: Dong) => ((r.no ?? 0) > 0 ? 0 : TIM_CHIP['sap-het'](r) ? 1 : 2)
const tongTien = (n: number) => `${dinhDangTien(n)} ₫`
const uuTienHopDong: Record<string, number> = { HIEU_LUC: 0, DA_COC: 1, CHO_KY: 1, DA_THANH_LY: 3 }
const nhanHopDong: Record<string, string> = { CHO_KY: 'Chờ ký', DA_COC: 'Đã cọc', DA_THANH_LY: 'Đã trả phòng' }
const docNhom = (): Nhom => new URLSearchParams(window.location.search).get('nhom') === 'ho-so-khac' ? 'ho-so-khac' : 'dang-thue'

/** Phân loại theo hợp đồng thuộc phạm vi đang xem; nguồn nợ lỗi không làm mất hồ sơ. */
export default function HoSoNguoiThue({ token, vaiTro = 'CHU', dieuHuong = dieuHuongMacDinh }: { token: string; vaiTro?: string; mobile?: boolean; dieuHuong?: (href: string) => void }) {
  const [rows, setRows] = useState<Tenant[]>([])
  const [query, setQuery] = useState('')
  const [nhom, setNhom] = useState<Nhom>(docNhom)
  const [loc, setLoc] = useState<Loc>('tat-ca')
  const [dangTai, setDangTai] = useState(true)
  const [dangThem, setDangThem] = useState(false)
  const [lanTai, setLanTai] = useState(0)
  const [hopDong, setHopDong] = useState<Nguon<HopDongTheoToa[]>>({ khoa: '', du: null, loi: false })
  const [no, setNo] = useState<Nguon<DongNo[]>>({ khoa: '', du: null, loi: false })
  const action = useAction()
  const { buildings, buildingId, dangTai: taiToa, error: loiToa } = useBuildings(token)
  const toaDung = useMemo(() => (buildingId ? buildings.filter((b) => b.id === buildingId) : buildings), [buildings, buildingId])
  const khoaToa = JSON.stringify([token, vaiTro, buildingId, toaDung.map((b) => b.id), lanTai])
  const hdDung = hopDong.khoa === khoaToa ? hopDong.du : null
  const noDung = no.khoa === khoaToa ? no.du : null
  const loiHD = hopDong.khoa === khoaToa && hopDong.loi
  const loiNo = no.khoa === khoaToa && no.loi

  useEffect(() => {
    const quayLai = () => { setNhom(docNhom()); setLoc('tat-ca') }
    window.addEventListener('popstate', quayLai)
    return () => window.removeEventListener('popstate', quayLai)
  }, [])
  const chonNhom = (moi: Nhom) => {
    if (moi === nhom) return
    const url = new URL(window.location.href)
    if (moi === 'ho-so-khac') url.searchParams.set('nhom', moi)
    else url.searchParams.delete('nhom')
    window.history.pushState(window.history.state, '', url)
    setNhom(moi)
    setLoc('tat-ca')
  }

  useEffect(() => {
    let active = true
    setDangTai(true)
    managementRequest<Tenant[]>(token, '/api/nguoi-thue?q=')
      .then((data) => { if (active) { setRows(data); action.setError(null) } })
      .catch((e: Error) => { if (active) action.setError(e.message) })
      .finally(() => { if (active) setDangTai(false) })
    return () => { active = false }
  }, [token, lanTai])

  useEffect(() => {
    if (taiToa || loiToa) return undefined
    let active = true
    const homNay = today()
    const hd = Promise.all(toaDung.map(async (t) => (await fetchHopDongQuanLy(token, t.id)).map((h) => ({ ...h, toa: t.ten }))))
    hd.then((l) => { if (active) setHopDong({ khoa: khoaToa, du: l.flat(), loi: false }) }).catch(() => { if (active) setHopDong({ khoa: khoaToa, du: null, loi: true }) })
    // Quản lý bị 403 ở /api/bao-cao/cong-no: dựng nợ từ hoá đơn của toà (cần hợp đồng để biết người thuê).
    const congNo = vaiTro === 'CHU'
      ? fetchCongNoBaoCao(token, buildingId).then((r) => tuCongNo(r.congNo))
      : Promise.all(toaDung.map(async (t) => tuHoaDonQuanLy(await fetchHoaDonQuanLy(token, t.id), t, homNay, (await hd).flat()))).then((l) => l.flat())
    congNo.then((l) => { if (active) setNo({ khoa: khoaToa, du: l, loi: false }) }).catch(() => { if (active) setNo({ khoa: khoaToa, du: null, loi: true }) })
    return () => { active = false }
  }, [token, vaiTro, buildingId, khoaToa, taiToa, loiToa, toaDung])

  const dong = useMemo<Dong[]>(() => {
    const noTheoNguoi = new Map(nhomNo(noDung ?? []).map((g) => [g.nguoiThueId, g.conLai]))
    const theoNguoi = new Map<number, HopDongTheoToa>()
    const bac = (h: HopDongTheoToa) => uuTienHopDong[h.trangThai] ?? 3
    for (const h of hdDung ?? []) {
      const cu = theoNguoi.get(h.nguoiThueId)
      if (!cu || bac(h) < bac(cu) || (bac(h) === bac(cu) && (h.ngayBatDau > cu.ngayBatDau || (h.ngayBatDau === cu.ngayBatDau && h.id > cu.id)))) theoNguoi.set(h.nguoiThueId, h)
    }
    return rows.map((r) => ({ ...r, hopDong: theoNguoi.get(r.id), no: noDung ? noTheoNguoi.get(r.id) ?? 0 : null }))
      .sort((a, b) => nhomThuTu(a) - nhomThuTu(b) || (nhomThuTu(a) === 0 ? (b.no ?? 0) - (a.no ?? 0) : nhomThuTu(a) === 1 ? (a.hopDong?.soNgayConLai ?? 0) - (b.hopDong?.soNgayConLai ?? 0) : 0)
        || (a.hopDong ? bac(a.hopDong) : 2) - (b.hopDong ? bac(b.hopDong) : 2) || (a.hopDong?.soPhong ?? '').localeCompare(b.hopDong?.soPhong ?? '', 'vi', { numeric: true }) || a.hoTen.localeCompare(b.hoTen, 'vi'))
  }, [rows, hdDung, noDung])

  const dangThue = nhom === 'dang-thue'
  const nhomKia = dangThue ? 'ho-so-khac' : 'dang-thue'
  const dsNhom = { 'dang-thue': dong.filter((r) => r.hopDong?.trangThai === 'HIEU_LUC'), 'ho-so-khac': dong.filter((r) => r.hopDong?.trangThai !== 'HIEU_LUC') }
  const tuKhoa = chuanHoaTimKiem(query)
  const q = query.trim()
  const soTim = /^\+?[\d\s.-]+$/.test(q) ? q.replace(/\D/g, '') : ''
  const soNoiDia = q.startsWith('+') ? soTim.replace(/^84/, '0') : chuanSdt(soTim) ?? soTim
  const khop = (r: Dong) => !tuKhoa || chuanHoaTimKiem(r.hoTen).includes(tuKhoa)
    || (!!soTim && (r.soDienThoai.replace(/\D/g, '').includes(soTim) || chuanSdt(r.soDienThoai)?.includes(soNoiDia)))
  const timDuoc = dsNhom[nhom].filter(khop)
  const nguoiNo = timDuoc.filter(TIM_CHIP['con-no'])
  const tongNo = nguoiNo.reduce((t, r) => t + (r.no ?? 0), 0)
  const sapHet = timDuoc.filter(TIM_CHIP['sap-het']).length
  const locDung = loc === 'con-no' && noDung === null ? 'tat-ca' : loc
  const hienThi = timDuoc.filter(TIM_CHIP[locDung])
  const khopNhomKia = tuKhoa ? dsNhom[nhomKia].filter(khop).length : 0
  const sanSang = !dangTai && !action.error && !loiToa && hdDung !== null
  const nhanTrangThai = (r: Dong) => r.hopDong ? nhanHopDong[r.hopDong.trangThai] ?? r.hopDong.tenTrangThai
    : buildings.length > 1 && buildingId !== null ? 'Chưa có hợp đồng tại tòa này' : 'Chưa có hợp đồng'
  const locNhan = (k: Loc, nhan: string, dem?: number) => <button type="button" className="chip" aria-pressed={locDung === k} disabled={k === 'con-no' && noDung === null} onClick={() => setLoc(k)}>{nhan}{dem !== undefined && <span className="n">{dem}</span>}{k === 'con-no' && tongNo > 0 && <span className="nt-tong-no">· {tongTien(tongNo)}</span>}</button>

  const moHoSo = (id: number) => dieuHuong(`/nguoi-thue/${id}`)
  // Bấm vào chỗ trống của hàng cũng mở hồ sơ; bấm vào liên kết/nút thì để chính nó xử lý, khỏi điều hướng hai lần.
  const bamHang = (e: MouseEvent<HTMLElement>) => {
    const target = e.target as Element
    const hang = target.closest('tr[data-tenant-row]')
    if (hang && !target.closest('a,button,input')) moHoSo(Number(hang.getAttribute('data-tenant-row')))
  }
  const muted = (t: string) => <span style={{ color: 'var(--ma-text-secondary)' }}>{t}</span>
  const phong = (r: Dong) => r.hopDong?.soPhong
  const han = (r: Dong) => r.hopDong ? dinhDangNgayIso(r.hopDong.ngayKetThuc) : '—'
  const phongToa = (r: Dong) => <>{phong(r)}{buildingId === null && buildings.length > 1 && r.hopDong?.toa ? <span className="nt-phu">{r.hopDong.toa}</span> : null}</>

  const cot: DataTableColumn<Dong>[] = [
    { key: 'nguoi', label: dangThue ? 'Người thuê' : 'Hồ sơ', sortable: true, sortValue: (r) => r.hoTen, render: (r) => <a className="nt-ten" href={`/nguoi-thue/${r.id}`}><span className="avatar sm" aria-hidden="true">{chuCaiDau(r.hoTen)}</span><span><strong>{r.hoTen}</strong><span className="nt-phu">{dinhDangSdt(r.soDienThoai)}</span><span className="nt-mobile nt-phu">{dangThue ? <>Phòng {phongToa(r)} · Đến {han(r)}{TIM_CHIP['sap-het'](r) && <span className="nt-cho"> · Còn {r.hopDong?.soNgayConLai} ngày</span>}</> : <>{nhanTrangThai(r)}{phong(r) && <> · {r.hopDong?.trangThai === 'DA_THANH_LY' ? 'Phòng cũ' : 'Dự kiến phòng'} {phongToa(r)}</>}</>}</span></span></a> },
    ...(dangThue ? [
      { key: 'phong', label: 'Phòng', sortable: true, sortValue: phong, render: phongToa },
      { key: 'den', label: 'Thuê đến', sortable: true, sortValue: (r: Dong) => r.hopDong?.ngayKetThuc, render: (r: Dong) => <>{han(r)}{TIM_CHIP['sap-het'](r) && <span className="nt-phu nt-cho">Còn {r.hopDong?.soNgayConLai} ngày</span>}</> },
    ] : [{ key: 'tinh-trang', label: 'Tình trạng', render: (r: Dong) => <><span className={`nt-trang-thai ${r.hopDong && r.hopDong.trangThai !== 'DA_THANH_LY' ? 'nt-cho' : ''}`}>{nhanTrangThai(r)}</span>{phong(r) && <span className="nt-phu">{r.hopDong?.trangThai === 'DA_THANH_LY' ? 'Phòng cũ' : 'Dự kiến phòng'} {phongToa(r)}</span>}</> }]),
    { key: 'no', label: 'Còn nợ', align: 'num', sortable: true, sortValue: (r) => r.no, render: (r) => (r.no === null ? '—' : r.no > 0 ? <b className="nt-no">{tongTien(r.no)}</b> : <span className="nt-khong">0 ₫</span>) },
    { key: 'act', label: 'Thao tác', the: 'hanh-dong', render: (r) => <>
      {(r.no ?? 0) > 0 && <a className="btn btn-secondary btn-sm" href={`/thu-tien?nguoiThueId=${r.id}`}>Ghi thu</a>}
      {TIM_CHIP['sap-het'](r) && <a className="btn btn-secondary btn-sm" href={`/hop-dong/${r.hopDong?.id}`}>Gia hạn</a>}
      {!dangThue && !(r.no && r.no > 0) && (r.hopDong?.trangThai === 'CHO_KY' || r.hopDong?.trangThai === 'DA_COC') && <a className="btn btn-secondary btn-sm" href={`/hop-dong/${r.hopDong.id}`}>Xem hợp đồng</a>}
      {!dangThue && !r.hopDong && !(r.no && r.no > 0) && <a className="btn btn-secondary btn-sm" href={`/hop-dong/moi?nguoiThueId=${r.id}`}>Tạo hợp đồng</a>}
    </> },
  ]

  return (
    <section className="nt-danh-sach">
      <style>{CSS_NGUOI_THUE}</style>
      <DauTrang tieuDe="Người thuê" phu={buildingId ? 'Hồ sơ và hợp đồng tại tòa đang xem.' : 'Hồ sơ và hợp đồng trong phạm vi quản lý.'} hanhDong={<a className="btn btn-primary" href="/hop-dong/moi"><Icon name="plus" />Tạo hợp đồng</a>} />
      <div className="v-register">
        <div className="nt-nhom" role="group" aria-label="Nhóm hồ sơ">
          {(['dang-thue', 'ho-so-khac'] as const).map((k) => <button key={k} type="button" className="chip" aria-pressed={k === nhom} disabled={!sanSang} onClick={() => chonNhom(k)}>{NHAN_NHOM[k]}<span className="n">{sanSang ? dsNhom[k].length : '—'}</span></button>)}
        </div>
        {!sanSang ? (loiToa || loiHD || action.error
          ? <EmptyState kind="error" title={loiToa ? 'Chưa tải được tòa nhà' : loiHD ? 'Chưa tải được hợp đồng' : 'Chưa tải được hồ sơ người thuê'} body="Chưa đủ dữ liệu để phân nhóm người thuê." actionLabel="Tải lại" onAction={() => loiToa ? window.location.reload() : setLanTai((n) => n + 1)} />
          : <EmptyState kind="loading" title="Đang tải người thuê và hợp đồng…" />) : <>
          {loiNo && <p className="banner banner-info" role="status"><Icon name="info" />Chưa tải được công nợ. Số dư hiện “—”. <button type="button" className="nt-phu-nut" onClick={() => setLanTai((n) => n + 1)}>Tải lại</button></p>}
          <div className="table-toolbar nt-toolbar">
            <label className="input-wrap"><span className="sr-only">Tìm tên hoặc số điện thoại</span><Icon name="search" /><input className="input" type="search" placeholder="Tìm tên hoặc số điện thoại…" value={query} onChange={(e) => setQuery(e.target.value)} /></label>
            <div className="v-filters" role="group" aria-label="Lọc hồ sơ">{locNhan('tat-ca', 'Tất cả')}{locNhan('con-no', 'Còn nợ', noDung ? nguoiNo.length : undefined)}{dangThue && locNhan('sap-het', 'Sắp hết hạn', sapHet)}</div>
          </div>
          {hienThi.length ? <div className="nt-bang-nguoi-thue" onClick={bamHang}>
            <DataTable key={`${buildingId}:${nhom}:${locDung}:${query}`} rows={hienThi} columns={cot} getRowId={(r) => r.id} noun="hồ sơ" pageSize={20} rowProps={(r) => ({ 'data-tenant-row': String(r.id), className: 'nt-hang' })} />
          </div> : tuKhoa && !timDuoc.length ? <EmptyState kind="filtered" title="Không tìm thấy trong nhóm này" body={khopNhomKia ? `Có ${khopNhomKia} hồ sơ trùng từ khóa ở nhóm ${NHAN_NHOM[nhomKia]}.` : 'Thử một phần tên hoặc kiểm tra lại số điện thoại.'} actionLabel={khopNhomKia ? `Xem nhóm ${NHAN_NHOM[nhomKia]}` : 'Xóa tìm kiếm'} onAction={() => khopNhomKia ? chonNhom(nhomKia) : setQuery('')} />
            : locDung !== 'tat-ca' ? <EmptyState kind="filtered" title={locDung === 'con-no' ? 'Không có hồ sơ còn nợ' : 'Không có hợp đồng sắp hết hạn'} actionLabel="Bỏ bộ lọc" onAction={() => setLoc('tat-ca')} />
              : <EmptyState kind="first" title={!rows.length ? 'Chưa có hồ sơ người thuê nào trong hệ thống.' : dangThue ? 'Chưa có người đang thuê' : 'Chưa có hồ sơ khác'} body={dangThue ? 'Hồ sơ sẽ hiện ở đây khi có hợp đồng hiệu lực.' : undefined} actionLabel={!rows.length ? 'Thêm hồ sơ' : undefined} onAction={!rows.length ? () => setDangThem(true) : undefined} />}
        </>}
      </div>

      {dangThem ? <NganFormNguoiThue token={token} id={null} onSaved={() => setLanTai((n) => n + 1)} onClose={() => setDangThem(false)} /> : null}
    </section>
  )
}