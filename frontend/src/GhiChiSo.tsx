import { useEffect, useImperativeHandle, useMemo, useRef, useState, type Ref } from 'react'
import { createPortal } from 'react-dom'
import {
  ApiError,
  chotKyThanhToan,
  fetchChiSoDichVu,
  fetchKyThanhToan,
  fetchPhongChuaGhiChiSo,
  ghiChiSoDichVu,
  type ThongTinGhiChiSo,
  type ThongTinKyThanhToan,
  type ThongTinPhongChuaGhiChiSo,
} from './api'
import { Button } from './design/core/Button'
import { Icon } from './design/core/Icon'
import { StatusTag } from './design/core/StatusTag'
import { EmptyState } from './design/feedback/EmptyState'
import { ChanDinh } from './design/layout/ChanDinh'
import { HangTong } from './design/table/HangTong'
import { nenAnhCongTo } from './meterPhoto'
import { AnhCongToTaiCho } from './AnhCongToTaiCho'
import { managementRequest } from './managementApi'
import { BuildingSelect, Field, fieldStyle, useBuildings } from './ManagementShared'
import { useToaDangChon } from './toaDangChon'
import './GhiChiSo.css'
import type { ThongTinKetQuaGhiChiSo } from './api'

type Props = {
  token: string
  mobile?: boolean
  vaiTro?: string
  /** Ẩn nút khoá chỉ số (Tháng tính tiền có bước chốt riêng). Mặc định giữ nút như cũ. */
  anNutChot?: boolean
  /** Tháng tính tiền: tháng đang xem (thay cho tháng đầu danh sách) và chỗ ở đầu trang để đặt nút chính "Lưu chỉ số". */
  kyIdCoDinh?: number
  nutChinhSlot?: HTMLElement | null
  onGhiXong?: (chiSo: ThongTinGhiChiSo, conNhap: boolean, daLuu: boolean) => void
  denOThieuRef?: Ref<() => void>
}

type Phong = ThongTinGhiChiSo['phong'][number]
type DichVu = Phong['dichVu'][number]
type CongTo = { phong: Phong; dichVu: DichVu; key: string }

type PendingValues = Record<string, string>
type PendingReplacementFlags = Record<string, boolean>
type PendingReplacementReadings = Record<string, { chiSoCuoiCongToCu: string, chiSoDauCongToMoi: string }>
type PendingPhotos = Record<string, File | null>
const styleNhanTruong = {
  display: 'grid',
  gap: 'var(--ma-space-2)',
  minWidth: 0,
  color: 'var(--ma-text-primary)',
  font: 'var(--ma-text-body)',
}

const styleSelect = {
  width: '100%',
  minHeight: 'var(--ma-hit-mobile)',
  minWidth: 0,
  padding: 'var(--ma-space-3) var(--ma-space-4)',
  border: '1px solid var(--ma-border-strong)',
  borderRadius: 'var(--ma-radius)',
  background: 'var(--ma-bg-card)',
  color: 'var(--ma-text-primary)',
}

const styleSoDo = {
  width: '100%',
  minWidth: 0,
  minHeight: 'var(--ma-hit-mobile)',
  padding: 'var(--ma-space-3) var(--ma-space-4)',
  border: '1px solid var(--ma-border-strong)',
  borderRadius: 'var(--ma-radius)',
  background: 'var(--ma-bg-card)',
  color: 'var(--ma-text-primary)',
  fontSize: 17,
}

const styleThongBao = {
  margin: 0,
  color: 'var(--ma-text-secondary)',
  font: 'var(--ma-text-caption)',
  lineHeight: 1.55,
}

