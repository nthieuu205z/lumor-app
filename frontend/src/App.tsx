import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type MouseEvent } from 'react'
import { flushSync } from 'react-dom'
import {
  ApiError,
  SU_KIEN_TO_CHUC_BI_KHOA,
  fetchHealth,
  fetchPhien,
  fetchThongBao,
  nguoiDungTuPhien,
  type HealthStatus,
  type ThongTinMe,
  type ThongTinNguoiDung,
} from './api'
import { clearStoredToken, readStoredToken, storeToken } from './authSession'
import DanhMucToaNha from './DanhMucToaNha'
import DanhMucPhong from './DanhMucPhong'
import QuanLyLichHen from './QuanLyLichHen'
import GhiChiSo from './GhiChiSo'
import HoaDon from './HoaDon'
import LichSuHoaDon from './LichSuHoaDon'
import BieuDoTieuThu from './BieuDoTieuThu'
import HopDongNguoiThue from './HopDongNguoiThue'
import HopDongQuanLy from './HopDongQuanLy'
import HoaDonQuanLy from './HoaDonQuanLy'
import ThanhVien from './thanhVien/ThanhVien'
import ThanhToanTuDong from './ThanhToanTuDong'
import DonThanhToan from './DonThanhToan'
import NenTang from './nenTang/NenTang'
import { ViecCuaToi } from './ViecCuaToi'
import { ThoTongQuan } from './ThoTongQuan'
import { ThoCongViec } from './ThoCongViec'
import { ThoChiPhi } from './ThoChiPhi'
import { ThongBao } from './ThongBao'
import { LichSuSuaChua } from './LichSuSuaChua'
import { BangViecVanHanh } from './BangViecVanHanh'
import { ChuDashboard } from './ChuDashboard'
import { QuanLyDashboard } from './QuanLyDashboard'
import BaoCaoTongQuan from './BaoCaoTongQuan'
import CongNoBaoCao from './CongNoBaoCao'
import TieuThuBaoCao from './TieuThuBaoCao'
import ChiPhiBaoTriBaoCao from './ChiPhiBaoTriBaoCao'
import HoSoNguoiThue from './HoSoNguoiThue'
import HopDongThaoTac from './HopDongThaoTac'
import DichVuVaKy from './DichVuVaKy'
import QuanLySuaChua from './QuanLySuaChua'
import BaoHongKhach from './BaoHongKhach'
import ThuTien from './ThuTien'
import { AnToanVanHanh, CuTruVanHanh, NhatKyVanHanh } from './TuanThuVanHanh'
import { BlockedNotice } from './design/building/BlockedNotice'
import { Button } from './design/core/Button'
import { Toast } from './design/feedback/Toast'
import { ChonToa } from './design/shell/ChonToa'
import { NavPanel, type NavGroup, type NavItem } from './design/shell/NavPanel'
import { TabTrang } from './design/shell/TabTrang'
import { TopBar } from './design/shell/TopBar'
import { Icon } from './design/core/Icon'
import { layCauHinhDieuHuong, mucDangChon, timMucTheoDuongDan, type MucDieuHuong } from './roleNavigation'
import { docKy, thamSoKy } from './kyBaoCao'
import { TRANG_DAU, laVaiTro, nhomTabCua, timTuyen, type KetQuaTuyen, type KhoaTrang, type TrangProps, type VaiTro } from './dinhTuyen'
import { useSoDemDieuHuong } from './soDemDieuHuong'
import { matDoTheoVaiTro } from './matDo'
import CongKhaiKhung from './congKhai/CongKhaiKhung'
import TrangBanArdo from './congKhai/TrangBanArdo'
import TimPhong from './congKhai/TimPhong'
import ChiTietPhong from './congKhai/ChiTietPhong'
import { canToken, laTrangKhach, layTuyenCongKhai } from './congKhai/tuyen'
import { ManDangKy, ManDangNhap, ManDatLaiMatKhau, ManQuenMatKhau, ManXacThucEmail } from './taiKhoan/ManDangNhap'
import { ManBatDau, ManThamGia, type PhienMoi } from './taiKhoan/BatDau'
import { ManThietLap } from './taiKhoan/ThietLap'
import { ManToChucBiKhoa } from './taiKhoan/ToChucBiKhoa'
import { BoChuyenToChuc } from './taiKhoan/BoChuyenToChuc'
import { diemDenSauDangNhap, dungEmailLoiMoi, TIEP_TUC_LOI_MOI, xoaMaDaCat } from './taiKhoan/phien'
import ChuongThongBao from './ChuongThongBao'
import HomNay from './HomNay'
import ChuKyThang from './ChuKyThang'
import HoSoNguoiThue360 from './HoSoNguoiThue360'
import HoSoPhong360 from './HoSoPhong360'
import HoSoHopDong360 from './HoSoHopDong360'
import HoSoToa360 from './HoSoToa360'
import TaoHopDong from './TaoHopDong'
import TrangSuCo from './TrangSuCo'
import TimNhanh from './TimNhanh'
import TrangKhongCoQuyen from './TrangKhongCoQuyen'
import { ToaDangChonProvider, useToaDangChon } from './toaDangChon'