export default function GhiChiSo({ token, mobile = false, vaiTro, anNutChot = false, kyIdCoDinh, nutChinhSlot, onGhiXong, denOThieuRef }: Props) {
  const bangQuanLy = anNutChot && vaiTro === 'QUAN_LY'
  const khoaLuu = useRef(false)
  const soAnhDangNen = useRef(0)
  const [loiLuu, setLoiLuu] = useState<Record<string, string>>({})
  const [loiAnh, setLoiAnh] = useState<Record<string, string>>({})
  const [tienDoLuu, setTienDoLuu] = useState<{ xong: number; tong: number } | null>(null)
  const [phongMobileId, setPhongMobileId] = useState<number | null>(null)
  const dauPhongMobile = useRef<HTMLHeadingElement>(null)
  const canCuonPhong = useRef(false)
  const [chiTiet, setChiTiet] = useState<CongTo | null>(null)
  const hopChiTiet = useRef<HTMLDialogElement>(null)
  const nutMoChiTiet = useRef<HTMLButtonElement | null>(null)
  useEffect(() => {
    const dialog = hopChiTiet.current
    if (!chiTiet || !dialog) return
    if (typeof dialog.showModal === 'function') dialog.showModal()
    else dialog.setAttribute('open', '')
    dialog.querySelector('button')?.focus()
    const nut = nutMoChiTiet.current
    return () => { if (nut?.isConnected) nut.focus() }
  }, [chiTiet])
  const [daGhiMoi, setDaGhiMoi] = useState(false)
  const [luuLoat, setLuuLoat] = useState(false)
  const [chiXemThieu, setChiXemThieu] = useState(false)
  const [dangNenAnh, setDangNenAnh] = useState(0)
  const ctx = useToaDangChon()
  const { buildings: danhSachToaNha, buildingId: toaNhaId, setBuildingId: setToaNhaId } = useBuildings(token)
  const [danhSachKy, setDanhSachKy] = useState<ThongTinKyThanhToan[]>([])
  const [kyId, setKyId] = useState<number | null>(null)
  const [duLieu, setDuLieu] = useState<ThongTinGhiChiSo | null>(null)
  const [danhSachPhongChuaGhiChiSo, setDanhSachPhongChuaGhiChiSo] = useState<ThongTinPhongChuaGhiChiSo[]>([])
  const [pendingValues, setPendingValues] = useState<PendingValues>({})
  const [pendingReplacementFlags, setPendingReplacementFlags] = useState<PendingReplacementFlags>({})
  const [pendingReplacementReadings, setPendingReplacementReadings] = useState<PendingReplacementReadings>({})
  const [pendingPhotos, setPendingPhotos] = useState<PendingPhotos>({})
  const [dangTaiKy, setDangTaiKy] = useState(false)
  const [dangTaiChiSo, setDangTaiChiSo] = useState(false)
  const [dangTaiPhongChuaGhiChiSo, setDangTaiPhongChuaGhiChiSo] = useState(false)
  const [dangLuu, setDangLuu] = useState<string | null>(null)
  const [dangChotKy, setDangChotKy] = useState(false)
  const [loi, setLoi] = useState<string | null>(null)
  const [lyDoSua, setLyDoSua] = useState('')
  const inputRefs = useRef<Record<string, HTMLInputElement | null>>({})
  const [chon, setChon] = useState<{ phongId: number, dichVuId: number } | null>(null)
  const [yeuCauFocus, setYeuCauFocus] = useState<string | null>(null)
  const [hienBoLoc, setHienBoLoc] = useState(false)
  const [dangSua, setDangSua] = useState<string[]>([])
  // Thứ tự phòng chốt lúc tải (thiếu lên đầu); không xếp lại khi vừa lưu để hàng không nhảy dưới tay người nhập.
  const [thuTuPhong, setThuTuPhong] = useState<number[]>([])

  const phongDangChonId = chon?.phongId
  useEffect(() => {
    document.querySelector('[data-room-chip][aria-current]')?.scrollIntoView?.({ inline: 'center', block: 'nearest' })
  }, [phongDangChonId, duLieu])

  // Mobile chỉ render ô của công tơ đang chọn: focus phải chờ ô đó được mount.
  useEffect(() => {
    if (!yeuCauFocus) return
    const input = inputRefs.current[yeuCauFocus]
    input?.scrollIntoView?.({ block: 'center' })
    input?.focus({ preventScroll: true })
    setYeuCauFocus(null)
  }, [yeuCauFocus, chon])

  // Link cũ có ?toaNhaId= (và màn chạy riêng, ngoài khung): nhận toà đó thay vì toà đầu tiên.
  useEffect(() => {
    const tuUrl = docToaNhaIdTuUrl()
    if (tuUrl !== null) setToaNhaId(tuUrl)
  }, [setToaNhaId])

  useEffect(() => {
    if (toaNhaId === null) {
      setDanhSachKy([])
      setKyId(null)
      return
    }

    let mounted = true
    setKyId(null)
    setDuLieu(null)
    setDangTaiKy(true)
    setLoi(null)

    fetchKyThanhToan(token, toaNhaId)
      .then((data) => {
        if (!mounted) return
        setDanhSachKy(data)
        setKyId((current) => kyIdCoDinh ?? current ?? data[0]?.id ?? null)
      })
      .catch((reason: unknown) => {
        if (!mounted) return
        setLoi(chuanHoaLoi(reason, 'Không thể tải danh sách tháng tính tiền.'))
      })
      .finally(() => {
        if (mounted) setDangTaiKy(false)
      })

    return () => {
      mounted = false
    }
  }, [token, toaNhaId, kyIdCoDinh])

  useEffect(() => {
    if (toaNhaId === null || kyId === null) {
      setDuLieu(null)
      return
    }

    let mounted = true
    setDangTaiChiSo(true)
    setLoi(null)

    fetchChiSoDichVu(token, toaNhaId, kyId)
      .then((data) => {
        if (!mounted) return
        setDuLieu(data)
        setPendingValues(taoGiaTriBanDau(data))
        setPendingReplacementFlags(taoTrangThaiThayCongToBanDau(data))
        setPendingReplacementReadings(taoChiSoThayCongToBanDau(data))
        setPendingPhotos({})
        setDaGhiMoi(false)
        const thieu = (ph: ThongTinGhiChiSo['phong'][number]) => ph.dichVu.some((d) => !d.chiSoCuoi)
        setThuTuPhong([...data.phong.filter(thieu), ...data.phong.filter((ph) => !thieu(ph))].map((ph) => ph.id))
      })
      .catch((reason: unknown) => {
        if (!mounted) return
        setLoi(chuanHoaLoi(reason, 'Không thể tải danh sách ghi chỉ số.'))
      })
      .finally(() => {
        if (mounted) setDangTaiChiSo(false)
      })

    return () => {
      mounted = false
    }
  }, [token, toaNhaId, kyId])

  useEffect(() => {
    if (toaNhaId === null || kyId === null) {
      setDanhSachPhongChuaGhiChiSo([])
      return
    }

    let mounted = true
    setDangTaiPhongChuaGhiChiSo(true)

    fetchPhongChuaGhiChiSo(token, toaNhaId, kyId)
      .then((data) => {
        if (mounted) {
          setDanhSachPhongChuaGhiChiSo(data)
        }
      })
      .catch((reason: unknown) => {
        if (!mounted) return
        setLoi(chuanHoaLoi(reason, 'Không thể tải danh sách phòng còn thiếu chỉ số.'))
      })
      .finally(() => {
        if (mounted) setDangTaiPhongChuaGhiChiSo(false)
      })

    return () => {
      mounted = false
    }
  }, [token, toaNhaId, kyId])

  function coNhapMoi(phongId: number, d: DichVu) {
    const k = khoa(phongId, d.id)
    const raw = pendingValues[k]?.trim() ?? ''
    const thay = pendingReplacementFlags[k] ?? d.coThayCongTo
    const soThay = pendingReplacementReadings[k]
    return khacChiSo(raw, d.chiSoCuoi)
      || !!pendingPhotos[k] || thay !== d.coThayCongTo
      || (thay && !!soThay && (khacChiSo(soThay.chiSoCuoiCongToCu, d.chiSoCuoiCongToCu) || khacChiSo(soThay.chiSoDauCongToMoi, d.chiSoDauCongToMoi)))
  }
  const conNhap = duLieu?.phong.some(ph => ph.dichVu.some(d => coNhapMoi(ph.id, d))) ?? false
  useEffect(() => {
    if (duLieu) onGhiXong?.(duLieu, conNhap || dangNenAnh > 0 || dangLuu !== null || luuLoat, daGhiMoi && dangLuu === null && !luuLoat)
  }, [daGhiMoi, duLieu, dangLuu, luuLoat, onGhiXong, conNhap, dangNenAnh])

  const phongs = duLieu?.phong ?? []
  const congTos = phongs.flatMap((phong) => phong.dichVu.map((dichVu) => ({ phong, dichVu, key: khoa(phong.id, dichVu.id) })))
  const toaNhaDangChon = danhSachToaNha.find((item) => item.id === toaNhaId) ?? null
  const kyDangChon = danhSachKy.find((item) => item.id === kyId) ?? null
  const nhanKyThang = kyDangChon ? `${String(kyDangChon.thang).padStart(2, '0')}/${kyDangChon.nam}` : ''

  const danhSachTangPhong = useMemo(() => duLieu?.phong ?? [], [duLieu])

  async function luuChiSo(phongId: number, dichVuId: number, xacNhanCanhBao = false, chuyenFocus = true): Promise<boolean> {
    if (toaNhaId === null || kyId === null || dangLuu !== null || dangNenAnh > 0) return false
    if (kyDaChot && (vaiTro !== 'CHU' || !lyDoSua.trim())) { setLoi('Chủ nhà cần nhập lý do để sửa chỉ số tháng đã chốt.'); return false }
    const key = khoa(phongId, dichVuId)
    const giaTri = pendingValues[key]?.trim()
    if (!giaTri) return false
    const thongTinDichVu = timDichVu(duLieu, phongId, dichVuId)
    if (!thongTinDichVu) return false
    const coThayCongTo = pendingReplacementFlags[key] ?? thongTinDichVu.coThayCongTo
    const chiSoThayCongTo = pendingReplacementReadings[key] ?? {
      chiSoCuoiCongToCu: thongTinDichVu.chiSoCuoiCongToCu ?? '',
      chiSoDauCongToMoi: thongTinDichVu.chiSoDauCongToMoi ?? '',
    }
    if (coThayCongTo && (!chiSoThayCongTo.chiSoCuoiCongToCu.trim() || !chiSoThayCongTo.chiSoDauCongToMoi.trim())) return false
    if (thongBaoChiSoLui(giaTri, thongTinDichVu.chiSoDau, coThayCongTo)) return false
    const mucTieuThu = tinhMucTieuThu(
      giaTri,
      thongTinDichVu.chiSoDau,
      coThayCongTo ? chiSoThayCongTo.chiSoCuoiCongToCu : undefined,
      coThayCongTo ? chiSoThayCongTo.chiSoDauCongToMoi : undefined,
    )
    if (!mucTieuThu || (taoCanhBaoTieuThu(mucTieuThu, thongTinDichVu) && !xacNhanCanhBao)) return false
    const tep = pendingPhotos[key] ?? undefined

    setDangLuu(key)
    setLoi(null)

    try {
      const payload = {
        phongId,
        dichVuId,
        chiSoCuoi: giaTri,
        coThayCongTo,
        chiSoCuoiCongToCu: coThayCongTo ? chiSoThayCongTo.chiSoCuoiCongToCu : undefined,
        chiSoDauCongToMoi: coThayCongTo ? chiSoThayCongTo.chiSoDauCongToMoi : undefined,
        xacNhanCanhBao: xacNhanCanhBao || undefined,
        tep,
      }
      const ketQua = kyDaChot
        ? await managementRequest<ThongTinKetQuaGhiChiSo>(token, `/api/toa-nha/${toaNhaId}/ky-thanh-toan/${kyId}/chi-so`, 'PUT', { ...payload, tep: undefined, lyDo: lyDoSua.trim() })
        : await ghiChiSoDichVu(token, toaNhaId, kyId, payload)

      if (bangQuanLy && (ketQua.phongId !== phongId || ketQua.dichVuId !== dichVuId || ketQua.chiSoCuoi == null || ketQua.chiSoCuoi === '')) {
        throw new Error('Máy chủ chưa xác nhận chỉ số của công tơ này.')
      }
      setDuLieu((current) => capNhatDuLieu(current, phongId, dichVuId, ketQua))
      setPendingValues((current) => current[key]?.trim() === giaTri ? { ...current, [key]: ketQua.chiSoCuoi } : current)
      setPendingPhotos((current) => current[key] === tep ? boAnhDaChon(current, key) : current)
      if (bangQuanLy) {
        setLoiLuu(current => ({ ...current, [key]: '' }))
        setPendingReplacementFlags(current => ({ ...current, [key]: ketQua.coThayCongTo }))
        setPendingReplacementReadings(current => ({ ...current, [key]: { chiSoCuoiCongToCu: ketQua.chiSoCuoiCongToCu ?? '', chiSoDauCongToMoi: ketQua.chiSoDauCongToMoi ?? '' } }))
      }
      setDaGhiMoi(true)
      setDangSua((current) => current.filter((k) => k !== key))
      if (chuyenFocus) requestAnimationFrame(() => focusTiepTheo(phongId, dichVuId))
      return true
    } catch (reason: unknown) {
      const message = chuanHoaLoi(reason, 'Không thể lưu chỉ số.')
      if (bangQuanLy) setLoiLuu(current => ({ ...current, [key]: message }))
      else setLoi(message)
      return false
    } finally {
      setDangLuu(null)
    }
  }

  async function chonAnhCongTo(key: string, tep: File | null) {
    if (!tep || (bangQuanLy && (khoaLuu.current || soAnhDangNen.current > 0 || chiSoBiKhoa))) return
    soAnhDangNen.current++
    setDangNenAnh(n => n + 1)
    try {
      const tepDaNen = await nenAnhCongTo(tep)
      setPendingPhotos((current) => ({ ...current, [key]: tepDaNen }))
      if (bangQuanLy) setLoiAnh(current => ({ ...current, [key]: '' }))
    } catch (reason: unknown) {
      const message = chuanHoaLoi(reason, 'Không thể chuẩn bị ảnh công tơ.')
      if (bangQuanLy) setLoiAnh(current => ({ ...current, [key]: message }))
      else setLoi(message)
    } finally {
      soAnhDangNen.current--
      setDangNenAnh(n => n - 1)
    }
  }

  async function chotKyDangChon() {
    if (toaNhaId === null || kyId === null) return

    setDangChotKy(true)
    setLoi(null)

    try {
      const ketQua = await chotKyThanhToan(token, toaNhaId, kyId)
      if ('phongThieuChiSo' in ketQua) {
        setDanhSachPhongChuaGhiChiSo(ketQua.phongThieuChiSo)
        setLoi('Còn phòng chưa ghi chỉ số.')
        return
      }

      const danhSachKyMoi = await fetchKyThanhToan(token, toaNhaId)
      setDanhSachKy(danhSachKyMoi)
      setKyId(danhSachKyMoi.find((item) => item.trangThai === 'DANG_MO')?.id ?? danhSachKyMoi[0]?.id ?? null)
    } catch (reason: unknown) {
      setLoi(chuanHoaLoi(reason, 'Không thể khoá chỉ số thanh toán.'))
    } finally {
      setDangChotKy(false)
    }
  }

  function focusPhong(phongId: number) {
    const phong = duLieu?.phong.find((item) => item.id === phongId)
    const dichVuDauTien = phong?.dichVu.find((dichVu) => !dichVu.chiSoCuoi) ?? phong?.dichVu[0]
    if (!phong || !dichVuDauTien) return
    focusKhoa(phong.id, dichVuDauTien.id)
  }

  function focusKhoa(phongId: number, dichVuId: number) {
    const key = khoa(phongId, dichVuId)
    if (!mobile) {
      inputRefs.current[key]?.focus()
      return
    }
    setLoi(null)
    setChon({ phongId, dichVuId })
    setYeuCauFocus(key)
  }

  function focusTiepTheo(phongId: number, dichVuId: number) {
    const tiepTheo = timCongToTiepTheo(danhSachTangPhong, phongId, dichVuId)
    if (tiepTheo) focusKhoa(tiepTheo.phong.id, tiepTheo.dichVu.id)
    else if (mobile) setChon(null)
  }

  const kyDaChot = kyDangChon?.trangThai === 'DA_CHOT'
  const chiSoBiKhoa = kyDaChot && vaiTro !== 'CHU'
  const viTri = new Map(thuTuPhong.map((id, i) => [id, i]))
  const hang = [...phongs].sort((x, y) => (viTri.get(x.id) ?? 1e9) - (viTri.get(y.id) ?? 1e9))
  const conThieu = (ph: Phong) => ph.dichVu.some(d => !d.chiSoCuoi)
  const hangThieu = hang.filter(conThieu)
  const hangHien = chiXemThieu ? hangThieu : hang
  const danhSachMobile = hang.filter(ph => !chiXemThieu || conThieu(ph) || ph.id === phongMobileId)
  const phongMobile = danhSachMobile.find(ph => ph.id === phongMobileId) ?? danhSachMobile[0]

  function chuyenPhong(id: number) {
    canCuonPhong.current = true
    setPhongMobileId(id)
  }
  useEffect(() => {
    if (!canCuonPhong.current) return
    canCuonPhong.current = false
    dauPhongMobile.current?.scrollIntoView?.({ block: 'nearest' })
    dauPhongMobile.current?.focus({ preventScroll: true })
  }, [phongMobile?.id])

  function denOThieu() {
    if (chiSoBiKhoa || (bangQuanLy && khoaLuu.current)) return
    const ds = (bangQuanLy ? hangHien : hang).flatMap(ph => ph.dichVu.filter(d => !d.chiSoCuoi)
      .map(d => ({ phong: ph, dichVu: d, key: khoa(ph.id, d.id) })))
    const c = ds.find(c => !pendingValues[c.key]?.trim()) ?? ds[0]
    if (!c) return
    if (bangQuanLy && mobile) setPhongMobileId(c.phong.id)
    if (!bangQuanLy && mobile) focusKhoa(c.phong.id, c.dichVu.id)
    else setYeuCauFocus(c.key)
  }
  useImperativeHandle(denOThieuRef, () => denOThieu)

  const nhanToaNha = toaNhaDangChon?.ten ?? 'Chưa chọn toà'
  const nhanKy = kyDangChon ? `Tháng ${kyDangChon.thang}/${kyDangChon.nam}` : 'Chưa chọn tháng'
  const tienDo = `${duLieu?.daGhi ?? 0} / ${duLieu?.tongPhong ?? 0}`
  const trangThaiKy = kyDangChon && !kyDaChot ? 'Đang mở' : undefined
  const styleTrang = {
    width: '100%',
    minWidth: 0,
    minHeight: '100vh',
    background: 'var(--ma-bg-page)',
    color: 'var(--ma-text-primary)',
    fontFamily: 'var(--ma-font-ui)',
  }

  if (ctx.dangTai) {
    return (
      <section className="ghi-cs" aria-label="Ghi chỉ số" aria-busy="true" data-layout-variant={mobile ? 'mobile' : 'desktop'}>
        <div className="skel skel-line" style={{ width: '40%' }} />
        <div className="skel" style={{ height: 160 }} />
      </section>
    )
  }

  if (mobile && !bangQuanLy) {
    const phongChon = phongs.find((phong) => phong.id === chon?.phongId)
      ?? phongs.find((phong) => phong.dichVu.some((dichVu) => !dichVu.chiSoCuoi))
      ?? phongs[0]
    const dichVuChon = phongChon
      ? (chon?.phongId === phongChon.id ? phongChon.dichVu.find((dichVu) => dichVu.id === chon.dichVuId) : undefined)
        ?? phongChon.dichVu.find((dichVu) => !dichVu.chiSoCuoi)
        ?? phongChon.dichVu[0]
      : undefined
    const tongCongTo = congTos.length
    const daGhiCongTo = congTos.filter((c) => c.dichVu.chiSoCuoi).length

    const key = phongChon && dichVuChon ? khoa(phongChon.id, dichVuChon.id) : ''
    const conLai = congTos.filter((c) => !c.dichVu.chiSoCuoi && c.key !== key)
    const giaTri = pendingValues[key] ?? ''
    const coThayCongTo = dichVuChon ? (pendingReplacementFlags[key] ?? dichVuChon.coThayCongTo) : false
    const chiSoThayCongTo = dichVuChon ? (pendingReplacementReadings[key] ?? {
      chiSoCuoiCongToCu: dichVuChon.chiSoCuoiCongToCu ?? '',
      chiSoDauCongToMoi: dichVuChon.chiSoDauCongToMoi ?? '',
    }) : { chiSoCuoiCongToCu: '', chiSoDauCongToMoi: '' }
    const anhDaChon = pendingPhotos[key]
    const thongBaoChiSo = dichVuChon ? thongBaoChiSoLui(giaTri, dichVuChon.chiSoDau, coThayCongTo) : ''
    const mucTieuThu = dichVuChon && !thongBaoChiSo ? tinhMucTieuThu(
      giaTri,
      dichVuChon.chiSoDau,
      coThayCongTo ? chiSoThayCongTo.chiSoCuoiCongToCu : undefined,
      coThayCongTo ? chiSoThayCongTo.chiSoDauCongToMoi : undefined,
    ) : ''
    const canhBaoTieuThu = dichVuChon && !thongBaoChiSo ? taoCanhBaoTieuThu(mucTieuThu, dichVuChon) : null
    const luuBiChan = !dichVuChon || chiSoBiKhoa || (kyDaChot && !lyDoSua.trim()) || dangLuu === key || !giaTri
      || (coThayCongTo && (!chiSoThayCongTo.chiSoCuoiCongToCu || !chiSoThayCongTo.chiSoDauCongToMoi)) || Boolean(thongBaoChiSo) || Boolean(canhBaoTieuThu)
    const lyDoChanLuu = chiSoBiKhoa
      ? 'Tháng này đã chốt, không thể sửa chỉ số.'
      : kyDaChot && !lyDoSua.trim()
        ? 'Nhập lý do sửa tháng đã chốt trước khi lưu.'
        : canhBaoTieuThu
          ? 'Cần xem lại và xác nhận cảnh báo trước khi lưu.'
          : undefined
    const tiepTheo = phongChon && dichVuChon ? timCongToTiepTheo(phongs, phongChon.id, dichVuChon.id) : null
    const nhanLuu = dangLuu === key
      ? 'Đang lưu…'
      : tiepTheo
        ? `Lưu, sang ${tiepTheo.phong.soPhong} · ${tiepTheo.dichVu.tenDichVu}`
        : 'Lưu và xong'
    const donVi = dichVuChon?.donVi ?? ''
    const loiTaiTrang = !(phongChon && dichVuChon)
    const xongHet = tongCongTo > 0 && daGhiCongTo === tongCongTo && chon === null

    return (
      <section
        className="m-app"
        style={{ ...styleTrang, minHeight: anNutChot ? 0 : '100vh', paddingBottom: anNutChot ? 0 : 'calc(var(--ma-bottom-nav-height) + 96px)' }}
        aria-labelledby="meter-title"
        data-testid="meter-screen"
        data-layout-variant="mobile"
      >
        {!anNutChot ? <header className="m-top">
          <button
            type="button"
            className="icon-btn touch"
            aria-label="Quay lại Nhắc việc"
            onClick={() => {
              window.history.pushState({}, '', '/nhac-viec')
              window.dispatchEvent(new PopStateEvent('popstate'))
            }}
          >
            <Icon name="chevron-left" />
          </button>
          <div className="h-title" style={{ fontSize: 18 }}>
            <span id="meter-title">Ghi chỉ số</span>
            <div className="h-sub">{nhanToaNha} · {tongCongTo - daGhiCongTo > 0 ? `còn ${tongCongTo - daGhiCongTo} công tơ` : 'đã đủ'}</div>
          </div>
          {danhSachKy.length > 1 ? (
            <button
              type="button"
              className="icon-btn touch"
              aria-label="Chọn tháng"
              aria-expanded={hienBoLoc}
              onClick={() => setHienBoLoc((current) => !current)}
            >
              <Icon name="filter" />
            </button>
          ) : null}
        </header> : null}

        <div className="m-body" data-mobile-meter-list="true" style={anNutChot ? { padding: 0 } : undefined}>
          {!anNutChot ? <BuildingSelect buildings={danhSachToaNha} value={toaNhaId} onChange={setToaNhaId} /> : null}
          {hienBoLoc ? (
            <div className="m-card">
              <label style={styleNhanTruong}>
                <span>Tháng tính tiền</span>
                <select
                  value={kyId ?? ''}
                  onChange={(event) => {
                    setKyId(Number(event.target.value))
                    setChon(null)
                  }}
                  disabled={dangTaiChiSo || danhSachKy.length === 0}
                  style={styleSelect}
                >
                  {danhSachKy.map((ky) => <option key={ky.id} value={ky.id}>{ky.thang}/{ky.nam}</option>)}
                </select>
              </label>
            </div>
          ) : null}

          {dangTaiKy || dangTaiChiSo ? <p style={styleThongBao}>Đang tải dữ liệu chỉ số…</p> : null}
          {loi && loiTaiTrang ? <p className="banner banner-danger" role="alert" style={{ margin: 0 }}>{loi}</p> : null}

          {duLieu && !anNutChot ? <div aria-label="Tiến độ ghi chỉ số">
            <div className="mstep" role="img" aria-label="Tháng tính tiền, bước 1 trên 4"><span className="on" /><span /><span /><span /></div>
            <p className="t-sm t-2" style={{ margin: '8px 0 0' }}>Tháng {nhanKyThang} · Bước 1/4 Ghi chỉ số · {daGhiCongTo}/{tongCongTo}</p>
          </div> : null}

          {!duLieu ? null : phongs.length === 0 ? (
            <EmptyState
              kind="first"
              title="Không có phòng đủ điều kiện để ghi."
              body="Toà này hiện chưa có phòng có dữ liệu công tơ trong tháng đã chọn."
            />
          ) : xongHet ? (
            <section className="m-card" style={{ display: 'grid', gap: 8 }}>
              <StatusTag tone="done">Đã ghi đủ</StatusTag>
              <h2 className="h3" style={{ margin: 0 }}>Đã ghi đủ {tongCongTo} công tơ</h2>
              <p className="t-meta" style={{ margin: 0 }}>Sang bước khoá chỉ số khi sẵn sàng. Muốn sửa số đã ghi, mở trang trên máy tính.</p>
            </section>
          ) : phongChon && dichVuChon ? (
            <section className="m-card" aria-labelledby="meter-room-title" style={{ display: 'grid', gap: 12 }}>
              <div className="spread" style={{ alignItems: 'flex-start' }}>
                <div style={{ minWidth: 0 }}>
                  <h2 className="h3" id="meter-room-title" style={{ fontSize: 18, margin: 0 }}>Phòng {phongChon.soPhong} · {dichVuChon.tenDichVu}</h2>
                  <p className="t-meta" style={{ margin: 0 }}>Tầng {phongChon.tang} · tháng trước {gonSo(dichVuChon.chiSoDau)} {donVi}</p>
                </div>
                <StatusTag tone={dichVuChon.chiSoCuoi ? 'done' : 'waiting'}>{dichVuChon.chiSoCuoi ? 'Đã ghi' : 'Chưa ghi'}</StatusTag>
              </div>

              <div>
                <label className="label" htmlFor={`chiSoCuoi-${key}`}>Chỉ số mới</label>
                <div className="meter-wrap" style={{ marginTop: 6 }}>
                  <input
                    ref={(element) => {
                      inputRefs.current[key] = element
                    }}
                    className="meter-input"
                    id={`chiSoCuoi-${key}`}
                    name={`chiSoCuoi-${phongChon.id}-${dichVuChon.id}`}
                    type="number"
                    inputMode="numeric"
                    step="0.01"
                    value={giaTri}
                    disabled={chiSoBiKhoa}
                    aria-label={`Chỉ số mới phòng ${phongChon.soPhong}`}
                    aria-invalid={Boolean(thongBaoChiSo) || Boolean(canhBaoTieuThu) || Boolean(loi) || undefined}
                    onChange={(event) => {
                      const value = event.target.value
                      setPendingValues((current) => ({ ...current, [key]: value }))
                    }}
                    onKeyDown={(event) => {
                      if (event.key !== 'Enter') return
                      event.preventDefault()
                      void luuChiSo(phongChon.id, dichVuChon.id)
                    }}
                  />
                  <span className="unit-tag">{donVi}</span>
                </div>
                {thongBaoChiSo ? <p className="ghi-m-loi" role="alert">{thongBaoChiSo}</p> : null}
                {loi && !loiTaiTrang ? <p className="ghi-m-loi" role="alert">{loi}</p> : null}
              </div>

              {mucTieuThu ? (
                <div className="t-2 t-sm" style={{ display: 'flex', alignItems: 'baseline', gap: 8, flexWrap: 'wrap' }}>
                  <span>Tiêu thụ</span>
                  <b className={canhBaoTieuThu ? 't-warm' : undefined} style={{ font: '600 28px/1 var(--ma-font-ui)', letterSpacing: '-0.02em', color: canhBaoTieuThu ? undefined : 'var(--ma-text-primary)' }}>{gonSo(mucTieuThu)}</b>
                  <span>{donVi}{dichVuChon.thongTinCanhBaoTieuThu ? ` · TB 3 tháng ${gonSo(dichVuChon.thongTinCanhBaoTieuThu.trungBinhBaKyTruoc)} ${donVi}` : ''}</span>
                </div>
              ) : null}

              {canhBaoTieuThu ? (
                <div className="banner banner-warning" role="alert" style={{ padding: 12 }}>
                  <Icon name="alert" />
                  <div style={{ display: 'grid', gap: 8, minWidth: 0 }}>
                    <div><b>Cao gấp {gonSo(canhBaoTieuThu.gapLan, 1)} lần trung bình.</b> Kiểm tra lại số hoặc chụp ảnh công tơ để lưu kèm.</div>
                    <Button
                      variant="secondary"
                      data-confirm-warning-key={key}
                      blocked={dangLuu === key || chiSoBiKhoa}
                      blockedReason={chiSoBiKhoa ? 'Tháng này đã chốt, không thể xác nhận lại chỉ số.' : undefined}
                      style={{ justifySelf: 'start' }}
                      onClick={() => void luuChiSo(phongChon.id, dichVuChon.id, true)}
                    >
                      {dangLuu === key ? 'Đang lưu…' : 'Xác nhận và lưu'}
                    </Button>
                  </div>
                </div>
              ) : null}

              <label className="hit" style={{ display: 'flex', alignItems: 'center', gap: 'var(--ma-space-3)' }}>
                <input
                  name={`coThayCongTo-${phongChon.id}-${dichVuChon.id}`}
                  type="checkbox"
                  checked={coThayCongTo}
                  disabled={chiSoBiKhoa}
                  style={{ width: 20, height: 20, flex: 'none' }}
                  onChange={(event) => {
                    const checked = event.target.checked
                    setPendingReplacementFlags((current) => ({ ...current, [key]: checked }))
                  }}
                />
                <span>Công tơ đã thay</span>
              </label>
              {coThayCongTo ? (
                <div style={{ display: 'grid', gap: 'var(--ma-space-4)' }}>
                  <label style={styleNhanTruong}>
                    <span>Chỉ số cuối công tơ cũ</span>
                    <input
                      name={`chiSoCuoiCongToCu-${phongChon.id}-${dichVuChon.id}`}
                      type="number"
                      inputMode="decimal"
                      step="0.01"
                      value={chiSoThayCongTo.chiSoCuoiCongToCu}
                      disabled={chiSoBiKhoa}
                      style={styleSoDo}
                      onChange={(event) => {
                        const value = event.target.value
                        setPendingReplacementReadings((current) => ({ ...current, [key]: { ...chiSoThayCongTo, chiSoCuoiCongToCu: value } }))
                      }}
                    />
                  </label>
                  <label style={styleNhanTruong}>
                    <span>Chỉ số đầu công tơ mới</span>
                    <input
                      name={`chiSoDauCongToMoi-${phongChon.id}-${dichVuChon.id}`}
                      type="number"
                      inputMode="decimal"
                      step="0.01"
                      value={chiSoThayCongTo.chiSoDauCongToMoi}
                      disabled={chiSoBiKhoa}
                      style={styleSoDo}
                      onChange={(event) => {
                        const value = event.target.value
                        setPendingReplacementReadings((current) => ({ ...current, [key]: { ...chiSoThayCongTo, chiSoDauCongToMoi: value } }))
                      }}
                    />
                  </label>
                </div>
              ) : null}

              <label className="btn btn-secondary btn-touch btn-block ghi-anh">
                <Icon name="camera" />
                Chụp ảnh công tơ
                <input
                  name={`anhCongTo-${phongChon.id}-${dichVuChon.id}`}
                  type="file"
                  accept="image/*"
                  capture="environment"
                  disabled={kyDaChot}
                  onChange={(event) => {
                    void chonAnhCongTo(key, event.target.files?.[0] ?? null)
                  }}
                />
              </label>
              {anhDaChon ? <p style={styleThongBao}>Đã chọn ảnh: {anhDaChon.name}</p> : null}
              {tiepTheo ? (
                <Button variant="text" className="btn-touch" data-skip-meter onClick={() => focusKhoa(tiepTheo.phong.id, tiepTheo.dichVu.id)}>
                  Bỏ qua, ghi sau
                </Button>
              ) : null}
            </section>
          ) : null}

          {duLieu && conLai.length > 0 ? (
            <>
              <h2 className="m-h">Còn lại</h2>
              <div className="m-list" style={{ padding: 0 }}>
                {conLai.map((c) => (
                  <button key={c.key} type="button" className="ghi-m-lai" onClick={() => focusKhoa(c.phong.id, c.dichVu.id)}>
                    <span className="tile"><Icon name={c.dichVu.donVi === 'kWh' ? 'bolt' : 'droplet'} /></span>
                    <span style={{ minWidth: 0 }}>
                      <span style={{ display: 'block', font: '500 15px/1.35 var(--ma-font-ui)' }}>Phòng {c.phong.soPhong} · {c.dichVu.tenDichVu}</span>
                      <span className="s">Tầng {c.phong.tang} · tháng trước {gonSo(c.dichVu.chiSoDau)} {c.dichVu.donVi}</span>
                    </span>
                  </button>
                ))}
              </div>
            </>
          ) : null}

          {kyDangChon && !anNutChot ? (
            <section className="m-card" aria-labelledby="meter-close-title" style={{ display: 'grid', gap: 'var(--ma-space-4)' }}>
              <div className="spread">
                <h2 className="h3" id="meter-close-title" style={{ margin: 0 }}>Khoá chỉ số</h2>
                <Button
                  variant="secondary"
                  data-close-period
                  blocked={dangChotKy || kyDaChot}
                  blockedReason={kyDaChot ? 'Tháng này đã chốt, không thể ghi thêm chỉ số.' : undefined}
                  onClick={() => void chotKyDangChon()}
                >
                  {dangChotKy ? 'Đang chốt…' : 'Khoá chỉ số'}
                </Button>
              </div>
              {dangTaiPhongChuaGhiChiSo ? (
                <p style={styleThongBao}>Đang tải phòng còn thiếu…</p>
              ) : danhSachPhongChuaGhiChiSo.length > 0 ? (
                <div style={{ display: 'grid', gap: 'var(--ma-space-1)' }}>
                  <p style={styleThongBao}>Phòng còn thiếu</p>
                  {danhSachPhongChuaGhiChiSo.map((phong) => (
                    <Button
                      key={phong.id}
                      variant="text"
                      size="sm"
                      data-missing-room-key={phong.id}
                      style={{ minHeight: 'var(--ma-hit-mobile)', justifyContent: 'flex-start' }}
                      onClick={() => focusPhong(phong.id)}
                    >
                      Phòng {phong.soPhong} tầng {phong.tang}
                    </Button>
                  ))}
                </div>
              ) : (
                <p style={styleThongBao}>Không còn phòng nào thiếu chỉ số.</p>
              )}
            </section>
          ) : null}

          {kyDaChot && vaiTro === 'CHU' ? <Field title="Lý do sửa chỉ số tháng đã chốt (bắt buộc)"><textarea style={fieldStyle} value={lyDoSua} onChange={(event) => setLyDoSua(event.target.value)} /><span>Thay đổi được ghi nhật ký. Hoá đơn đã phát hành giữ nguyên số liệu.</span></Field> : null}
        </div>

        {phongChon && dichVuChon && !xongHet ? (
          <>
            {luuBiChan && lyDoChanLuu ? <p id={`ly-do-luu-${key}`} className="m-body" style={{ ...styleThongBao, margin: '8px 0 0' }}>{lyDoChanLuu}</p> : null}
            <ChanDinh><Button
              variant="primary"
              className="btn-touch btn-block"
              data-save-key={key}
              blocked={luuBiChan}
              aria-describedby={luuBiChan && lyDoChanLuu ? `ly-do-luu-${key}` : undefined}
              style={{ minHeight: 'var(--ma-control-h-touch)' }}
              onClick={() => void luuChiSo(phongChon.id, dichVuChon.id)}
            >
              {nhanLuu}
            </Button></ChanDinh>
          </>
        ) : null}
      </section>
    )
  }

  const cotDichVu = Array.from(new Map(hang.flatMap(ph => ph.dichVu.map(d => [bangQuanLy ? d.id : d.tenDichVu, d] as const))))
  const maCot = (d: DichVu) => bangQuanLy ? d.id : d.tenDichVu
  const soNhan = new Map<string, number>()
  for (const [, d] of cotDichVu) soNhan.set(d.tenDichVu, (soNhan.get(d.tenDichVu) ?? 0) + 1)
  const tenCongTo = (d: DichVu) => bangQuanLy && (soNhan.get(d.tenDichVu) ?? 0) > 1 ? `${d.tenDichVu} #${d.id}` : d.tenDichVu
  const dangMoSua = (key: string) => dangSua.includes(key)
  const daLuu = congTos.filter((c) => c.dichVu.chiSoCuoi).length
  const coThayDoi = (dichVu: { chiSoCuoi?: string | null }, giaTri: string) => !dichVu.chiSoCuoi || Number(giaTri) !== Number(dichVu.chiSoCuoi)
  const ungVien = mobile && bangQuanLy ? congTos.filter(c => c.phong.id === phongMobile?.id) : congTos
  const sanSang = ungVien.filter(c => {
    const t = tinhCongTo(c.phong.id, c.dichVu)
    return !t.luuBiChan && (bangQuanLy ? coNhapMoi(c.phong.id, c.dichVu) : coThayDoi(c.dichVu, t.giaTri) || (!kyDaChot && !!pendingPhotos[t.key]))
  })
  const dangXuLy = luuLoat || dangLuu !== null || dangNenAnh > 0
  const coTheXongPhong = (phong: Phong, keys: Set<string>) => phong.dichVu.every(d => keys.has(khoa(phong.id, d.id))
    || (!!d.chiSoCuoi && !coNhapMoi(phong.id, d)))

  // Dừng ở lỗi đầu tiên; chỉ bỏ nháp của công tơ có phản hồi xác nhận.
  async function luuTatCa(ds = sanSang, xacNhan = false) {
    if (!ds.length || luuLoat || dangLuu !== null || soAnhDangNen.current > 0 || khoaLuu.current || chiSoBiKhoa) return
    khoaLuu.current = true
    setLuuLoat(true)
    if (bangQuanLy) setTienDoLuu({ xong: 0, tong: ds.length })
    const daXong = new Set<string>()
    try {
      if (bangQuanLy && mobile && phongMobile) setPhongMobileId(phongMobile.id)
      for (const c of ds) {
        if (!(await luuChiSo(c.phong.id, c.dichVu.id, xacNhan, false))) break
        daXong.add(c.key)
        if (bangQuanLy) setTienDoLuu({ xong: daXong.size, tong: ds.length })
      }
      if (xacNhan && daXong.size) setChiTiet(null)
      if (bangQuanLy && mobile && phongMobile && daXong.size === ds.length && coTheXongPhong(phongMobile, daXong)) {
        const i = hang.findIndex(ph => ph.id === phongMobile.id)
        const tiep = [...hang.slice(i + 1), ...hang.slice(0, i)].find(conThieu)
        if (tiep) chuyenPhong(tiep.id)
      }
    } finally {
      khoaLuu.current = false
      setLuuLoat(false)
    }
  }

  function tinhCongTo(phongId: number, dichVu: ThongTinGhiChiSo['phong'][number]['dichVu'][number]) {
    const key = khoa(phongId, dichVu.id)
    const giaTri = pendingValues[key] ?? ''
    const coThayCongTo = pendingReplacementFlags[key] ?? dichVu.coThayCongTo
    const chiSoThayCongTo = pendingReplacementReadings[key] ?? {
      chiSoCuoiCongToCu: dichVu.chiSoCuoiCongToCu ?? '',
      chiSoDauCongToMoi: dichVu.chiSoDauCongToMoi ?? '',
    }
    const thongBaoChiSo = thongBaoChiSoLui(giaTri, dichVu.chiSoDau, coThayCongTo)
    const mucTieuThu = thongBaoChiSo ? '' : tinhMucTieuThu(
      giaTri,
      dichVu.chiSoDau,
      coThayCongTo ? chiSoThayCongTo.chiSoCuoiCongToCu : undefined,
      coThayCongTo ? chiSoThayCongTo.chiSoDauCongToMoi : undefined,
    )
    const canhBaoTieuThu = thongBaoChiSo ? null : taoCanhBaoTieuThu(mucTieuThu, dichVu)
    const thieuThayCongTo = coThayCongTo && (!chiSoThayCongTo.chiSoCuoiCongToCu || !chiSoThayCongTo.chiSoDauCongToMoi)
    const loiNhap = thongBaoChiSo || (bangQuanLy && thieuThayCongTo ? 'Cần đủ hai chỉ số của công tơ cũ và mới.' : '')
    const luuBiChan = chiSoBiKhoa || (kyDaChot && !lyDoSua.trim()) || dangLuu !== null || !giaTri || thieuThayCongTo || !!loiNhap || !!canhBaoTieuThu
    const lyDoChanLuu = chiSoBiKhoa
      ? 'Tháng này đã chốt, không thể sửa chỉ số.'
      : kyDaChot && !lyDoSua.trim()
        ? 'Nhập lý do sửa tháng đã chốt trước khi lưu.'
        : thongBaoChiSo || (giaTri && thieuThayCongTo ? 'Cần đủ hai chỉ số của công tơ cũ và mới.' : canhBaoTieuThu ? 'Cần xem lại và xác nhận cảnh báo trước khi lưu.' : undefined)
    return { key, giaTri, coThayCongTo, chiSoThayCongTo, thongBaoChiSo, loiNhap, mucTieuThu, canhBaoTieuThu, luuBiChan, lyDoChanLuu }
  }

  // Ô ngay dưới, cùng cột (cùng dịch vụ), theo thứ tự hàng trên màn hình.
  function oXuongDuoi(phongId: number, dichVuId: number) {
    const ds = bangQuanLy ? hangHien : hang
    const i = ds.findIndex((ph) => ph.id === phongId)
    const tiep = ds.slice(i + 1).find((ph) => ph.dichVu.some((d) => d.id === dichVuId))
    return tiep ? khoa(tiep.id, dichVuId) : null
  }

  function renderPhu(phong: ThongTinGhiChiSo['phong'][number], dichVu: ThongTinGhiChiSo['phong'][number]['dichVu'][number]) {
    const { key, giaTri, coThayCongTo, chiSoThayCongTo, canhBaoTieuThu, luuBiChan, lyDoChanLuu, thongBaoChiSo, loiNhap } = tinhCongTo(phong.id, dichVu)
    const chiDoc = chiSoBiKhoa || (bangQuanLy && dangXuLy)
    const anhDaChon = pendingPhotos[key]
    return (
      <div className="ghi-cong-to" key={key}>
        {!bangQuanLy && <div className="ghi-ten">
          <strong>{dichVu.tenDichVu} · phòng {phong.soPhong}</strong>
          <span className="t-meta">Tầng {phong.tang} · tháng trước {gonSo(dichVu.chiSoDau)} {dichVu.donVi}</span>
        </div>}
        {!bangQuanLy && <div className="ghi-hanh-dong">
          <label className="btn btn-secondary ghi-anh">
            <Icon name="camera" />
            Chụp ảnh
            <input
              name={`anhCongTo-${phong.id}-${dichVu.id}`}
              type="file"
              accept="image/*"
              capture="environment"
              disabled={kyDaChot}
              onChange={(event) => { void chonAnhCongTo(key, event.target.files?.[0] ?? null) }}
            />
          </label>
          <Button
            variant="secondary"
            data-save-key={key}
            blocked={luuBiChan}
            aria-describedby={luuBiChan && lyDoChanLuu ? `ly-do-luu-${key}` : undefined}
            onClick={() => void luuChiSo(phong.id, dichVu.id)}
          >
            {dangLuu === key ? 'Đang lưu…' : 'Lưu'}
          </Button>
        </div>}
        <div className="ghi-them">
          <label className="ghi-thay">
            <input
              name={`coThayCongTo-${phong.id}-${dichVu.id}`}
              type="checkbox"
              checked={coThayCongTo}
              disabled={chiDoc}
              onChange={(event) => {
                const checked = event.target.checked
                setPendingReplacementFlags((current) => ({ ...current, [key]: checked }))
              }}
            />
            <span>Công tơ đã thay</span>
          </label>
          {anhDaChon ? <span>Đã chọn ảnh: {anhDaChon.name}</span> : null}
          {(bangQuanLy ? loiNhap : thongBaoChiSo) ? <span role="alert" className="ghi-m-loi">{bangQuanLy ? loiNhap : thongBaoChiSo}</span> : null}
          {!bangQuanLy && luuBiChan && lyDoChanLuu && !thongBaoChiSo ? <span id={`ly-do-luu-${key}`}>{lyDoChanLuu}</span> : null}
          {bangQuanLy && loiLuu[key] && <p className="ghi-m-loi" role="alert">{loiLuu[key]}</p>}
        </div>
        {coThayCongTo ? (
          <div className="ghi-thay-so">
            <label style={styleNhanTruong}>
              <span>Chỉ số cuối công tơ cũ</span>
              <input
                name={`chiSoCuoiCongToCu-${phong.id}-${dichVu.id}`}
                type="number"
                inputMode="decimal"
                step="0.01"
                value={chiSoThayCongTo.chiSoCuoiCongToCu}
                disabled={chiDoc}
                style={styleSoDo}
                onChange={(event) => {
                  const value = event.target.value
                  setPendingReplacementReadings((current) => ({ ...current, [key]: { ...chiSoThayCongTo, chiSoCuoiCongToCu: value } }))
                }}
              />
            </label>
            <label style={styleNhanTruong}>
              <span>Chỉ số đầu công tơ mới</span>
              <input
                name={`chiSoDauCongToMoi-${phong.id}-${dichVu.id}`}
                type="number"
                inputMode="decimal"
                step="0.01"
                value={chiSoThayCongTo.chiSoDauCongToMoi}
                disabled={chiDoc}
                style={styleSoDo}
                onChange={(event) => {
                  const value = event.target.value
                  setPendingReplacementReadings((current) => ({ ...current, [key]: { ...chiSoThayCongTo, chiSoDauCongToMoi: value } }))
                }}
              />
            </label>
          </div>
        ) : null}
        {canhBaoTieuThu ? (
          <div className="banner banner-warning" role="alert" style={{ gridColumn: '1 / -1' }}>
            <Icon name="alert" />
            <div style={{ display: 'grid', gap: 8, minWidth: 0 }}>
              <div>{canhBaoTieuThu.thongBao}</div>
              <Button
                variant="secondary"
                data-confirm-warning-key={key}
                blocked={bangQuanLy ? chiDoc || !giaTri || !!loiNhap : dangLuu === key || chiSoBiKhoa}
                blockedReason={chiSoBiKhoa ? 'Tháng này đã chốt, không thể xác nhận lại chỉ số.' : undefined}
                style={{ justifySelf: 'start' }}
                onClick={() => bangQuanLy ? void luuTatCa([{ phong, dichVu, key }], true) : void luuChiSo(phong.id, dichVu.id, true)}
              >
                {dangLuu === key ? 'Đang lưu…' : 'Xác nhận và lưu'}
              </Button>
            </div>
          </div>
        ) : null}
      </div>
    )
  }

  const duDeSangPhong = bangQuanLy && mobile && phongMobile && sanSang.length > 0 && coTheXongPhong(phongMobile, new Set(sanSang.map(c => c.key)))
  const nutLuu = (
    <Button variant="primary" data-save-all blocked={!sanSang.length || dangXuLy} aria-describedby={bangQuanLy ? 'ghi-tien-do-luu' : undefined}
      blockedReason={!bangQuanLy && !sanSang.length ? 'Chưa có chỉ số mới nào để lưu.' : undefined} onClick={() => void luuTatCa()}>
      {dangNenAnh > 0 && bangQuanLy ? 'Đang chuẩn bị ảnh…' : luuLoat && tienDoLuu ? `Đang lưu ${tienDoLuu.xong}/${tienDoLuu.tong}…`
        : dangLuu !== null || luuLoat ? 'Đang lưu…' : duDeSangPhong && hangThieu.some(ph => ph.id !== phongMobile.id) ? 'Lưu & sang phòng sau'
          : sanSang.length ? `Lưu ${sanSang.length} chỉ số` : 'Lưu chỉ số'}
    </Button>
  )

  function oNhap(phong: ThongTinGhiChiSo['phong'][number], dichVu: ThongTinGhiChiSo['phong'][number]['dichVu'][number], t: ReturnType<typeof tinhCongTo>) {
    const { key, giaTri, thongBaoChiSo } = t
    const thieu = !dichVu.chiSoCuoi && !giaTri
    const loiCongTo = bangQuanLy && (t.loiNhap || loiLuu[key] || loiAnh[key] || t.canhBaoTieuThu)
    return (
      <input
        ref={(element) => { inputRefs.current[key] = element }}
        id={`cong-to-${phong.id}-${dichVu.id}`}
        className={`ghi-o-so${thieu ? ' thieu' : ''}${bangQuanLy && coNhapMoi(phong.id, dichVu) ? ' ghi-nhap' : ''}`}
        name={`chiSoCuoi-${phong.id}-${dichVu.id}`}
        type="number"
        inputMode={bangQuanLy && mobile ? 'decimal' : 'numeric'}
        step="0.01"
        placeholder="chưa ghi"
        value={giaTri}
        disabled={chiSoBiKhoa}
        readOnly={bangQuanLy && luuLoat}
        aria-label={`Chỉ số mới ${tenCongTo(dichVu).toLocaleLowerCase('vi-VN')} phòng ${phong.soPhong}`}
        aria-invalid={!!loiCongTo || Boolean(thongBaoChiSo) || thieu || undefined}
        aria-describedby={loiCongTo ? `ghi-loi-${key}` : undefined}
        onChange={(event) => {
          const value = event.target.value
          setPendingValues((current) => ({ ...current, [key]: value }))
        }}
        onKeyDown={(event) => {
          if (event.key !== 'Enter' || (bangQuanLy && mobile)) return
          event.preventDefault()
          const xuong = oXuongDuoi(phong.id, dichVu.id)
          if (xuong) inputRefs.current[xuong]?.focus()
          if (!bangQuanLy && !t.luuBiChan && coThayDoi(dichVu, giaTri)) void luuChiSo(phong.id, dichVu.id, false, false)
        }}
      />
    )
  }

  const tongTheoDichVu = cotDichVu.map(([id]) => hang.reduce((tong, phong) => {
    const dv = phong.dichVu.find((d) => maCot(d) === id)
    const muc = dv ? Number(tinhCongTo(phong.id, dv).mucTieuThu || dv.mucTieuThu || 0) : 0
    return tong + (Number.isFinite(muc) ? muc : 0)
  }, 0))
  const soPhongDaGhi = hang.filter((ph) => ph.dichVu.every((d) => d.chiSoCuoi)).length

  const chuaLuu = (ds: CongTo[]) => ds.filter(c => coNhapMoi(c.phong.id, c.dichVu)).length
  const viTriMobile = danhSachMobile.findIndex(ph => ph.id === phongMobile?.id)
  const nhanCongTo = (ph: Phong, d: DichVu) => `công tơ ${tenCongTo(d).toLocaleLowerCase('vi-VN')}, phòng ${ph.soPhong}`
  const loiCongTo = (t: ReturnType<typeof tinhCongTo>) => {
    const message = [t.loiNhap, loiLuu[t.key], loiAnh[t.key], t.canhBaoTieuThu && 'Tiêu thụ bất thường. Mở chi tiết để xác nhận.'].filter(Boolean).join(' ')
    return message && <p className="ghi-m-loi" id={`ghi-loi-${t.key}`} role="alert">{message}</p>
  }
  const nutChiTiet = (phong: Phong, dichVu: DichVu) => (!chiSoBiKhoa || dichVu.coThayCongTo) && <Button variant="text" size="sm"
    className="ghi-ct-nut" aria-label={`Chi tiết ${nhanCongTo(phong, dichVu)}`} aria-haspopup="dialog" blocked={dangXuLy}
    onClick={e => { nutMoChiTiet.current = e.currentTarget; setChiTiet({ phong, dichVu, key: khoa(phong.id, dichVu.id) }) }}>Chi tiết</Button>
  const anhTaiCho = (ph: Phong, d: DichVu, key: string) => <AnhCongToTaiCho token={token} nhan={nhanCongTo(ph, d)}
    tep={pendingPhotos[key]} anhId={d.anhCongToId} chiDoc={chiSoBiKhoa} tamChan={dangXuLy} chon={tep => void chonAnhCongTo(key, tep)} />
  const trangThaiPhong = (ph: Phong) => {
    const thieu = ph.dichVu.filter(d => !d.chiSoCuoi && !pendingValues[khoa(ph.id, d.id)]?.trim()).length
    return thieu ? <StatusTag tone="urgent">Thiếu {thieu} công tơ</StatusTag>
      : ph.dichVu.some(d => coNhapMoi(ph.id, d)) ? <StatusTag tone="waiting">Chưa lưu</StatusTag> : <StatusTag tone="done">Đã ghi</StatusTag>
  }
  const chonLoc = (thieu: boolean) => {
    setChiXemThieu(thieu)
    if (thieu && phongMobile && !conThieu(phongMobile)) setPhongMobileId(null)
  }
  const chiTietMoi = chiTiet && timDichVu(duLieu, chiTiet.phong.id, chiTiet.dichVu.id)
  const thongKeLuu = !tienDoLuu || tienDoLuu.xong === tienDoLuu.tong ? null
    : `${luuLoat ? 'Đang lưu' : 'Đã lưu'} ${tienDoLuu.xong}/${tienDoLuu.tong} chỉ số trong lượt này. `
  const demNhap = (ds: CongTo[]) => {
    const n = chuaLuu(ds)
    return n > 0 ? `${n} chỉ số chưa lưu` : 'Chưa có thay đổi để lưu'
  }

  return (
    <section className={`ghi-cs${bangQuanLy ? ` ghi-ql${mobile ? ' ghi-ql-mobile' : ''}` : ''}`} aria-labelledby="meter-title" data-testid="meter-screen" data-layout-variant={mobile ? 'mobile' : 'desktop'}>
      {!anNutChot ? (
        <header className="ghi-cs-dau">
          <p className="t-meta" style={{ margin: 0 }}>{nhanToaNha} · {nhanKy}</p>
          <div className="ghi-loc">
            <BuildingSelect buildings={danhSachToaNha} value={toaNhaId} onChange={setToaNhaId} />
            {danhSachKy.length > 1 ? (
              <label style={styleNhanTruong}>
                <span>Tháng tính tiền</span>
                <select value={kyId ?? ''} onChange={(event) => setKyId(Number(event.target.value))} disabled={dangTaiChiSo} style={styleSelect}>
                  {danhSachKy.map((ky) => <option key={ky.id} value={ky.id}>{ky.thang}/{ky.nam}</option>)}
                </select>
              </label>
            ) : null}
          </div>
        </header>
      ) : null}

      {dangTaiKy || dangTaiChiSo ? <p style={styleThongBao}>Đang tải dữ liệu chỉ số…</p> : null}
      {loi ? <p className="banner banner-danger" role="alert" style={{ margin: 0 }}>{loi}</p> : null}
      {kyDaChot && vaiTro === 'CHU' ? <Field title="Lý do sửa chỉ số tháng đã chốt (bắt buộc)"><textarea style={fieldStyle} value={lyDoSua} onChange={(event) => setLyDoSua(event.target.value)} /><span>Thay đổi được ghi nhật ký. Hoá đơn đã phát hành giữ nguyên số liệu.</span></Field> : null}

      {!duLieu ? null : phongs.length === 0 ? (
        <EmptyState kind="first" title="Không có phòng đủ điều kiện để ghi." body="Toà này hiện chưa có phòng có dữ liệu công tơ trong tháng đã chọn." />
      ) : (
        <section className="ghi-nhom" aria-labelledby="meter-title">
          <div className="spread ghi-nhom-dau">
            <div>
              <h2 id="meter-title" className={bangQuanLy && mobile ? 'sr-only' : 'h2'} style={{ margin: 0, display: bangQuanLy ? 'block' : 'inline' }}>Ghi chỉ số{kyDangChon ? ` tháng ${kyDangChon.thang}` : ''}</h2>{' '}
              <span className="t-meta">{bangQuanLy ? <><b>Đã lưu {daLuu}/{congTos.length} chỉ số</b> · {hangThieu.length ? `Còn ${hangThieu.length} phòng` : 'Đã đủ'}</> : `đã ghi ${daLuu}/${congTos.length} công tơ · theo bảng chỉ số · phòng thiếu xếp lên đầu`}</span>
              {bangQuanLy && <progress className="ghi-tien-do" aria-label="Tiến độ ghi chỉ số" value={daLuu} max={congTos.length || 1} />}
              {bangQuanLy && !mobile && !chiSoBiKhoa && <p className="t-meta" role="status" id="ghi-tien-do-luu">{thongKeLuu}{demNhap(congTos)}</p>}
            </div>
            {bangQuanLy ? <div className="ghi-cong-cu">
              <div className="ghi-bo-loc" role="group" aria-label="Lọc phòng">
                <Button variant="secondary" size="sm" blocked={dangXuLy} aria-pressed={!chiXemThieu} onClick={() => chonLoc(false)}>Tất cả · {hang.length}</Button>
                <Button variant="secondary" size="sm" blocked={dangXuLy} aria-pressed={chiXemThieu} onClick={() => chonLoc(true)}>Còn thiếu · {hangThieu.length}</Button>
              </div>
              {!chiSoBiKhoa && <Button variant="secondary" size="sm" blocked={dangXuLy || !hangThieu.length} onClick={denOThieu}>Đến ô thiếu</Button>}
              {!mobile && !chiSoBiKhoa && nutLuu}
            </div> : anNutChot ? (nutChinhSlot ? createPortal(nutLuu, nutChinhSlot) : null) : nutLuu}
          </div>
          {bangQuanLy && chiSoBiKhoa && <p className="ghi-ky-khoa t-sm"><Icon name="lock" size="sm" /> Tháng này đã chốt, không thể sửa chỉ số.</p>}
          {bangQuanLy && mobile ? <>
            {phongMobile ? <>
              <section className="ghi-phong-mobile" aria-labelledby="ghi-phong-mobile-title" key={phongMobile.id}>
                <div className="spread">
                  <div><h3 className="h3" id="ghi-phong-mobile-title" ref={dauPhongMobile} tabIndex={-1}>Phòng {phongMobile.soPhong}</h3><span className="t-meta">Tầng {phongMobile.tang}</span></div>
                  {trangThaiPhong(phongMobile)}
                </div>
                {phongMobile.dichVu.map(d => {
                  const t = tinhCongTo(phongMobile.id, d)
                  return <div className="ghi-the-cong-to" key={d.id}>
                    <div className="spread"><strong>{tenCongTo(d)} <small>{d.donVi}</small></strong>{nutChiTiet(phongMobile, d)}</div>
                    <div className="spread t-sm"><span>Số cũ <b>{gonSo(d.chiSoDau)}</b></span><span data-dung={t.key}>Tiêu thụ <b>{!t.loiNhap && t.mucTieuThu ? gonSo(t.mucTieuThu) : '—'}</b></span></div>
                    <label className="t-meta" htmlFor={`cong-to-${t.key}`}>Số mới</label>
                    <div className="ghi-o-va-anh">{oNhap(phongMobile, d, t)}{anhTaiCho(phongMobile, d, t.key)}</div>
                    {loiCongTo(t)}
                  </div>
                })}
              </section>
              <nav className="ghi-dieu-huong" aria-label="Chuyển phòng ghi chỉ số">
                <Button variant="secondary" size="sm" blocked={dangXuLy || viTriMobile <= 0} onClick={() => chuyenPhong(danhSachMobile[viTriMobile - 1].id)}>Trước</Button>
                <span role="status" className="t-meta">{viTriMobile + 1}/{danhSachMobile.length} phòng</span>
                <Button variant="secondary" size="sm" blocked={dangXuLy || viTriMobile >= danhSachMobile.length - 1} onClick={() => chuyenPhong(danhSachMobile[viTriMobile + 1].id)}>Sau</Button>
              </nav>
            </> : <p className="ghi-ky-khoa t-sm">Không còn phòng thiếu chỉ số.</p>}
          </> : <>
          <div className="table-wrap">
            <table className="table ghi-bang" role="table">
              <thead>
                {bangQuanLy && <tr className="ghi-nhom-cot">
                  <th scope="col" rowSpan={2}>Phòng</th>
                  {cotDichVu.map(([id, d]) => <th scope="colgroup" key={id} colSpan={3}>{tenCongTo(d)} <span>· {d.donVi}</span></th>)}
                  <th scope="col" rowSpan={2}>Trạng thái</th>
                </tr>}
                <tr>
                  {!bangQuanLy && <th scope="col">Phòng</th>}
                  {cotDichVu.flatMap(([id, d]) => [
                    <th scope="col" className="num" key={`${id}-cu`}>{bangQuanLy ? 'Số cũ' : `${d.tenDichVu} cũ`}</th>,
                    <th scope="col" className="num" key={`${id}-moi`}>{bangQuanLy ? 'Số mới' : `${d.tenDichVu} mới`}</th>,
                    <th scope="col" className="num" key={`${id}-dung`}>{bangQuanLy ? 'Tiêu thụ' : `Dùng ${d.donVi}`}</th>,
                  ])}
                  {!bangQuanLy && <th scope="col">Trạng thái</th>}
                </tr>
              </thead>
              <tbody>
                {hangHien.flatMap((phong) => {
                  const tinh = phong.dichVu.map((dichVu) => ({ dichVu, ...tinhCongTo(phong.id, dichVu) }))
                  const soThieu = tinh.filter((t) => !t.dichVu.chiSoCuoi && !t.giaTri).length
                  const chuaLuu = tinh.filter(t => (t.giaTri && coThayDoi(t.dichVu, t.giaTri)) || !!pendingPhotos[t.key]).length
                  const tang = tinh.find((t) => t.canhBaoTieuThu)
                  const moRong = !bangQuanLy && tinh.some((t) => dangMoSua(t.key) || t.canhBaoTieuThu || t.thongBaoChiSo || t.coThayCongTo)
                  const trangThai = soThieu > 0 ? <StatusTag tone="urgent">Thiếu {soThieu} công tơ</StatusTag>
                    : chuaLuu > 0 ? <StatusTag tone="waiting">Chưa lưu</StatusTag>
                      : tang?.canhBaoTieuThu ? <StatusTag tone="waiting">{tang.dichVu.tenDichVu.toLocaleLowerCase('vi-VN')} tăng {Math.round((Number(tang.canhBaoTieuThu.gapLan) - 1) * 100)}%</StatusTag>
                        : <StatusTag tone="done">Đã ghi</StatusTag>
                  return [
                    <tr key={phong.id} className="ghi-phong" data-thieu={soThieu > 0 || undefined}>
                      <th scope="row">{phong.soPhong}{bangQuanLy && <small className="ghi-tang">Tầng {phong.tang}</small>}</th>
                      {cotDichVu.flatMap(([id]) => {
                        const t = tinh.find(x => maCot(x.dichVu) === id)
                        if (!t) return [<td className="num ghi-so-cu" key={`${id}-cu`}>—</td>, <td key={`${id}-moi`} />, <td className="num" key={`${id}-dung`} />]
                        const dung = bangQuanLy && t.loiNhap ? '' : t.mucTieuThu || t.dichVu.mucTieuThu || ''
                        return [
                          <td className="num ghi-so-cu" key={`${id}-cu`}>{gonSo(t.dichVu.chiSoDau)}</td>,
                          <td className="num ghi-so-moi" key={`${id}-moi`}>
                            <div className="ghi-o-va-anh">{oNhap(phong, t.dichVu, t)}{bangQuanLy && anhTaiCho(phong, t.dichVu, t.key)}</div>
                            {bangQuanLy && <div className="ghi-chi-tiet-o">{nutChiTiet(phong, t.dichVu)}{loiCongTo(t)}</div>}
                          </td>,
                          <td className="num ghi-so-dung" key={`${id}-dung`} data-dung={t.key}>{dung ? gonSo(dung) : bangQuanLy ? '—' : ''}</td>,
                        ]
                      })}
                      <td className="ghi-trang-thai">
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                          {bangQuanLy ? trangThaiPhong(phong) : trangThai}
                          {!bangQuanLy && <Button
                            variant="text"
                            size="sm"
                            aria-expanded={moRong}
                            aria-label={`Ảnh và thay công tơ phòng ${phong.soPhong}`}
                            onClick={() => setDangSua((current) => (moRong ? current.filter((k) => !phong.dichVu.some((d) => khoa(phong.id, d.id) === k)) : [...current, ...phong.dichVu.map((d) => khoa(phong.id, d.id))]))}
                          >
                            <Icon name="camera" />
                          </Button>}
                        </span>
                      </td>
                    </tr>,
                    ...(moRong ? [<tr key={`phu-${phong.id}`}><td colSpan={cotDichVu.length * 3 + 2}>{phong.dichVu.map((dichVu) => renderPhu(phong, dichVu))}</td></tr>] : []),
                  ]
                })}
              </tbody>
              <tfoot>
                <HangTong
                  o={['Cộng ' + soPhongDaGhi + ' phòng đã ghi', ...cotDichVu.flatMap(([, d], i) => ['', '', `${gonSo(String(tongTheoDichVu[i]))} ${d.donVi}`]), '']}
                  canhPhai={cotDichVu.flatMap((_, i) => [i * 3 + 1, i * 3 + 2, i * 3 + 3])}
                />
              </tfoot>
            </table>
          </div>
          {bangQuanLy && !hangHien.length && <p className="ghi-ky-khoa t-sm">Không còn phòng thiếu chỉ số.</p>}
          <p className="t-meta ghi-phim-tat" style={{ margin: 0 }}>{!bangQuanLy && <><kbd className="search-kbd">Tab</kbd> sang ô kế · </>}<kbd className="search-kbd">Enter</kbd> xuống ô cùng dịch vụ</p>
          </>}
        </section>
      )}

      {bangQuanLy && mobile && phongMobile && !chiSoBiKhoa && <footer className="ghi-luu-mobile">
        <p className="t-meta" role="status" id="ghi-tien-do-luu">{thongKeLuu}{demNhap(ungVien)}</p>{nutLuu}
      </footer>}
      {chiTiet && chiTietMoi && <dialog ref={hopChiTiet} className="ghi-xem-anh ghi-hop-chi-tiet" aria-labelledby="ghi-ct-title"
        onCancel={e => { e.preventDefault(); if (!khoaLuu.current) setChiTiet(null) }}
        onKeyDown={e => { if (e.key === 'Escape') { e.preventDefault(); if (!khoaLuu.current) setChiTiet(null) } }}>
        <div className="spread"><h3 className="h3" id="ghi-ct-title">Chi tiết {nhanCongTo(chiTiet.phong, chiTietMoi)}</h3>
          <Button variant="secondary" size="sm" blocked={luuLoat} onClick={() => setChiTiet(null)}>Đóng</Button></div>
        <p className="t-meta">Số cũ {gonSo(chiTietMoi.chiSoDau)} · Số mới {tinhCongTo(chiTiet.phong.id, chiTietMoi).giaTri || '—'} {chiTietMoi.donVi}</p>
        {renderPhu(chiTiet.phong, chiTietMoi)}
        {!chiSoBiKhoa && <label className="btn btn-secondary ghi-anh"><Icon name="camera" size="sm" /> Tải ảnh công tơ
          <input type="file" name={`taiAnhCongTo-${chiTiet.key}`} accept="image/*" disabled={dangXuLy}
            onChange={e => { void chonAnhCongTo(chiTiet.key, e.target.files?.[0] ?? null); e.target.value = '' }} />
        </label>}
        {loiAnh[chiTiet.key] && <p className="ghi-m-loi" role="alert">{loiAnh[chiTiet.key]}</p>}
      </dialog>}

      {kyDangChon && !anNutChot ? (
        <section aria-labelledby="meter-close-title" className="ghi-nhom">
          <div className="spread">
            <h3 id="meter-close-title" className="h3" style={{ margin: 0 }}>Khoá chỉ số</h3>
            <Button
              variant="secondary"
              data-close-period
              blocked={dangChotKy || kyDaChot}
              blockedReason={kyDaChot ? 'Tháng này đã chốt, không thể ghi thêm chỉ số.' : undefined}
              onClick={() => void chotKyDangChon()}
            >
              {dangChotKy ? 'Đang chốt…' : 'Khoá chỉ số'}
            </Button>
          </div>
          {dangTaiPhongChuaGhiChiSo ? (
            <p style={styleThongBao}>Đang tải phòng còn thiếu…</p>
          ) : danhSachPhongChuaGhiChiSo.length > 0 ? (
            <div style={{ display: 'grid', gap: 'var(--ma-space-1)' }}>
              <p style={styleThongBao}>Phòng còn thiếu</p>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--ma-space-2)' }}>
                {danhSachPhongChuaGhiChiSo.map((phong) => (
                  <Button key={phong.id} variant="text" size="sm" data-missing-room-key={phong.id} onClick={() => focusPhong(phong.id)}>
                    Phòng {phong.soPhong} tầng {phong.tang}
                  </Button>
                ))}
              </div>
            </div>
          ) : (
            <p style={styleThongBao}>Không còn phòng nào thiếu chỉ số.</p>
          )}
        </section>
      ) : null}
    </section>
  )
}