const styleTrang: CSSProperties = {
  minHeight: '100vh',
  background: 'var(--ma-bg-page)',
  color: 'var(--ma-text-primary)',
  fontFamily: 'var(--ma-font-ui)',
}

const styleKhungUngDungDesktop: CSSProperties = {
  ...styleTrang,
  display: 'grid',
  gridTemplateColumns: 'var(--ma-nav-width) minmax(0, 1fr)',
  gap: 'var(--ma-space-4)',
  padding: 'var(--ma-space-4)',
  overflowX: 'clip',
}

// Thu gọn: ghi đè biến độ rộng để cột lưới và sidebar cùng co về 72px mà không đổi giá trị inline.
const styleKhungUngDungThuGon = { ...styleKhungUngDungDesktop, '--ma-nav-width': 'var(--ma-nav-width-collapsed)' } as CSSProperties

const styleKhungUngDungMobile: CSSProperties = {
  ...styleTrang,
  display: 'grid',
  gridTemplateColumns: 'minmax(0, 1fr)',
  overflowX: 'clip',
}

const styleCotNoiDung: CSSProperties = {
  minWidth: 0,
  display: 'flex',
  flexDirection: 'column',
}

const styleCotNoiDungMobile: CSSProperties = {
  ...styleCotNoiDung,
  paddingBottom: 'calc(var(--ma-bottom-nav-height) + env(safe-area-inset-bottom, 0px) + var(--ma-space-4))',
}

const styleVungNoiDung: CSSProperties = {
  flex: 1,
  minWidth: 0,
  display: 'grid',
  alignContent: 'start',
}


function App() {
  const [health, setHealth] = useState<HealthStatus | null>(null)
  const [healthError, setHealthError] = useState<string | null>(null)
  const [dangTaiPhien, setDangTaiPhien] = useState(true)
  const [nguoiDung, setNguoiDung] = useState<ThongTinNguoiDung | null>(null)
  const [hoTenTaiKhoan, setHoTenTaiKhoan] = useState('')
  const [toChucBiKhoa, setToChucBiKhoa] = useState(false)
  const [token, setToken] = useState<string | null>(null)
  const [soThongBaoChuaDoc, setSoThongBaoChuaDoc] = useState<number | null>(null)
  const phienBanTaiThongBao = useRef(0)
  const [viTri, setViTri] = useState(() => layViTri())
  const duongDanHienTai = viTri.duongDan
  const duongDanDaDongBo = useRef(duongDanHienTai)
  const [laManHinhHep, setLaManHinhHep] = useState(() => kiemTraManHinhHep())
  const [laManHinhThuGon, setLaManHinhThuGon] = useState(() => kiemTraManHinhThuGon())

  // Phiên = token + /api/auth/me. nguoiDung = null khi đã đăng nhập nhưng chưa chọn tổ chức (đi /bat-dau).
  function ganPhien(tokenMoi: string, me: ThongTinMe) {
    setToken(tokenMoi)
    setHoTenTaiKhoan(me.taiKhoan.hoTen)
    setNguoiDung(nguoiDungTuPhien(me))
    setToChucBiKhoa(false)
  }

  /** Mọi lời gọi cấp token mới (đăng nhập, xác thực email, tạo tổ chức, nhập mã, nhận lời mời) đi qua đây. */
  async function vaoPhien(res: PhienMoi, den?: string) {
    const me = await fetchPhien(res.token)
    storeToken(res.token)
    ganPhien(res.token, me)
    // Email xác thực do API trả về; không lấy dấu hiệu lời mời từ một lần đăng ký khác.
    const tuXacThucLoiMoi = duongDanHienTai === '/xac-thuc-email' && dungEmailLoiMoi(me.taiKhoan.email)
    const dich = den ?? (tuXacThucLoiMoi ? TIEP_TUC_LOI_MOI : diemDenSauDangNhap(res.dangChon))
    if (dich !== TIEP_TUC_LOI_MOI) xoaMaDaCat()
    thayTheDuongDan(dich)
  }

  useEffect(() => {
    const khoa = () => setToChucBiKhoa(true)
    window.addEventListener(SU_KIEN_TO_CHUC_BI_KHOA, khoa)
    return () => window.removeEventListener(SU_KIEN_TO_CHUC_BI_KHOA, khoa)
  }, [])

  useEffect(() => {
    let mounted = true

    fetchHealth()
      .then((result) => {
        if (mounted) setHealth(result)
      })
      .catch((reason: unknown) => {
        if (mounted) {
          setHealthError(reason instanceof Error ? reason.message : 'Không thể kết nối tới máy chủ.')
        }
      })

    return () => {
      mounted = false
    }
  }, [])

  useEffect(() => {
    let mounted = true
    const storedToken = readStoredToken()

    if (!storedToken) {
      setDangTaiPhien(false)
      return () => {
        mounted = false
      }
    }

    fetchPhien(storedToken)
      .then((me) => {
        if (mounted) ganPhien(storedToken, me)
      })
      .catch((reason: unknown) => {
        if (mounted && reason instanceof ApiError && reason.status === 401) clearStoredToken()
      })
      .finally(() => {
        if (mounted) setDangTaiPhien(false)
      })

    return () => {
      mounted = false
    }
  }, [])

  useEffect(() => {
    if (typeof window === 'undefined') {
      return undefined
    }

    function dongBoDuongDan(event: PopStateEvent) {
      const noiBo = !event.isTrusted && event.state?.noiBo === true
      const quaBanPhim = !event.isTrusted && (noiBo ? event.state?.quaBanPhim === true : dangFocusBangBanPhim())
      const dongBo = () => {
        const viTriMoi = layViTri(quaBanPhim)
        duongDanDaDongBo.current = viTriMoi.duongDan
        setViTri(viTriMoi)
      }
      if (noiBo) return dongBo()
      // URL đã đổi ngoài hàng chờ; không đẩy lại những mục lịch sử đang chờ chụp.
      hangChoChuyenTrang.length = 0
      chuyenTrang(window.location.pathname, dongBo, quaBanPhim, duongDanDaDongBo.current)
    }

    window.addEventListener('popstate', dongBoDuongDan)
    return () => {
      window.removeEventListener('popstate', dongBoDuongDan)
    }
  }, [])

  useEffect(() => {
    const phienBan = phienBanTaiThongBao.current + 1
    phienBanTaiThongBao.current = phienBan
    const vaiTro = nguoiDung?.vaiTro
    if (!token || !vaiTro || !['CHU', 'QUAN_LY', 'THO', 'NGUOI_THUE'].includes(vaiTro)) {
      setSoThongBaoChuaDoc(null)
      return undefined
    }

    if (duongDanHienTai === '/thong-bao') {
      return undefined
    }

    let mounted = true
    void fetchThongBao(token)
      .then((hopThongBao) => {
        if (mounted && phienBanTaiThongBao.current === phienBan) {
          setSoThongBaoChuaDoc(hopThongBao.soChuaDoc)
        }
      })
      .catch(() => {
        if (mounted && phienBanTaiThongBao.current === phienBan) {
          setSoThongBaoChuaDoc(null)
        }
      })

    return () => {
      mounted = false
    }
  }, [duongDanHienTai, nguoiDung?.vaiTro, token])

  // Bảng định tuyến quyết định; đường dẫn cũ đã gộp thì thay thế (không thêm mục lịch sử) rồi đọc lại.
  // Landing và tìm phòng ai cũng xem được. Trang xác thực dành cho khách chuyển phiên có sẵn về app.
  const tuyenCongKhai = layTuyenCongKhai(duongDanHienTai)
  const ketQuaTuyen = nguoiDung && !tuyenCongKhai ? timTuyen(nguoiDung.vaiTro, viTri.duongDan, viTri.search) : null
  const toiChuyen = ketQuaTuyen?.loai === 'chuyen' ? ketQuaTuyen.toi : null
  useEffect(() => {
    if (toiChuyen) thayTheDuongDan(toiChuyen)
  }, [toiChuyen])

  // Có phiên: trang khách → trang đầu theo vai (chưa chọn tổ chức → /bat-dau); không có phiên mà vào trang cần đăng nhập → /dang-nhap
  // (chờ kiểm tra phiên xong để không đá nhầm người đã đăng nhập). /tham-gia tự lo việc cất mã rồi sang /dang-nhap.
  const trangDauTheoVai = nguoiDung && laVaiTro(nguoiDung.vaiTro) ? TRANG_DAU[nguoiDung.vaiTro] : null
  useEffect(() => {
    if (duongDanHienTai === '/kham-pha') thayTheDuongDan(`/tim-phong${viTri.search}`)
    else if (dangTaiPhien) return
    else if (token && laTrangKhach(tuyenCongKhai)) thayTheDuongDan(trangDauTheoVai ?? '/bat-dau')
    else if (token && !nguoiDung && !tuyenCongKhai) thayTheDuongDan('/bat-dau')
    else if (!token && (canToken(tuyenCongKhai) || !tuyenCongKhai)) thayTheDuongDan('/dang-nhap')
  }, [duongDanHienTai, viTri.search, token, nguoiDung, dangTaiPhien, tuyenCongKhai, trangDauTheoVai])

  useEffect(() => {
    if (typeof window === 'undefined') {
      return undefined
    }

    function dongBoKichThuoc() {
      setLaManHinhHep(kiemTraManHinhHep())
      setLaManHinhThuGon(kiemTraManHinhThuGon())
    }

    window.addEventListener('resize', dongBoKichThuoc)
    return () => {
      window.removeEventListener('resize', dongBoKichThuoc)
    }
  }, [])

  function handleLogout() {
    clearStoredToken()
    xoaMaDaCat()
    setToken(null)
    setNguoiDung(null)
    setHoTenTaiKhoan('')
    dieuHuongToi('/')
  }


  const onClick = chanLienKetNoiBo
  if (toChucBiKhoa && token) return <ManToChucBiKhoa token={token} onLogout={handleLogout} />

  const loai = tuyenCongKhai?.loai
  const vaoApp = token ? trangDauTheoVai ?? '/bat-dau' : null
  if (loai === 'tim-phong' || loai === 'phong') {
    const hopCat = new URLSearchParams(viTri.search).get('hopCat') || undefined
    return (
      <CongKhaiKhung key={hopCat} hopCat={hopCat} trangDau={vaoApp} duongDan={duongDanHienTai} onClick={onClick}>
        {tuyenCongKhai?.loai === 'phong' ? <ChiTietPhong id={tuyenCongKhai.id} /> : <TimPhong key={viTri.search} search={viTri.search} />}
      </CongKhaiKhung>
    )
  }
  if (loai === 'xac-thuc-email') return <ManXacThucEmail onClick={onClick} vaoPhien={vaoPhien} />
  // Người đã có phiên vào trang khách: render rỗng một nhịp trong lúc effect ở trên chuyển hướng.
  if (laTrangKhach(tuyenCongKhai) && token) return null
  if (loai === 'trang-ban') return <TrangBanArdo onClick={onClick} vaoApp={vaoApp} />
  if (loai === 'dang-nhap') return <ManDangNhap onClick={onClick} vaoPhien={vaoPhien} dangTaiPhien={dangTaiPhien} healthError={healthError} />
  if (loai === 'dang-ky') return <ManDangKy onClick={onClick} />
  if (loai === 'quen-mat-khau') return <ManQuenMatKhau onClick={onClick} />
  if (loai === 'dat-lai-mat-khau') return <ManDatLaiMatKhau onClick={onClick} />
  if (loai === 'tham-gia' || canToken(tuyenCongKhai)) {
    if (dangTaiPhien) return null
    if (loai === 'tham-gia') return <ManThamGia token={token} vaoApp={vaoApp} vaoPhien={vaoPhien} onLogout={handleLogout} onClick={onClick} />
    if (!token) return null
    if (loai === 'bat-dau') return <ManBatDau token={token} hoTen={hoTenTaiKhoan} vaoPhien={vaoPhien} onLogout={handleLogout} onClick={onClick} />
    return <ManThietLap token={token} mobile={laManHinhHep} dieuHuong={dieuHuongToi} onClick={onClick} />
  }
  if (!nguoiDung) return null

  if (!ketQuaTuyen || ketQuaTuyen.loai === 'chuyen') return null

  let searchToa = viTri.search
  if (ketQuaTuyen.loai === 'trang' && ketQuaTuyen.khoa === 'ho-so-toa') searchToa = ''
  if (ketQuaTuyen.loai === 'trang' && ketQuaTuyen.khoa === 'nguoi-thue') {
    // Back/Forward giữa nhóm không phải là điều hướng lại tới tòa trong link cũ.
    const thamSo = new URLSearchParams(searchToa)
    thamSo.delete('nhom')
    searchToa = thamSo.toString()
  }
  return (
    <ToaDangChonProvider token={token} vaiTro={nguoiDung.vaiTro} search={searchToa}>
      <KhungUngDung
        nguoiDung={nguoiDung}
        token={token}
        viTri={viTri}
        ketQuaTuyen={ketQuaTuyen}
        laManHinhHep={laManHinhHep}
        laManHinhThuGon={laManHinhThuGon}
        healthError={healthError}
        soThongBaoChuaDoc={soThongBaoChuaDoc}
        capNhatChuaDoc={setSoThongBaoChuaDoc}
        onLogout={handleLogout}
      />
    </ToaDangChonProvider>
  )
}