function docToaNhaIdTuUrl(): number | null {
  if (typeof window === 'undefined') return null
  const value = new URLSearchParams(window.location.search).get('toaNhaId')
  if (!value || !/^\d+$/.test(value)) return null
  const parsed = Number(value)
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : null
}

function khoa(phongId: number, dichVuId: number) {
  return `${phongId}-${dichVuId}`
}

function khacChiSo(nhap: string, daLuu?: string | null) {
  const a = nhap.trim()
  return a !== (daLuu ?? '') && (a === '' || daLuu == null || daLuu === '' || Number(a) !== Number(daLuu))
}

function chuanHoaLoi(reason: unknown, fallback: string) {
  if (reason instanceof ApiError) {
    return reason.message
  }
  return reason instanceof Error ? reason.message : fallback
}

function taoGiaTriBanDau(duLieu: ThongTinGhiChiSo | null): PendingValues {
  const ketQua: PendingValues = {}
  duLieu?.phong.forEach((phong) => {
    phong.dichVu.forEach((dichVu) => {
      ketQua[khoa(phong.id, dichVu.id)] = dichVu.chiSoCuoi ? String(Number(dichVu.chiSoCuoi)) : ''
    })
  })
  return ketQua
}

function taoTrangThaiThayCongToBanDau(duLieu: ThongTinGhiChiSo | null): PendingReplacementFlags {
  const ketQua: PendingReplacementFlags = {}
  duLieu?.phong.forEach((phong) => {
    phong.dichVu.forEach((dichVu) => {
      ketQua[khoa(phong.id, dichVu.id)] = dichVu.coThayCongTo
    })
  })
  return ketQua
}