export default App

type KhungProps = {
  nguoiDung: ThongTinNguoiDung
  token: string | null
  viTri: ReturnType<typeof layViTri>
  ketQuaTuyen: Exclude<KetQuaTuyen, { loai: 'chuyen' }>
  laManHinhHep: boolean
  laManHinhThuGon: boolean
  healthError: string | null
  soThongBaoChuaDoc: number | null
  capNhatChuaDoc: (n: number) => void
  onLogout: () => void
}

const KHOA_GIAO_DIEN = 'ma.theme'

function NutGiaoDien() {
  const [toi, setToi] = useState(() => {
    try {
      const daLuu = localStorage.getItem(KHOA_GIAO_DIEN)
      if (daLuu === 'light' || daLuu === 'dark') return daLuu === 'dark'
    } catch { /* Storage có thể bị chặn. */ }
    return document.documentElement.dataset.theme === 'dark'
  })
  useLayoutEffect(() => { document.documentElement.dataset.theme = toi ? 'dark' : 'light' }, [toi])
  return <button type="button" className="icon-btn" aria-label="Giao diện tối" title="Giao diện tối" aria-pressed={toi} onClick={() => {
    setToi(!toi)
    try { localStorage.setItem(KHOA_GIAO_DIEN, toi ? 'light' : 'dark') } catch { /* Vẫn đổi giao diện trong phiên này. */ }
  }}>
    <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7">
      <circle cx="12" cy="12" r="9" /><path d="M12 3a9 9 0 0 1 0 18Z" fill="currentColor" />
    </svg>
  </button>
}