function taoChiSoThayCongToBanDau(duLieu: ThongTinGhiChiSo | null): PendingReplacementReadings {
  const ketQua: PendingReplacementReadings = {}
  duLieu?.phong.forEach((phong) => {
    phong.dichVu.forEach((dichVu) => {
      ketQua[khoa(phong.id, dichVu.id)] = {
        chiSoCuoiCongToCu: dichVu.chiSoCuoiCongToCu ?? '',
        chiSoDauCongToMoi: dichVu.chiSoDauCongToMoi ?? '',
      }
    })
  })
  return ketQua
}

function tinhMucTieuThu(
  chiSoCuoi: string,
  chiSoDau: string,
  chiSoCuoiCongToCu?: string,
  chiSoDauCongToMoi?: string,
) {
  if (!chiSoCuoi) return ''
  const soCuoi = Number(chiSoCuoi)
  const soDau = Number(chiSoDau)
  if (Number.isNaN(soCuoi) || Number.isNaN(soDau)) return ''
  if (chiSoCuoiCongToCu !== undefined || chiSoDauCongToMoi !== undefined) {
    const soCuoiCongToCu = Number(chiSoCuoiCongToCu)
    const soDauCongToMoi = Number(chiSoDauCongToMoi)
    if (!chiSoCuoiCongToCu || !chiSoDauCongToMoi || Number.isNaN(soCuoiCongToCu) || Number.isNaN(soDauCongToMoi)) return ''
    return ((soCuoiCongToCu - soDau) + (soCuoi - soDauCongToMoi)).toFixed(2)
  }
  return (soCuoi - soDau).toFixed(2)
}

function thongBaoChiSoLui(chiSoCuoi: string, chiSoDau: string, coThayCongTo: boolean) {
  if (!chiSoCuoi || coThayCongTo) return ''
  const soCuoi = Number(chiSoCuoi)
  const soDau = Number(chiSoDau)
  if (Number.isNaN(soCuoi) || Number.isNaN(soDau) || soCuoi >= soDau) return ''
  return `Chỉ số mới không được nhỏ hơn chỉ số cũ (${chiSoDau}). Nếu vừa thay công tơ, hãy chọn 'Thay công tơ'.`
}

function taoCanhBaoTieuThu(
  mucTieuThu: string,
  dichVu: ThongTinGhiChiSo['phong'][number]['dichVu'][number],
) {
  const thongTinCanhBao = dichVu.thongTinCanhBaoTieuThu
  if (!thongTinCanhBao || (dichVu.daXacNhanCanhBao && dichVu.mucTieuThu === mucTieuThu)) return null

  const mucTieuThuKyNay = Number(mucTieuThu)
  const trungBinhBaKyTruoc = Number(thongTinCanhBao.trungBinhBaKyTruoc)
  const nguongCanhBao = Number(thongTinCanhBao.nguongCanhBao)
  if (!mucTieuThu || Number.isNaN(mucTieuThuKyNay) || Number.isNaN(trungBinhBaKyTruoc) || Number.isNaN(nguongCanhBao)
    || trungBinhBaKyTruoc <= 0 || mucTieuThuKyNay <= trungBinhBaKyTruoc * nguongCanhBao) {
    return null
  }

  const gapTrungBinh = (mucTieuThuKyNay / trungBinhBaKyTruoc).toFixed(2)
  return {
    gapLan: gapTrungBinh,
    thongBao: `Mức tiêu thụ tháng này là ${mucTieuThu}, trung bình ba tháng trước là ${thongTinCanhBao.trungBinhBaKyTruoc}, gấp ${gapTrungBinh} lần.`,
  }
}