/** Khung sau đăng nhập: sidebar nhóm theo việc (hoặc bottom-nav cho Thợ/Khách), thanh trên, tab trang, nội dung. */
function KhungUngDung({ nguoiDung, token, viTri, ketQuaTuyen, laManHinhHep, laManHinhThuGon, healthError, soThongBaoChuaDoc, capNhatChuaDoc, onLogout }: KhungProps) {
  const [dangMoTim, setDangMoTim] = useState(false)
  const [moNgan, setMoNgan] = useState(false)
  const toa = useToaDangChon()
  const vaiTro = nguoiDung.vaiTro as VaiTro
  const duongDan = viTri.duongDan
  const manTrang = useRef<HTMLDivElement>(null)
  const trangTruoc = useRef(duongDan)
  const quaBanPhim = viTri.quaBanPhim
  useLayoutEffect(() => {
    if (trangTruoc.current === duongDan) return
    trangTruoc.current = duongDan
    if (typeof document.startViewTransition === 'function' || quaBanPhim || giamChuyenDong()) return
    const hieuUng = manTrang.current?.animate?.(
      [{ opacity: 0.72, transform: 'translateY(8px)' }, { opacity: 1, transform: 'translateY(0)' }],
      { duration: 240, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' },
    )
    return () => hieuUng?.cancel()
  }, [duongDan, quaBanPhim])
  const soDem = useSoDemDieuHuong(token, vaiTro, toa.toaNhaId, duongDan)
  const cauHinh = layCauHinhDieuHuong(vaiTro)
  const coThanhDuoi = laManHinhHep && cauHinh.bottomNav
  const coNgan = laManHinhHep && !cauHinh.bottomNav
  const quanLy = vaiTro === 'CHU' || vaiTro === 'QUAN_LY'
  const khoa = ketQuaTuyen.loai === 'trang' ? ketQuaTuyen.khoa : null
  const trangProps: TrangProps = { token: token ?? '', vaiTro, mobile: laManHinhHep, thamSo: ketQuaTuyen.loai === 'trang' ? ketQuaTuyen.thamSo : {}, dieuHuong: dieuHuongToi }

  // Sang trang khác hoặc về màn rộng thì ngăn menu tự đóng.
  useEffect(() => { setMoNgan(false) }, [duongDan, coNgan])

  const taoMuc = (muc: MucDieuHuong): NavItem => ({
    label: muc.dem === 'chuKy' && soDem.thangMo ? `Tháng ${soDem.thangMo}` : muc.nhan, // nhãn tĩnh = tháng hiện tại, dùng khi chưa tải tháng
    href: muc.duongDan,
    active: mucDangChon(muc, duongDan),
    glyph: 'o-vuong',
    icon: muc.icon,
    shortLabel: muc.nhanNgan,
    count: muc.duongDan === '/thong-bao' ? soThongBaoChuaDoc ?? undefined : muc.dem ? soDem[muc.dem] : undefined,
    countLabel: muc.duongDan === '/thong-bao' ? `${soThongBaoChuaDoc ?? 0} thông báo chưa đọc` : undefined,
    hot: muc.nong,
  })
  const nhomDieuHuong: NavGroup[] = cauHinh.nhom.map((nhom) => ({ label: nhom.nhan, items: nhom.muc.map(taoMuc) }))
  // Đáy điện thoại của Chủ: chỉ vài mục + "Thêm" mở ngăn nav đầy đủ.
  const nhomThanhDuoi: NavGroup[] = nhomDieuHuong.map((n) => ({ ...n, items: cauHinh.thanhDuoi ? n.items.filter((i) => cauHinh.thanhDuoi!.includes(i.href ?? '')) : n.items }))
  const chanSidebar = cauHinh.chanSidebar.map(taoMuc)
  const nutDangXuat = coThanhDuoi || !quanLy ? onLogout : undefined
  const tieuDeTrang = timMucTheoDuongDan(vaiTro, duongDan)?.nhan
  const tieuDeTab = ketQuaTuyen.loai === 'khong-co-quyen' ? 'Không có quyền' : tieuDeTrang
  useEffect(() => { document.title = tieuDeTab ? `${tieuDeTab} — Lumor` : 'Lumor' }, [tieuDeTab])

  const nguoi = { initials: layChuCaiDau(nguoiDung.hoTen), name: nguoiDung.hoTen, role: nguoiDung.tenVaiTro }
  const oChonToa = quanLy ? <ChonToa vaiTro={vaiTro} collapsed={laManHinhThuGon && !coNgan}
    onChon={khoa === 'ho-so-toa' ? (id) => {
      if (id !== Number(trangProps.thamSo.id)) dieuHuongToi(id === null ? '/toa-nha' : `/toa-nha/${id}`)
    } : undefined} /> : undefined
  const kieuNav = coThanhDuoi ? 'bar' : coNgan ? 'drawer' : 'side'

  return (
    <main className="ma-app-shell" data-vai={vaiTro} data-url={duongDan} data-bottom-nav={coThanhDuoi ? '' : undefined} data-density={matDoTheoVaiTro(vaiTro, laManHinhHep)} onClick={chanLienKetNoiBo} style={laManHinhHep ? styleKhungUngDungMobile : laManHinhThuGon ? styleKhungUngDungThuGon : styleKhungUngDungDesktop}>
      <NavPanel
        className="ma-no-print"
        variant={kieuNav}
        aria-label="Điều hướng theo vai trò"
        groups={kieuNav === 'bar' ? nhomThanhDuoi : nhomDieuHuong}
        onThem={kieuNav === 'bar' && cauHinh.thanhDuoi ? () => setMoNgan(true) : undefined}
        footerItems={chanSidebar}
        toa={oChonToa}
        user={nguoi}
        collapsed={laManHinhThuGon && !coNgan}
        open={moNgan}
        onClose={() => setMoNgan(false)}
        onLogout={onLogout}
        style={{ width: laManHinhHep ? '100%' : 'var(--ma-nav-width)', minWidth: 0 }}
      />

      {coThanhDuoi && cauHinh.thanhDuoi ? (
        <NavPanel className="ma-no-print" variant="drawer" aria-label="Điều hướng theo vai trò" groups={nhomDieuHuong} footerItems={chanSidebar} toa={oChonToa} user={nguoi} open={moNgan} onClose={() => setMoNgan(false)} onLogout={onLogout} />
      ) : null}

      <div style={coThanhDuoi ? styleCotNoiDungMobile : styleCotNoiDung}>
        <TopBar
          className="ma-no-print"
          tieuDe={laManHinhHep && !quanLy && vaiTro !== 'QTHT' ? tieuDeTrang : undefined}
          toChuc={nguoiDung.tenToChuc ? <BoChuyenToChuc token={token ?? ''} dangChon={{ nguoiDungId: nguoiDung.id, ten: nguoiDung.tenToChuc }} /> : undefined}
          onMoMenu={coNgan ? () => setMoNgan(true) : undefined}
          menuDangMo={moNgan}
          onTim={quanLy ? () => setDangMoTim(true) : undefined}
          doiGiaoDien={<NutGiaoDien />}
          chuong={quanLy || vaiTro === 'THO' || vaiTro === 'NGUOI_THUE' ? <ChuongThongBao {...trangProps} onUnreadCountChange={capNhatChuaDoc} /> : undefined}
          notifications={soThongBaoChuaDoc ?? undefined}
          notificationHref={['CHU', 'QUAN_LY', 'THO', 'NGUOI_THUE'].includes(vaiTro) ? '/thong-bao' : undefined}
          onLogout={nutDangXuat}
          style={{ padding: laManHinhHep ? '8px 16px' : undefined }}
        />

        <section className="ma-vung-noi-dung" style={styleVungNoiDung}>
          {healthError ? (
            <div role="alert" style={{ marginBottom: 'var(--ma-space-4)' }}>
              <BlockedNotice title="Mất kết nối máy chủ" reason={healthError} />
            </div>
          ) : null}
          <TabTrang thanhDuoi={coThanhDuoi} vaiTro={vaiTro} duongDan={duongDan} search={viTri.search} className="ma-no-print" />
          <div className="ma-man-trang" ref={manTrang}>
            {token && khoa ? (
              <ManTheoKhoa khoa={khoa} {...trangProps} capNhatChuaDoc={capNhatChuaDoc} />
            ) : ketQuaTuyen.loai === 'khong-co-quyen' ? (
              <TrangKhongCoQuyen vaiTro={vaiTro} vaiTroSoHuu={ketQuaTuyen.vaiTroSoHuu} duongDan={duongDan} dieuHuong={dieuHuongToi} />
            ) : null}
          </div>
        </section>
      </div>
      <TimNhanh {...trangProps} mo={dangMoTim} datMo={setDangMoTim} />
    </main>
  )
}

/** Một `switch` duy nhất khoá → màn. Màn cũ nhận đúng props cũ; vỏ mới nhận `TrangProps`. */
function ManTheoKhoa({ khoa, capNhatChuaDoc, ...p }: TrangProps & { khoa: KhoaTrang; capNhatChuaDoc: (n: number) => void }) {
  const { token, vaiTro, mobile } = p
  switch (khoa) {
    case 'hom-nay': return <HomNay {...p} />
    case 'tong-quan': return <ChuDashboard token={token} mobile={mobile} />
    case 'chu-ky': return <ChuKyThang {...p} />
    case 'thu-tien': return <ThuTien token={token} mobile={mobile} vaiTro={vaiTro} />
    case 'don-thanh-toan': return <DonThanhToan token={token} mobile={mobile} />
    case 'hoa-don': return <ManHoaDon {...p} />
    case 'toa-nha': return <DanhMucToaNha token={token} vaiTro={vaiTro} mobile={mobile} />
    case 'ho-so-toa': return <HoSoToa360 {...p} />
    case 'phong': return <DanhMucPhong key={`${token}|${p.thamSo.toaNhaId ?? ''}`} token={token} mobile={mobile} dieuHuong={p.dieuHuong}
      toaCoDinhId={p.thamSo.toaNhaId === undefined ? undefined : /^[1-9]\d*$/.test(p.thamSo.toaNhaId) ? Number(p.thamSo.toaNhaId) : NaN}
      focusForm={p.thamSo.toaNhaId !== undefined} />
    case 'ho-so-phong': return <HoSoPhong360 {...p} />
    case 'nguoi-thue': return <HoSoNguoiThue token={token} vaiTro={vaiTro} />
    case 'ho-so-nguoi-thue': return <HoSoNguoiThue360 {...p} />
    case 'cu-tru': return <CuTruVanHanh token={token} />
    case 'hop-dong': return <HopDongQuanLy token={token} mobile={mobile} />
    case 'tao-hop-dong': return <TaoHopDong {...p} />
    case 'ho-so-hop-dong': return <HoSoHopDong360 {...p} />
    case 'lich-hen': return <QuanLyLichHen token={token} mobile={mobile} />
    case 'su-co': return <TrangSuCo {...p} />
    case 'an-toan': return <AnToanVanHanh token={token} vaiTro={vaiTro} />
    case 'dich-vu': return <DichVuVaKy token={token} />
    case 'thong-bao': return <ThongBao token={token} mobile={mobile} vaiTro={vaiTro} onUnreadCountChange={capNhatChuaDoc} />
    case 'bao-cao': return <BaoCaoTongQuan token={token} mobile={mobile} />
    case 'bao-cao-tieu-thu': return <TieuThuBaoCao token={token} mobile={mobile} />
    case 'bao-cao-chi-phi': return <ChiPhiBaoTriBaoCao token={token} mobile={mobile} />
    case 'nhat-ky': return <NhatKyVanHanh token={token} />
    case 'thanh-vien': return <ThanhVien token={token} />
    case 'thanh-toan-tu-dong': return <ThanhToanTuDong token={token} />
    case 'nen-tang': return <NenTang token={token} />
    case 'viec-tho': return <ThoCongViec token={token} mobile={mobile} />
    case 'tien-cong': return <ThoChiPhi token={token} mobile={mobile} onNavigateToTicket={(id) => p.dieuHuong(`/viec-cua-toi?yeuCauId=${id}`)} />
    case 'can-tra': return <ManHoaDon {...p} />
    case 'lich-su-hoa-don': return <LichSuHoaDon token={token} mobile={mobile} />
    case 'bao-hong': return <BaoHongKhach token={token} />
    case 'hop-dong-cua-toi': return <HopDongNguoiThue token={token} mobile={mobile} />
    case 'tieu-thu-cua-toi': return <BieuDoTieuThu token={token} mobile={mobile} />
  }
}

/** Hoá đơn: danh sách (Chủ/QL) hay chi tiết theo `?hoaDonId=…` như app cũ. */
function ManHoaDon({ token, vaiTro, mobile }: TrangProps) {
  const dinhDanh = layDinhDanhHoaDonTuUrl(window.location.href)
  const laDrillDownCongNo = vaiTro === 'CHU' && dinhDanh.hoaDonId !== undefined && (dinhDanh.toaNhaId === undefined || dinhDanh.kyId === undefined)
  const quanLy = vaiTro === 'CHU' || vaiTro === 'QUAN_LY'
  const day = dinhDanh.toaNhaId !== undefined && dinhDanh.kyId !== undefined && dinhDanh.hoaDonId !== undefined
  if (quanLy && !day && !laDrillDownCongNo) return <HoaDonQuanLy token={token} mobile={mobile} vaiTro={vaiTro} />
  return <HoaDon token={token} {...dinhDanh} vaiTro={vaiTro} mobile={mobile} cheDoNguoiThue={vaiTro === 'NGUOI_THUE'} cheDoCongNo={laDrillDownCongNo} />
}

function layViTri(quaBanPhim = false) {
  if (typeof window === 'undefined') return { duongDan: '/', search: '', quaBanPhim }
  return { duongDan: window.location.pathname || '/', search: window.location.search, quaBanPhim }
}

export function layDinhDanhHoaDonTuUrl(url: string | URL) {
  const searchParams = new URL(url, 'http://miniapart.local').searchParams
  const toaNhaId = soNguyenDuong(searchParams.get('toaNhaId'))
  const kyId = soNguyenDuong(searchParams.get('kyId'))
  const hoaDonId = soNguyenDuong(searchParams.get('hoaDonId'))
  if (hoaDonId === undefined) {
    return {}
  }
  if (toaNhaId === undefined || kyId === undefined) {
    return { hoaDonId }
  }
  return { toaNhaId, kyId, hoaDonId }
}

function soNguyenDuong(value: string | null) {
  if (value === null || !/^[1-9]\d*$/.test(value)) {
    return undefined
  }
  const parsed = Number(value)
  return Number.isSafeInteger(parsed) ? parsed : undefined
}

function giamChuyenDong() {
  return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true
}

function dangFocusBangBanPhim() {
  return document.activeElement?.matches(':focus-visible') === true
}

const hangChoChuyenTrang: Array<{ duongDan: string; capNhat: () => void }> = []
let soChuyenCanh = 0
let chuyenCanhDangChay: ViewTransition | undefined

function chuyenTrang(duongDan: string, capNhat: () => void, quaBanPhim: boolean, duongDanTruoc = window.location.pathname) {
  const doiTrang = duongDan !== (hangChoChuyenTrang.at(-1)?.duongDan ?? duongDanTruoc)
  const boChuyenCanh = quaBanPhim || giamChuyenDong()
  if (!doiTrang || boChuyenCanh || typeof document.startViewTransition !== 'function' || !document.querySelector('.ma-man-trang')) {
    if (boChuyenCanh || hangChoChuyenTrang.length) chuyenCanhDangChay?.skipTransition()
    for (const muc of hangChoChuyenTrang.splice(0)) muc.capNhat()
    capNhat()
    return
  }

  const muc = { duongDan, capNhat }
  hangChoChuyenTrang.push(muc)
  const html = document.documentElement
  html.dataset.chuyenTrang = '1'
  soChuyenCanh++
  const chuyenCanh = document.startViewTransition(() => {
    // Không đợi rAF vì trình duyệt tạm dừng vẽ lúc chụp; flushSync đã commit DOM.
    flushSync(() => {
      // Lượt bị ngắt vẫn có thể gọi callback muộn, nên áp cập nhật theo thứ tự bấm.
      for (const trang of hangChoChuyenTrang.splice(0, hangChoChuyenTrang.indexOf(muc) + 1)) trang.capNhat()
    })
  })
  chuyenCanhDangChay = chuyenCanh
  void chuyenCanh.ready.catch(() => {})
  void chuyenCanh.finished.finally(() => {
    if (chuyenCanhDangChay === chuyenCanh) chuyenCanhDangChay = undefined
    if (--soChuyenCanh === 0) delete html.dataset.chuyenTrang
  }).catch(console.error)
}

function dieuHuongToi(duongDan: string, quaBanPhim?: boolean) {
  if (typeof window === 'undefined') {
    return
  }

  const bangBanPhim = quaBanPhim ?? dangFocusBangBanPhim()
  chuyenTrang(new URL(duongDan, window.location.href).pathname, () => {
    window.history.pushState({}, '', duongDan)
    window.dispatchEvent(new PopStateEvent('popstate', { state: { noiBo: true, quaBanPhim: bangBanPhim } }))
  }, bangBanPhim)
}

function thayTheDuongDan(duongDan: string) {
  if (typeof window === 'undefined') {
    return
  }

  window.history.replaceState({}, '', duongDan)
  window.dispatchEvent(new PopStateEvent('popstate', { state: { noiBo: true } }))
}

// Chặn click vào <a href> nội bộ (cùng origin, không target/download, không phím bổ trợ) để điều hướng SPA.
function chanLienKetNoiBo(event: MouseEvent<HTMLElement>) {
  if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
  const dich = event.target
  if (!(dich instanceof Element)) return
  const lienKet = dich.closest('a[href]')
  if (!(lienKet instanceof HTMLAnchorElement) || (lienKet.target && lienKet.target !== '_self') || lienKet.hasAttribute('download')) return
  const url = new URL(lienKet.href, window.location.href)
  if (url.origin !== window.location.origin || url.pathname.startsWith('/api/')) return
  if (url.pathname === window.location.pathname && url.search === window.location.search && url.hash) return
  event.preventDefault()
  // Mục Báo cáo trong menu cũng là đường về Tổng quan, không đặt lại kỳ của nhóm.
  if (url.pathname === '/tong-quan' && !url.search && nhomTabCua('CHU', window.location.pathname) === 'bao-cao') {
    url.search = thamSoKy(docKy())
  }
  dieuHuongToi(url.pathname + url.search + url.hash, event.detail === 0 && lienKet.matches(':focus-visible'))
}

function kiemTraManHinhHep() {
  if (typeof window === 'undefined') {
    return false
  }

  return window.innerWidth < 768
}

function kiemTraManHinhThuGon() {
  return typeof window !== 'undefined' && window.innerWidth < 1280
}

function layChuCaiDau(hoTen: string) {
  return hoTen
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((tu) => tu[0]?.toUpperCase() ?? '')
    .join('')
}