// Công tơ chưa ghi kế tiếp sau công tơ hiện tại (vòng lại đầu danh sách); null khi không còn công tơ nào khác chưa ghi.
function timCongToTiepTheo(phongs: ThongTinGhiChiSo['phong'], phongId: number, dichVuId: number) {
  const danhSach = phongs.flatMap((phong) => phong.dichVu.map((dichVu) => ({ phong, dichVu })))
  const viTri = danhSach.findIndex((muc) => muc.phong.id === phongId && muc.dichVu.id === dichVuId)
  const conThieu = (muc: (typeof danhSach)[number]) => !muc.dichVu.chiSoCuoi && !(muc.phong.id === phongId && muc.dichVu.id === dichVuId)
  return danhSach.slice(viTri + 1).find(conThieu) ?? danhSach.slice(0, Math.max(viTri, 0)).find(conThieu) ?? null
}

// "174.00" -> "174", "1.74" -> "1,7" (số kiểu Việt, bỏ đuôi 0 thừa)
function gonSo(giaTri: string, toiDa = 2) {
  const so = Number(giaTri)
  return Number.isNaN(so) ? giaTri : so.toLocaleString('vi-VN', { maximumFractionDigits: toiDa })
}

function timDichVu(duLieu: ThongTinGhiChiSo | null, phongId: number, dichVuId: number) {
  return duLieu?.phong.find((phong) => phong.id === phongId)?.dichVu.find((dichVu) => dichVu.id === dichVuId) ?? null
}

function capNhatDuLieu(
  duLieu: ThongTinGhiChiSo | null,
  phongId: number,
  dichVuId: number,
  ketQua: {
    chiSoDau: string
    chiSoCuoi: string
    mucTieuThu: string
    coThayCongTo: boolean
    chiSoCuoiCongToCu?: string | null
    chiSoDauCongToMoi?: string | null
    anhCongToId?: number | null
    canhBaoTieuThuBatThuong?: { coCanhBao: boolean } | null
  },
) {
  if (!duLieu) return duLieu
  return {
    ...duLieu,
    daGhi: duLieu.phong.filter((phong) => phong.dichVu.every((dichVu) => dichVu.chiSoCuoi || (phong.id === phongId && dichVu.id === dichVuId))).length,
    phong: duLieu.phong.map((phong) => ({
      ...phong,
      dichVu: phong.dichVu.map((dichVu) => (
        phong.id === phongId && dichVu.id === dichVuId
          ? {
              ...dichVu,
              chiSoDau: ketQua.chiSoDau,
              chiSoCuoi: ketQua.chiSoCuoi,
              mucTieuThu: ketQua.mucTieuThu,
              coThayCongTo: ketQua.coThayCongTo,
              chiSoCuoiCongToCu: ketQua.chiSoCuoiCongToCu ?? null,
              chiSoDauCongToMoi: ketQua.chiSoDauCongToMoi ?? null,
              anhCongToId: ketQua.anhCongToId ?? dichVu.anhCongToId ?? null,
              daXacNhanCanhBao: ketQua.canhBaoTieuThuBatThuong?.coCanhBao ?? dichVu.daXacNhanCanhBao,
            }
          : dichVu
      )),
    })),
  }
}

function boAnhDaChon(current: PendingPhotos, key: string): PendingPhotos {
  if (!(key in current)) return current
  const next = { ...current }
  delete next[key]
  return next
}
