import { nap } from './diaChi'
import { datSoNgayLech } from './dongHo'
export type HealthStatus = {
  status: string
  database: string
}

export type ThongTinNguoiDung = {
  id: number
  hoTen: string
  soDienThoai: string
  vaiTro: string
  tenVaiTro: string
  /** Tổ chức đang chọn (tên); null/thiếu với thành viên QTHT. */
  tenToChuc?: string | null
}

export type ThongTinQuanLyNguoiDung = {
  id: number
  hoTen: string
  soDienThoai: string
  vaiTro: string
  tenVaiTro: string
  trangThai: string
  tenTrangThai: string
  nguoiThueId?: number | null
  toaNhaIds: number[]
}

export type ThongTinKyThanhToan = {
  id: number
  nam: number
  thang: number
  ngayBatDau: string
  ngayKetThuc: string
  trangThai: string
}

export type ThongTinPhongChuaGhiChiSo = {
  id: number
  soPhong: string
  tang: number
}

export type ThongTinToaNha = {
  id: number
  maToa: string
  ten: string
  diaChi: string
  soTang: number
  ngayChotSo: number
  soNgayHanTt: number
  maNganHang: string
  tkNganHang: string
  nguongThatThoat: string
  batBuocAnhCongTo: boolean
  payosBat?: boolean
}

export type ThongTinNhomViecVanHanh = {
  ma: string
  tieuDe: string
  soLuong: number | null
  trangThai: string
  tenTrangThai: string
  khanCap: boolean
  lienKet: string | null
}

export type ThongTinBangViecVanHanh = {
  toaNhaId: number
  tenToaNha: string
  nhomViec: ThongTinNhomViecVanHanh[]
}

export type ThongTinKpiTongQuan = {
  doanhThuPhatHanh: string
  daThu: string
  congNo: string
  tyLeLapDay: string
  tongSoPhong: number
  soPhongDangThue: number
  soPhongTrong: number
  soSuCoDangMo: number
}

export type ThongTinBaoCaoTheoThang = {
  thang: string
  nhan: string
  doanhThuPhatHanh: string
  daThu: string
  congNo: string
}

export type ThongTinTongQuanBaoCao = {
  toaNhaId: number | null
  tenToaNha: string
  tuNgay: string
  denNgay: string
  tinhLuc: string
  coDuLieuTaiChinh: boolean
  kpi: ThongTinKpiTongQuan
  theoThang: ThongTinBaoCaoTheoThang[]
}

export type BoLocTongQuanBaoCao = {
  toaNhaId: number | null
  tuNgay: string
  denNgay: string
  tatCa?: boolean
}

export type ThongTinKhoanNoBaoCao = {
  hoaDonId: number
  maHoaDon: string
  kyId: number | null
  hopDongId: number
  toaNhaId: number
  tenToaNha: string
  soPhong: string
  nguoiThueId: number
  hoTenNguoiThue: string
  ngayPhatHanh: string
  hanThanhToan: string
  tongTien: string
  daThu: string
  conLai: string
  soNgayQuaHan: number
}

export type ThongTinCongNoBaoCao = {
  toaNhaId: number | null
  tinhLuc: string
  congNo: ThongTinKhoanNoBaoCao[]
}

export type ThongTinDongTieuThuBaoCao = {
  kyId: number
  nam: number
  thang: number
  nhanKy: string
  tuNgay: string
  denNgay: string
  toaNhaId: number
  maToa: string
  tenToaNha: string
  phongId: number
  soPhong: string
  tang: number
  hopDongId: number
  dichVuId: number
  tenDichVu: string
  donVi: string
  laDien: boolean
  chiSoDau: string | null
  chiSoCuoi: string | null
  coThayCongTo: boolean
  chiSoCuoiCongToCu: string | null
  chiSoDauCongToMoi: string | null
  mucTieuThu: string | null
  coDuLieu: boolean
}

export type ThongTinDiemTieuThuBaoCao = {
  kyId: number
  nam: number
  thang: number
  nhanKy: string
  donVi: string
  laDien: boolean
  mucTieuThu: string | null
  soDong: number
  soDongCoDuLieu: number
}

export type ThongTinTieuThuBaoCao = {
  toaNhaId: number | null
  phongId: number | null
  kyId: number | null
  tinhLuc: string
  cacDong: ThongTinDongTieuThuBaoCao[]
  bieuDo: ThongTinDiemTieuThuBaoCao[]
}

export type BoLocTieuThuBaoCao = {
  toaNhaId: number | null
  phongId: number | null
  kyId: number | null
}

export type ThongTinDongChiPhiBaoTriBaoCao = {
  id: number
  yeuCauId: number
  toaNhaId: number
  maToa: string
  tenToaNha: string
  phongId: number
  soPhong: string
  hangMuc: string
  thang: string
  nhanThang: string
  trangThai: string
  tenTrangThai: string
  chiPhi: string | null
  benChiuChiPhi: 'CHU_NHA' | 'NGUOI_THUE' | null
  coChiPhi: boolean
  trangThaiChiPhi: string
  tenTrangThaiChiPhi: string
  taoLuc: string
  lienKet: string
}

export type ThongTinNhomChiPhiBaoTriBaoCao = {
  toaNhaId: number
  maToa: string
  tenToaNha: string
  phongId: number
  soPhong: string
  hangMuc: string
  thang: string
  nhan: string
  chiPhiChuNha: string | null
  chiPhiNguoiThue: string | null
  soDong: number
  soDongCoChiPhi: number
  soDongThieuChiPhi: number
  soDongThieuBenChiuChiPhi: number
  yeuCauIds: number[]
}

export type ThongTinDiemChiPhiBaoTriBaoCao = {
  thang: string
  nhan: string
  chiPhiChuNha: string | null
  chiPhiNguoiThue: string | null
  soDong: number
  soDongCoChiPhi: number
  soDongThieuChiPhi: number
  soDongThieuBenChiuChiPhi: number
}

export type ThongTinChiPhiBaoTriBaoCao = {
  toaNhaId: number | null
  phongId: number | null
  tuNgay: string
  denNgay: string
  tinhLuc: string
  tongChiPhiChuNha: string | null
  tongChiPhiNguoiThue: string | null
  soDong: number
  soDongCoChiPhi: number
  soDongThieuChiPhi: number
  soDongThieuBenChiuChiPhi: number
  cacDong: ThongTinDongChiPhiBaoTriBaoCao[]
  cacNhom: ThongTinNhomChiPhiBaoTriBaoCao[]
  bieuDo: ThongTinDiemChiPhiBaoTriBaoCao[]
}

export type BoLocChiPhiBaoTriBaoCao = {
  toaNhaId: number | null
  phongId: number | null
  tuNgay: string
  denNgay: string
}

export type ThongTinPhong = {
  id: number | null
  toaNhaId: number
  soPhong: string
  tang: number
  dienTich: string
  sucChua: number
  giaThueMacDinh: string
  loaiPhong: string
  trangThai: string
  tenTrangThai: string
}

export type YeuCauPhong = {
  soPhong: string
  tang: number
  dienTich: string
  sucChua: number
  giaThueMacDinh: string
  loaiPhong: string
}

export type YeuCauPhongHangLoat = {
  soBatDau: string
  soKetThuc: string
  tang: number
  dienTich: string
  sucChua: number
  giaThueMacDinh: string
  loaiPhong: string
}

export type KetQuaPhongHangLoat = {
  phong: ThongTinPhong[]
}

export type ThongTinGhiChiSo = {
  tongPhong: number
  daGhi: number
  phong: Array<{
    id: number
    soPhong: string
    tang: number
    dichVu: Array<{
      id: number
      tenDichVu: string
      donVi: string
      chiSoDau: string
      chiSoCuoi?: string | null
      mucTieuThu?: string | null
      coThayCongTo: boolean
      chiSoCuoiCongToCu?: string | null
      chiSoDauCongToMoi?: string | null
      anhCongToId?: number | null
      daXacNhanCanhBao?: boolean
      thongTinCanhBaoTieuThu?: {
        soKyLichSu: number
        trungBinhBaKyTruoc: string
        nguongCanhBao: string
      } | null
    }>
  }>
}

export type YeuCauGhiChiSo = {
  phongId: number
  dichVuId: number
  chiSoCuoi: string
  coThayCongTo: boolean
  chiSoCuoiCongToCu?: string
  chiSoDauCongToMoi?: string
  xacNhanCanhBao?: boolean
  tep?: File
}

export type ThongTinKetQuaGhiChiSo = {
  phongId: number
  dichVuId: number
  chiSoDau: string
  chiSoCuoi: string
  mucTieuThu: string
  coThayCongTo: boolean
  chiSoCuoiCongToCu?: string | null
  chiSoDauCongToMoi?: string | null
  anhCongToId?: number | null
  canhBaoTieuThuBatThuong?: {
    coCanhBao: boolean
    thongBaoCanhBao: string
    mucTieuThuKyNay: string
    trungBinhBaKyTruoc: string
    gapTrungBinh: string
    nguongCanhBao: string
  } | null
}

export type ThongTinBacHoaDon = {
  bac: number
  tuSoLuong: string
  denSoLuong?: string | null
  dinhMucQuyDoi?: string | null
  soLuong: string
  donGia: string
  thanhTien: string
  dienGiai: string
}

export type ThongTinDongHoaDon = {
  tenKhoan: string
  chiSoDau?: string | null
  chiSoCuoi?: string | null
  soLuong?: string | null
  donGia?: string | null
  thanhTien: string
  loaiKhoan: string
  dichVuId?: number | null
  dienGiai: string
  anhCongToId?: number | null
  anhCongToUrl?: string | null
  cacBac: ThongTinBacHoaDon[]
  lyDo?: string | null
}

export type ThongTinHoaDonChiTiet = {
  hoaDonId: number
  maHoaDon: string
  kyId: number | null
  hopDongId: number
  soPhong: string
  nguoiThue: string
  ngayPhatHanh: string
  hanThanhToan: string
  trangThai: string
  tongTien: string
  daThu: string
  conLai: string
  soNguoiO?: number | null
  soHoQuyDoi?: number | null
  giaiThichSoHo?: string | null
  cacDong: ThongTinDongHoaDon[]
}

export type ThongTinHoaDonQuanLy = {
  hoaDonId: number
  maHoaDon: string
  kyId: number | null
  hopDongId: number
  soPhong: string
  nguoiThue: string
  hanThanhToan: string
  trangThai: string
  tongTien: string
  daThu: string
  conLai: string
}

export type ThongTinHoaDonMoiNhat = {
  coHoaDon: boolean
  thongBao?: string
  hoaDon?: ThongTinHoaDonChiTiet
}

export type ThongTinHoaDonLichSu = {
  hoaDonId: number
  maHoaDon: string
  toaNhaId: number
  kyId: number | null
  hopDongId: number
  nam: number | null
  thang: number | null
  ngayBatDau: string | null
  ngayKetThuc: string | null
  soPhong: string
  maToa: string
  tenToaNha: string
  ngayPhatHanh: string
  hanThanhToan: string
  trangThai: string
  trangThaiThanhToan: string
  hopDongTrangThai: string
  tongTien: string
  daThu: string
  conLai: string
  /** Người thuê đã báo chuyển khoản (ISO), null nếu chưa. */
  baoDaChuyenLuc?: string | null
}

export type ThongTinTieuThu = {
  kyId: number
  hoaDonId: number
  nam: number
  thang: number
  hopDongId: number
  soPhong: string
  dichVuId: number
  tenDichVu: string
  donVi: string
  chiSoDau: string | null
  chiSoCuoi: string | null
  mucTieuThu: string | null
}

export type ThongTinBieuDoTieuThu = {
  dien: ThongTinTieuThu[]
  nuoc: ThongTinTieuThu[]
}

export type ThongTinHopDongDichVu = {
  dichVuId: number
  tenDichVu: string
  donGiaApDung: string
}

export type ThongTinHopDong = {
  id: number
  phongId: number
  soPhong: string
  nguoiThueId: number
  hoTenNguoiThue: string
  ngayBatDau: string
  ngayKetThuc: string
  giaThue: string
  tienCoc: string
  soNgayBaoTruoc: number
  trangThai: string
  tenTrangThai: string
  sapHetHan: boolean
  soNgayConLai: number
  dichVuApDung: ThongTinHopDongDichVu[]
  quyetToan: unknown | null
}

export type ThongTinViecCuaToi = {
  id: number
  maYeuCau?: string
  phongId?: number
  soPhong: string
  tang: number
  toaNha: string
  hangMuc?: string
  moTa: string
  mucDo: string
  tenMucDo: string
  trangThai: string
  tenTrangThai?: string
  soDienThoaiLienHe: string | null
  anh: Array<{ id: number }>
}

export type ThongTinYeuCauSuaChua = {
  id: number
  maYeuCau: string
  phongId: number
  toaNha: string
  soPhong: string
  tang: number
  hangMuc: string
  moTa: string
  mucDo: string
  tenMucDo: string
  trangThai: string
  tenTrangThai: string
  nguoiTiepNhanId: number | null
  tiepNhanLuc: string | null
  nguoiXuLyId: number | null
  tenNguoiXuLy?: string
  phanCongLuc: string | null
  choXacNhanLuc: string | null
  lyDoHuy: string | null
  coTheHuy?: boolean
  loiMoi?: { thoId: number; tenTho: string | null; ma: string | null }
  coTheDoiTho?: boolean
  soDienThoaiLienHe: string | null
  anh: Array<{ id: number }>
  chiPhi: string | number | null
  benChiuChiPhi: 'CHU_NHA' | 'NGUOI_THUE' | null
  taoLuc: string
}

export type ThongTinLichSuSuaChua = {
  yeuCau: Array<{
    id: number
    toaNhaId: number
    toaNha: string
    phongId: number
    soPhong: string
    hangMuc: string
    moTa: string
    trangThai: string
    tenTrangThai: string
    chiPhi: string | null
    benChiuChiPhi: string | null
    taoLuc: string
  }>
  tongChiPhiChuNha: string
  tongChiPhiNguoiThue: string
}

export type BoLocLichSuSuaChua = {
  toaNhaId?: number
  phongId?: number
  hangMuc?: string
  hienThiDaHuy?: boolean
  boLoc?: 'TON_DONG_QUA_48_GIO'
}

export type ThongTinThongBao = {
  maThamChieu: string
  tieuDe: string
  noiDung: string
  daDoc: boolean
  docLuc: string | null
  taoLuc: string
  hetHanLuc?: string | null
  daLuuTru?: boolean
  anh?: Array<{ id: number }>
}

export type ThongTinHopThongBao = {
  thongBao: ThongTinThongBao[]
  soChuaDoc: number
}

export type LienKetAnhKy = {
  url: string
}

export type YeuCauThongBaoChung = {
  toaNhaId: number
  phamVi: 'TOA_NHA' | 'TANG' | 'PHONG'
  tang?: number
  phongIds?: number[]
  tieuDe: string
  noiDung: string
  hetHanLuc: string
}

export type ThongTinXemTruocThongBaoChung = {
  soNguoiNhan: number
  soPhongNhan: number
  soPhongKhongCoTaiKhoan: number
}

export type ThongTinGuiThongBaoChung = ThongTinXemTruocThongBaoChung & {
  maThamChieu: string
}

export type YeuCauToaNha = {
  maToa: string
  ten: string
  diaChi: string
  soTang: number
  ngayChotSo: number
  soNgayHanTt: number
  maNganHang: string
  tkNganHang: string
  nguongThatThoat: string
  batBuocAnhCongTo: boolean
}

export type ThongTinVaiTro = {
  vaiTro: string
  tenVaiTro: string
}

export type YeuCauQuanLyNguoiDung = {
  hoTen: string
  soDienThoai: string
  vaiTro: string
  nguoiThueId?: number | null
  toaNhaIds: number[]
}

export type DangNhapRequest = {
  dinhDanh: string
  matKhau: string
}

export type DangChon = { nguoiDungId: number; vaiTro: string; toChuc: { id: number; ten: string } | null }

export type DangNhapResponse = {
  token: string
  thoiHanGiay: number
  dangChon: DangChon | null
}

/** GET /api/auth/me: tài khoản + thành viên đang chọn (null khi chưa chọn tổ chức). */
export type ThongTinMe = {
  taiKhoan: { id: number; hoTen: string; email: string | null; soDienThoai: string | null }
  dangChon: DangChon | null
  soNgayLech: number
}

export const TEN_VAI_TRO: Record<string, string> = {
  QTHT: 'Quản trị hệ thống',
  CHU: 'Chủ sở hữu',
  QUAN_LY: 'Quản lý toà nhà',
  THO: 'Thợ sửa chữa',
  NGUOI_THUE: 'Người thuê',
}

/** Người dùng của khung app = tài khoản + vai đang chọn; null khi chưa chọn tổ chức. */
export function nguoiDungTuPhien({ taiKhoan, dangChon }: ThongTinMe): ThongTinNguoiDung | null {
  if (!dangChon) return null
  return { id: dangChon.nguoiDungId, hoTen: taiKhoan.hoTen, soDienThoai: taiKhoan.soDienThoai ?? '', vaiTro: dangChon.vaiTro, tenVaiTro: TEN_VAI_TRO[dangChon.vaiTro] ?? dangChon.vaiTro, tenToChuc: dangChon.toChuc?.ten ?? null }
}

export class ApiError extends Error {
  status: number
  /** Mã máy đọc được của lỗi 403 (TO_CHUC_BI_KHOA, CHUA_CHON_TO_CHUC), nếu có. */
  ma?: string

  constructor(status: number, message: string, ma?: string) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.ma = ma
  }
}

export const SU_KIEN_TO_CHUC_BI_KHOA = 'ardo:to-chuc-bi-khoa'

/** Lỗi dùng chung mọi lời gọi API: 429 → "Thử lại sau N phút"; CHUA_CHON_TO_CHUC → /bat-dau; TO_CHUC_BI_KHOA → báo App hiện màn tạm khoá. */
export function taoLoiApi(status: number, body: unknown, fallbackMessage: string, retryAfter?: string | null): ApiError {
  const b = (typeof body === 'object' && body !== null ? body : {}) as { thongBao?: unknown; ma?: unknown }
  let message = typeof b.thongBao === 'string' ? b.thongBao : fallbackMessage
  const ma = typeof b.ma === 'string' ? b.ma : undefined
  if (status === 429) message = `Thử lại sau ${Math.max(1, Math.ceil((Number(retryAfter) || 60) / 60))} phút.`
  if (status === 403 && ma === 'CHUA_CHON_TO_CHUC' && typeof window !== 'undefined') nap('/bat-dau')
  if (status === 403 && ma === 'TO_CHUC_BI_KHOA' && typeof window !== 'undefined') window.dispatchEvent(new Event(SU_KIEN_TO_CHUC_BI_KHOA))
  return new ApiError(status, message, ma)
}

export async function fetchHealth(): Promise<HealthStatus> {
  const response = await fetch('/api/health')

  if (!response.ok) {
    throw new Error('Không thể kết nối tới máy chủ.')
  }

  return response.json() as Promise<HealthStatus>
}

export async function login(payload: DangNhapRequest): Promise<DangNhapResponse> {
  const response = await fetch('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })

  if (!response.ok) {
    throw await toApiError(response, 'Đăng nhập không thành công.')
  }

  return response.json() as Promise<DangNhapResponse>
}

export async function fetchPhien(token: string): Promise<ThongTinMe> {
  const response = await fetch('/api/auth/me', {
    headers: { Authorization: `Bearer ${token}` },
  })

  if (!response.ok) {
    throw await toApiError(response, 'Không thể tải thông tin người dùng.')
  }

  const me = (await response.json()) as ThongTinMe
  datSoNgayLech(me.soNgayLech ?? 0)
  return me
}

/** Dạng phẳng cho các màn cũ chỉ cần tên/id; ném lỗi khi chưa chọn tổ chức. */
export async function fetchCurrentUser(token: string): Promise<ThongTinNguoiDung> {
  const nguoiDung = nguoiDungTuPhien(await fetchPhien(token))
  if (!nguoiDung) throw new ApiError(403, 'Chưa chọn tổ chức', 'CHUA_CHON_TO_CHUC')
  return nguoiDung
}

export async function fetchNguoiDungQuanLy(token: string): Promise<ThongTinQuanLyNguoiDung[]> {
  const response = await fetch('/api/nguoi-dung', {
    headers: authorizationHeaders(token),
  })

  if (!response.ok) {
    throw await toApiError(response, 'Không thể tải danh sách tài khoản.')
  }

  return response.json() as Promise<ThongTinQuanLyNguoiDung[]>
}

export async function fetchToaNha(token: string): Promise<ThongTinToaNha[]> {
  const response = await fetch('/api/toa-nha', {
    headers: authorizationHeaders(token),
  })

  if (!response.ok) {
    throw await toApiError(response, 'Không thể tải danh sách toà nhà.')
  }

  return response.json() as Promise<ThongTinToaNha[]>
}

/** FR-RPT-01/FR-RPT-02 reads the owner-only overview with explicit date and building filters. */
export async function fetchBaoCaoTongQuan(
  token: string,
  boLoc: BoLocTongQuanBaoCao,
): Promise<ThongTinTongQuanBaoCao> {
  const params = boLoc.tatCa
    ? new URLSearchParams({ tatCa: 'true' })
    : new URLSearchParams({ tuNgay: boLoc.tuNgay, denNgay: boLoc.denNgay })
  if (boLoc.toaNhaId !== null) {
    params.set('toaNhaId', String(boLoc.toaNhaId))
  }
  const response = await fetch(`/api/bao-cao/tong-quan?${params.toString()}`, {
    headers: authorizationHeaders(token),
  })

  if (!response.ok) {
    throw await toApiError(response, 'Không thể tải báo cáo tổng quan.')
  }

  return response.json() as Promise<ThongTinTongQuanBaoCao>
}

/** FR-RPT-02 reads the owner-only server-sorted debt snapshot for all or one assigned building. */
export async function fetchCongNoBaoCao(token: string, toaNhaId: number | null): Promise<ThongTinCongNoBaoCao> {
  const query = toaNhaId === null ? '' : `?toaNhaId=${toaNhaId}`
  const response = await fetch(`/api/bao-cao/cong-no${query}`, {
    headers: authorizationHeaders(token),
  })

  if (!response.ok) {
    throw await toApiError(response, 'Không thể tải báo cáo công nợ.')
  }

  return response.json() as Promise<ThongTinCongNoBaoCao>
}

/** FR-RPT-02/FR-RPT-05 reads one permission-filtered electricity and water snapshot. */
export async function fetchTieuThuBaoCao(
  token: string,
  boLoc: BoLocTieuThuBaoCao,
): Promise<ThongTinTieuThuBaoCao> {
  const params = new URLSearchParams()
  if (boLoc.toaNhaId !== null) params.set('toaNhaId', String(boLoc.toaNhaId))
  if (boLoc.phongId !== null) params.set('phongId', String(boLoc.phongId))
  if (boLoc.kyId !== null) params.set('kyId', String(boLoc.kyId))
  const query = params.toString()
  const response = await fetch(`/api/bao-cao/tieu-thu${query ? `?${query}` : ''}`, {
    headers: authorizationHeaders(token),
  })

  if (!response.ok) {
    throw await toApiError(response, 'Không thể tải báo cáo tiêu thụ.')
  }

  return response.json() as Promise<ThongTinTieuThuBaoCao>
}

/** FR-RPT-02/FR-RPT-08 reads one owner-scoped maintenance-cost snapshot with exact decimal strings. */
export async function fetchChiPhiBaoTriBaoCao(
  token: string,
  boLoc: BoLocChiPhiBaoTriBaoCao,
): Promise<ThongTinChiPhiBaoTriBaoCao> {
  const params = new URLSearchParams()
  if (boLoc.toaNhaId !== null) params.set('toaNhaId', String(boLoc.toaNhaId))
  if (boLoc.phongId !== null) params.set('phongId', String(boLoc.phongId))
  params.set('tuNgay', boLoc.tuNgay)
  params.set('denNgay', boLoc.denNgay)
  const response = await fetch(`/api/bao-cao/chi-phi-bao-tri?${params.toString()}`, {
    headers: authorizationHeaders(token),
  })

  if (!response.ok) {
    throw await toApiError(response, 'Không thể tải báo cáo chi phí bảo trì.')
  }

  return response.json() as Promise<ThongTinChiPhiBaoTriBaoCao>
}

/** FR-MNT-03 loads one repair request through the existing server-scoped detail endpoint for report drill-down. */
export async function fetchChiTietSuaChua(token: string, yeuCauId: number): Promise<ThongTinYeuCauSuaChua> {
  const response = await fetch(`/api/yeu-cau-sua-chua/${yeuCauId}`, {
    headers: authorizationHeaders(token),
  })

  if (!response.ok) {
    throw await toApiError(response, 'Không thể tải chi tiết yêu cầu sửa chữa.')
  }

  return response.json() as Promise<ThongTinYeuCauSuaChua>
}

/** FR-NTF-01 reads the server-scoped operational dashboard for one building. */
export async function fetchBangViecVanHanh(token: string, toaNhaId: number): Promise<ThongTinBangViecVanHanh> {
  const response = await fetch(`/api/toa-nha/${toaNhaId}/bang-viec`, {
    headers: authorizationHeaders(token),
  })

  if (!response.ok) {
    throw await toApiError(response, 'Không thể tải bảng việc vận hành.')
  }

  return response.json() as Promise<ThongTinBangViecVanHanh>
}

export async function taoToaNha(token: string, payload: YeuCauToaNha): Promise<ThongTinToaNha> {
  const response = await fetch('/api/toa-nha', {
    method: 'POST',
    headers: jsonAuthorizationHeaders(token),
    body: JSON.stringify(payload),
  })

  if (!response.ok) {
    throw await toApiError(response, 'Không thể tạo toà nhà.')
  }

  return response.json() as Promise<ThongTinToaNha>
}

export async function capNhatToaNha(
  token: string,
  id: number,
  payload: YeuCauToaNha,
): Promise<ThongTinToaNha> {
  const response = await fetch(`/api/toa-nha/${id}`, {
    method: 'PUT',
    headers: jsonAuthorizationHeaders(token),
    body: JSON.stringify(payload),
  })

  if (!response.ok) {
    throw await toApiError(response, 'Không thể cập nhật toà nhà.')
  }

  return response.json() as Promise<ThongTinToaNha>
}

export async function fetchPhong(token: string, toaNhaId: number, tang?: number): Promise<ThongTinPhong[]> {
  const query = tang === undefined ? '' : `?tang=${tang}`
  const response = await fetch(`/api/toa-nha/${toaNhaId}/phong${query}`, {
    headers: authorizationHeaders(token),
  })

  if (!response.ok) {
    throw await toApiError(response, 'Không thể tải danh sách phòng.')
  }

  return response.json() as Promise<ThongTinPhong[]>
}

export async function fetchKyThanhToan(token: string, toaNhaId: number): Promise<ThongTinKyThanhToan[]> {
  const response = await fetch(`/api/toa-nha/${toaNhaId}/ky-thanh-toan`, {
    headers: authorizationHeaders(token),
  })

  if (!response.ok) {
    throw await toApiError(response, 'Không thể tải danh sách kỳ thanh toán.')
  }

  return response.json() as Promise<ThongTinKyThanhToan[]>
}

export async function fetchChiSoDichVu(
  token: string,
  toaNhaId: number,
  kyId: number,
): Promise<ThongTinGhiChiSo> {
  const response = await fetch(`/api/toa-nha/${toaNhaId}/ky-thanh-toan/${kyId}/chi-so`, {
    headers: authorizationHeaders(token),
  })

  if (!response.ok) {
    throw await toApiError(response, 'Không thể tải danh sách ghi chỉ số.')
  }

  return response.json() as Promise<ThongTinGhiChiSo>
}

export async function fetchPhongChuaGhiChiSo(
  token: string,
  toaNhaId: number,
  kyId: number,
): Promise<ThongTinPhongChuaGhiChiSo[]> {
  const response = await fetch(`/api/toa-nha/${toaNhaId}/ky-thanh-toan/${kyId}/thieu-chi-so`, {
    headers: authorizationHeaders(token),
  })

  if (!response.ok) {
    throw await toApiError(response, 'Không thể tải danh sách phòng còn thiếu chỉ số.')
  }

  return response.json() as Promise<ThongTinPhongChuaGhiChiSo[]>
}

export async function ghiChiSoDichVu(
  token: string,
  toaNhaId: number,
  kyId: number,
  payload: YeuCauGhiChiSo,
): Promise<ThongTinKetQuaGhiChiSo> {
  const tep = payload.tep
  const response = await fetch(`/api/toa-nha/${toaNhaId}/ky-thanh-toan/${kyId}/chi-so`, {
    method: 'POST',
    headers: tep ? authorizationHeaders(token) : jsonAuthorizationHeaders(token),
    body: tep ? taoFormDataGhiChiSo(payload) : JSON.stringify(payload),
  })

  if (!response.ok) {
    throw await toApiError(response, 'Không thể lưu chỉ số.')
  }

  return response.json() as Promise<ThongTinKetQuaGhiChiSo>
}

export async function fetchHoaDonChiTiet(
  token: string,
  toaNhaId: number,
  kyId: number,
  hoaDonId: number,
): Promise<ThongTinHoaDonChiTiet> {
  const response = await fetch(`/api/toa-nha/${toaNhaId}/ky-thanh-toan/${kyId}/hoa-don/${hoaDonId}`, {
    headers: authorizationHeaders(token),
  })

  if (!response.ok) {
    throw await toApiError(response, 'Không thể tải chi tiết hoá đơn.')
  }

  return response.json() as Promise<ThongTinHoaDonChiTiet>
}

export async function fetchHoaDonMoiNhatCuaNguoiThue(token: string): Promise<ThongTinHoaDonMoiNhat> {
  const response = await fetch('/api/cong/hoa-don-moi-nhat', {
    headers: authorizationHeaders(token),
  })

  if (!response.ok) {
    throw await toApiError(response, 'Không thể tải hoá đơn mới nhất.')
  }

  return response.json() as Promise<ThongTinHoaDonMoiNhat>
}

/** FR-POR-03 returns the tenant's own invoice periods in newest-first order. */
export async function fetchLichSuHoaDonCuaNguoiThue(token: string): Promise<ThongTinHoaDonLichSu[]> {
  const response = await fetch('/api/cong/hoa-don', {
    headers: authorizationHeaders(token),
  })

  if (!response.ok) {
    throw await toApiError(response, 'Không thể tải lịch sử hoá đơn.')
  }

  return response.json() as Promise<ThongTinHoaDonLichSu[]>
}

/** FR-POR-05 returns the tenant's own electricity and water consumption for up to twelve periods. */
export async function fetchTieuThuCuaNguoiThue(token: string, soKy = 12): Promise<ThongTinBieuDoTieuThu> {
  const response = await fetch(`/api/cong/tieu-thu?soKy=${soKy}`, {
    headers: authorizationHeaders(token),
  })

  if (!response.ok) {
    throw await toApiError(response, 'Không thể tải dữ liệu tiêu thụ.')
  }

  return response.json() as Promise<ThongTinBieuDoTieuThu>
}

/** FR-POR-07/FR-POR-04 returns the authenticated tenant's current and historical contracts. */
export async function fetchHopDongCuaNguoiThue(token: string): Promise<ThongTinHopDong[]> {
  const response = await fetch('/api/cong/hop-dong', {
    headers: authorizationHeaders(token),
  })

  if (!response.ok) {
    throw await toApiError(response, 'Không thể tải thông tin hợp đồng.')
  }

  return response.json() as Promise<ThongTinHopDong[]>
}

/** FR-BLD-06 returns contracts visible to an owner or manager for one building. */
export async function fetchHopDongQuanLy(token: string, toaNhaId: number): Promise<ThongTinHopDong[]> {
  const response = await fetch(`/api/hop-dong?toaNhaId=${toaNhaId}`, {
    headers: authorizationHeaders(token),
  })

  if (!response.ok) {
    throw await toApiError(response, 'Không thể tải danh sách hợp đồng.')
  }

  return response.json() as Promise<ThongTinHopDong[]>
}

/** FR-POR-03/FR-POR-04 opens one history row through the tenant-scoped endpoint. */
export async function fetchHoaDonCuaNguoiThue(token: string, hoaDonId: number): Promise<ThongTinHoaDonChiTiet> {
  const response = await fetch(`/api/cong/hoa-don/${hoaDonId}`, {
    headers: authorizationHeaders(token),
  })

  if (!response.ok) {
    throw await toApiError(response, 'Không thể tải chi tiết hoá đơn.')
  }

  return response.json() as Promise<ThongTinHoaDonChiTiet>
}

/** FR-RPT-03 opens one owner-scoped debt invoice, including settlement invoices without a payment period. */
export async function fetchHoaDonCongNoChiTiet(token: string, hoaDonId: number): Promise<ThongTinHoaDonChiTiet> {
  const response = await fetch(`/api/bao-cao/cong-no/hoa-don/${hoaDonId}`, {
    headers: authorizationHeaders(token),
  })

  if (!response.ok) {
    throw await toApiError(response, 'Không thể tải chi tiết hoá đơn công nợ.')
  }

  return response.json() as Promise<ThongTinHoaDonChiTiet>
}

/** FR-INV-02 returns the manager worklist for one building and operational status. */
export async function fetchHoaDonQuanLy(
  token: string,
  toaNhaId: number,
  trangThai = 'NO_QUA_HAN',
): Promise<ThongTinHoaDonQuanLy[]> {
  const query = new URLSearchParams({ toaNhaId: String(toaNhaId), trangThai })
  const response = await fetch(`/api/hoa-don?${query.toString()}`, {
    headers: authorizationHeaders(token),
  })

  if (!response.ok) {
    throw await toApiError(response, 'Không thể tải danh sách hoá đơn.')
  }

  return response.json() as Promise<ThongTinHoaDonQuanLy[]>
}

/** FR-POR-06 asks for a fresh 15-minute signed meter-photo link without reloading the invoice. */
export async function fetchLienKetAnh(token: string, anhId: number): Promise<string> {
  const response = await fetch(`/api/anh/${anhId}/lien-ket`, {
    headers: authorizationHeaders(token),
  })

  if (!response.ok) {
    throw await toApiError(response, 'Không thể lấy lại liên kết ảnh công tơ.')
  }

  const lienKet = await response.json() as LienKetAnhKy
  return lienKet.url
}

/** FR-NTF-02 fetches a private common-notification image with the recipient's authorization. */
export async function fetchAnhThongBao(token: string, anhId: number): Promise<string> {
  const signedUrl = await fetchLienKetAnh(token, anhId)
  const response = await fetch(signedUrl, { headers: authorizationHeaders(token) })
  if (!response.ok) {
    throw await toApiError(response, 'Không thể tải ảnh thông báo.')
  }
  return URL.createObjectURL(await response.blob())
}

/** FR-MNT-04 returns the active repair work assigned to the authenticated worker. */
export async function fetchViecCuaToi(token: string): Promise<ThongTinViecCuaToi[]> {
  const response = await fetch('/api/tho/viec-cua-toi', {
    headers: authorizationHeaders(token),
  })

  if (!response.ok) {
    throw await toApiError(response, 'Không thể tải danh sách việc.')
  }

  return response.json() as Promise<ThongTinViecCuaToi[]>
}

/** FR-MNT-08 reads operational repair history with exact numeric money strings. */
export async function fetchLichSuSuaChua(
  token: string,
  boLoc: BoLocLichSuSuaChua,
): Promise<ThongTinLichSuSuaChua> {
  const query = new URLSearchParams()
  if (boLoc.toaNhaId !== undefined) query.set('toaNhaId', String(boLoc.toaNhaId))
  if (boLoc.phongId !== undefined) query.set('phongId', String(boLoc.phongId))
  if (boLoc.hangMuc?.trim()) query.set('hangMuc', boLoc.hangMuc.trim())
  if (boLoc.hienThiDaHuy) query.set('hienThiDaHuy', 'true')
  if (boLoc.boLoc) query.set('boLoc', boLoc.boLoc)
  const response = await fetch(`/api/yeu-cau-sua-chua/lich-su?${query.toString()}`, {
    headers: authorizationHeaders(token),
  })

  if (!response.ok) {
    throw await toApiError(response, 'Không thể tải lịch sử sửa chữa.')
  }

  return response.json() as Promise<ThongTinLichSuSuaChua>
}

/** FR-MNT-02/FR-MNT-04/FR-INV-08 returns the authenticated user's notification inbox. */
export async function fetchThongBao(token: string): Promise<ThongTinHopThongBao> {
  const response = await fetch('/api/thong-bao', {
    headers: authorizationHeaders(token),
  })

  if (!response.ok) {
    throw await toApiError(response, 'Không thể tải hộp thông báo.')
  }

  return response.json() as Promise<ThongTinHopThongBao>
}

/** FR-NTF-02/FR-NTF-07 reads expired notifications from the immutable archive. */
export async function fetchThongBaoLuuTru(token: string): Promise<ThongTinHopThongBao> {
  const response = await fetch('/api/thong-bao/luu-tru', {
    headers: authorizationHeaders(token),
  })

  if (!response.ok) {
    throw await toApiError(response, 'Không thể tải kho lưu trữ thông báo.')
  }

  return response.json() as Promise<ThongTinHopThongBao>
}

/** FR-NTF-02/FR-NTF-07 previews recipient counts before a manager sends a common notification. */
export async function xemTruocThongBaoChung(
  token: string,
  payload: YeuCauThongBaoChung,
): Promise<ThongTinXemTruocThongBaoChung> {
  const response = await fetch('/api/thong-bao/chung/xem-truoc', {
    method: 'POST',
    headers: jsonAuthorizationHeaders(token),
    body: JSON.stringify(payload),
  })

  if (!response.ok) {
    throw await toApiError(response, 'Không thể xem trước người nhận.')
  }

  return response.json() as Promise<ThongTinXemTruocThongBaoChung>
}

/** FR-NTF-02/FR-NTF-07 sends one idempotent common notification as JSON. */
export async function guiThongBaoChung(
  token: string,
  payload: YeuCauThongBaoChung,
  idempotencyKey: string,
): Promise<ThongTinGuiThongBaoChung> {
  const response = await fetch('/api/thong-bao/chung', {
    method: 'POST',
    headers: {
      ...jsonAuthorizationHeaders(token),
      'Idempotency-Key': idempotencyKey,
    },
    body: JSON.stringify(payload),
  })

  if (!response.ok) {
    throw await toApiError(response, 'Không thể gửi thông báo chung.')
  }

  return response.json() as Promise<ThongTinGuiThongBaoChung>
}

/** FR-NTF-02/FR-NTF-07 sends one common notification with a private image attachment. */
export async function guiThongBaoChungCoAnh(
  token: string,
  payload: YeuCauThongBaoChung,
  idempotencyKey: string,
  tep: File,
): Promise<ThongTinGuiThongBaoChung> {
  const formData = new FormData()
  formData.set('toaNhaId', String(payload.toaNhaId))
  formData.set('phamVi', payload.phamVi)
  if (payload.tang !== undefined) formData.set('tang', String(payload.tang))
  if (payload.phongIds?.length) formData.set('phongIds', payload.phongIds.join(','))
  formData.set('tieuDe', payload.tieuDe)
  formData.set('noiDung', payload.noiDung)
  formData.set('hetHanLuc', payload.hetHanLuc)
  formData.set('tep', tep)
  const response = await fetch('/api/thong-bao/chung', {
    method: 'POST',
    headers: {
      ...authorizationHeaders(token),
      'Idempotency-Key': idempotencyKey,
    },
    body: formData,
  })

  if (!response.ok) {
    throw await toApiError(response, 'Không thể gửi thông báo chung.')
  }

  return response.json() as Promise<ThongTinGuiThongBaoChung>
}

/** FR-MNT-02/FR-MNT-04/FR-INV-08 marks one notification owned by the user as read. */
export async function danhDauThongBaoDaDoc(token: string, maThamChieu: string): Promise<ThongTinThongBao> {
  const response = await fetch(`/api/thong-bao/${encodeURIComponent(maThamChieu)}/da-doc`, {
    method: 'POST',
    headers: authorizationHeaders(token),
  })

  if (!response.ok) {
    throw await toApiError(response, 'Không thể đánh dấu thông báo đã đọc.')
  }

  return response.json() as Promise<ThongTinThongBao>
}

/** FR-MNT-04 moves one assigned repair from allocated to in-progress. */
export async function batDauXuLyViec(token: string, yeuCauId: number): Promise<ThongTinViecCuaToi> {
  const response = await fetch(`/api/yeu-cau-sua-chua/${yeuCauId}/bat-dau-xu-ly`, {
    method: 'POST',
    headers: authorizationHeaders(token),
  })

  if (!response.ok) {
    throw await toApiError(response, 'Không thể bắt đầu xử lý việc.')
  }

  return response.json() as Promise<ThongTinViecCuaToi>
}

/** FR-MNT-04 moves one assigned repair from in-progress to awaiting confirmation. */
export async function hoanThanhViec(token: string, yeuCauId: number): Promise<ThongTinViecCuaToi> {
  const response = await fetch(`/api/yeu-cau-sua-chua/${yeuCauId}/hoan-thanh`, {
    method: 'POST',
    headers: authorizationHeaders(token),
  })

  if (!response.ok) {
    throw await toApiError(response, 'Không thể báo đã sửa xong.')
  }

  return response.json() as Promise<ThongTinViecCuaToi>
}

/** FR-MNT-04 keeps the worker's single completion action as an ordered two-step API call. */
export async function hoanThanhViecCuaToi(token: string, yeuCauId: number): Promise<ThongTinViecCuaToi> {
  try {
    await batDauXuLyViec(token, yeuCauId)
  } catch (reason) {
    if (!(reason instanceof ApiError) || reason.status !== 409) {
      throw reason
    }
  }
  try {
    return await hoanThanhViec(token, yeuCauId)
  } catch (reason) {
    if (!(reason instanceof ApiError) || reason.status !== 409) {
      throw reason
    }

    const danhSach = await fetchViecCuaToi(token)
    const viec = danhSach.find((item) => item.id === yeuCauId)
    if (viec && ['CHO_XAC_NHAN', 'DA_DONG', 'DA_HUY'].includes(viec.trangThai)) {
      return viec
    }
    throw reason
  }
}

export async function chotKyThanhToan(
  token: string,
  toaNhaId: number,
  kyId: number,
): Promise<{ kyThanhToan: ThongTinKyThanhToan } | { phongThieuChiSo: ThongTinPhongChuaGhiChiSo[] }> {
  const response = await fetch(`/api/toa-nha/${toaNhaId}/ky-thanh-toan/${kyId}/chot`, {
    method: 'POST',
    headers: authorizationHeaders(token),
  })

  if (response.ok) {
    return { kyThanhToan: await response.json() as ThongTinKyThanhToan }
  }

  if (response.status === 409) {
    const body = await docJsonNeuCo(response)
    if (laDanhSachPhongChuaGhiChiSo(body)) {
      return { phongThieuChiSo: body }
    }
    throw taoLoiApi(response.status, body, 'Không thể chốt kỳ thanh toán.', response.headers.get('Retry-After'))
  }

  throw await toApiError(response, 'Không thể chốt kỳ thanh toán.')
}

function taoFormDataGhiChiSo(payload: YeuCauGhiChiSo): FormData {
  const formData = new FormData()
  formData.set('phongId', String(payload.phongId))
  formData.set('dichVuId', String(payload.dichVuId))
  formData.set('chiSoCuoi', payload.chiSoCuoi)
  formData.set('coThayCongTo', String(payload.coThayCongTo))
  if (payload.chiSoCuoiCongToCu !== undefined) formData.set('chiSoCuoiCongToCu', payload.chiSoCuoiCongToCu)
  if (payload.chiSoDauCongToMoi !== undefined) formData.set('chiSoDauCongToMoi', payload.chiSoDauCongToMoi)
  if (payload.xacNhanCanhBao) {
    formData.set('xacNhanCanhBao', 'true')
  }
  if (payload.tep) {
    formData.set('tep', payload.tep)
  }
  return formData
}

export async function taoPhong(token: string, toaNhaId: number, payload: YeuCauPhong): Promise<ThongTinPhong> {
  const response = await fetch(`/api/toa-nha/${toaNhaId}/phong`, {
    method: 'POST',
    headers: jsonAuthorizationHeaders(token),
    body: JSON.stringify(payload),
  })

  if (!response.ok) {
    throw await toApiError(response, 'Không thể tạo phòng.')
  }

  return response.json() as Promise<ThongTinPhong>
}

export async function xemTruocPhongHangLoat(
  token: string,
  toaNhaId: number,
  payload: YeuCauPhongHangLoat,
): Promise<KetQuaPhongHangLoat> {
  const response = await fetch(`/api/toa-nha/${toaNhaId}/phong/hang-loat/xem-truoc`, {
    method: 'POST',
    headers: jsonAuthorizationHeaders(token),
    body: JSON.stringify(payload),
  })

  if (!response.ok) {
    throw await toApiError(response, 'Không thể xem trước dãy phòng.')
  }

  return response.json() as Promise<KetQuaPhongHangLoat>
}

export async function taoPhongHangLoat(
  token: string,
  toaNhaId: number,
  payload: YeuCauPhongHangLoat,
): Promise<KetQuaPhongHangLoat> {
  const response = await fetch(`/api/toa-nha/${toaNhaId}/phong/hang-loat`, {
    method: 'POST',
    headers: jsonAuthorizationHeaders(token),
    body: JSON.stringify(payload),
  })

  if (!response.ok) {
    throw await toApiError(response, 'Không thể tạo dãy phòng.')
  }

  return response.json() as Promise<KetQuaPhongHangLoat>
}

export async function fetchVaiTro(token: string): Promise<ThongTinVaiTro[]> {
  const response = await fetch('/api/nguoi-dung/vai-tro', {
    headers: authorizationHeaders(token),
  })

  if (!response.ok) {
    throw await toApiError(response, 'Không thể tải danh sách vai trò.')
  }

  return response.json() as Promise<ThongTinVaiTro[]>
}

export async function taoNguoiDungQuanLy(
  token: string,
  payload: YeuCauQuanLyNguoiDung,
): Promise<ThongTinQuanLyNguoiDung> {
  const response = await fetch('/api/nguoi-dung', {
    method: 'POST',
    headers: jsonAuthorizationHeaders(token),
    body: JSON.stringify(payload),
  })

  if (!response.ok) {
    throw await toApiError(response, 'Không thể tạo tài khoản.')
  }

  return response.json() as Promise<ThongTinQuanLyNguoiDung>
}

export async function capNhatNguoiDungQuanLy(
  token: string,
  id: number,
  payload: YeuCauQuanLyNguoiDung,
): Promise<ThongTinQuanLyNguoiDung> {
  const response = await fetch(`/api/nguoi-dung/${id}`, {
    method: 'PUT',
    headers: jsonAuthorizationHeaders(token),
    body: JSON.stringify(payload),
  })

  if (!response.ok) {
    throw await toApiError(response, 'Không thể cập nhật tài khoản.')
  }

  return response.json() as Promise<ThongTinQuanLyNguoiDung>
}

export async function khoaNguoiDungQuanLy(token: string, id: number): Promise<ThongTinQuanLyNguoiDung> {
  const response = await fetch(`/api/nguoi-dung/${id}/khoa`, {
    method: 'POST',
    headers: authorizationHeaders(token),
  })

  if (!response.ok) {
    throw await toApiError(response, 'Không thể khoá tài khoản.')
  }

  return response.json() as Promise<ThongTinQuanLyNguoiDung>
}

function authorizationHeaders(token: string) {
  return { Authorization: `Bearer ${token}` }
}

function jsonAuthorizationHeaders(token: string) {
  return {
    ...authorizationHeaders(token),
    'Content-Type': 'application/json',
  }
}

async function toApiError(response: Response, fallbackMessage: string) {
  return taoLoiApi(response.status, await docJsonNeuCo(response), fallbackMessage, response.headers.get('Retry-After'))
}

async function docJsonNeuCo(response: Response): Promise<unknown> {
  const contentType = response.headers.get('Content-Type') ?? ''
  if (!contentType.includes('application/json')) return null
  return response.json()
}

function laDanhSachPhongChuaGhiChiSo(body: unknown): body is ThongTinPhongChuaGhiChiSo[] {
  return Array.isArray(body) && body.every((item) => (
    typeof item === 'object'
    && item !== null
    && 'id' in item
    && 'soPhong' in item
    && 'tang' in item
  ))
}

export type PublicDichVu = {
  id: number
  maDichVu: string
  tenDichVu: string
  loaiThu: string
  cheDoGia?: string
  donGia: number | null
  donViTinh: string
  ghiChu: string
}

export type PublicPhong = {
  id: number
  soPhong: string
  toaNhaId: number
  tenToaNha: string
  diaChiToaNha: string
  tang: number
  dienTich: number
  sucChua: number
  giaThueMacDinh: number
  loaiPhong: string
  trangThai: string
  tienIch: string[]
  moTa: string
  anhDaiDien: string
  /** Ảnh do tổ chức tải lên, theo thứ tự đăng; rỗng thì rơi về anhDaiDien. */
  dsAnh?: string[]
  danhSachDichVu: PublicDichVu[]
}

export type PublicToaNha = {
  id: number
  maToa: string
  ten: string
  diaChi: string
  soTang: number
  soPhongTrong: number
  soPhongDangThue: number
}

export type YeuCauDatLichHen = {
  hoTen: string
  soDienThoai: string
  email?: string
  phongId: number
  toaNhaId?: number
  thoiGianHen: string
  ghiChu?: string
}

export type KetQuaDatLichHen = {
  thanhCong: boolean
  lichHenId: number
  thongBao: string
}

export type LichHenXemPhong = {
  id: number
  hoTen: string
  soDienThoai: string
  email?: string
  phongId: number
  soPhong: string
  toaNhaId: number
  tenToaNha: string
  thoiGianHen: string
  ghiChu?: string
  trangThai: string
  taoLuc: string
}

export async function fetchPublicHopCat(): Promise<string[]> {
  const response = await fetch('/api/public/hop-cat')
  if (!response.ok) throw await toApiError(response, 'Không thể tải danh sách hộp cát.')
  return response.json()
}

const truyVanHopCat = (hopCat?: string) => hopCat ? `?${new URLSearchParams({ hopCat })}` : ''

export async function fetchPublicToaNha(hopCat?: string): Promise<PublicToaNha[]> {
  const response = await fetch(`/api/public/toa-nha${truyVanHopCat(hopCat)}`)
  if (!response.ok) {
    throw await toApiError(response, 'Không thể tải danh sách toà nhà công khai.')
  }
  return response.json()
}

export async function fetchPublicPhong(toaNhaId?: number, giaToiDa?: number, hopCat?: string): Promise<PublicPhong[]> {
  const params = new URLSearchParams({ chiPhongTrong: 'false' })
  if (hopCat) params.set('hopCat', hopCat)
  if (toaNhaId) params.append('toaNhaId', String(toaNhaId))
  if (giaToiDa) params.append('giaDen', String(giaToiDa))
  const qs = params.toString() ? `?${params.toString()}` : ''
  const response = await fetch(`/api/public/phong${qs}`)
  if (!response.ok) {
    throw await toApiError(response, 'Không thể tải danh sách phòng công khai.')
  }
  const rows = await response.json() as Array<PublicPhong & { giaThue?: number; bangGiaDichVu?: Array<{id: number; ten: string; cachTinh: string; donVi: string; donGia: number | null; cheDoGia?: string}> }>
  return rows.map((row) => ({ ...row, giaThueMacDinh: row.giaThue ?? row.giaThueMacDinh,
    danhSachDichVu: row.bangGiaDichVu?.map((dv) => ({
      id: dv.id,
      maDichVu: String(dv.id),
      tenDichVu: dv.ten,
      loaiThu: dv.cachTinh,
      cheDoGia: dv.cheDoGia,
      donGia: dv.donGia,
      donViTinh: dv.donVi,
      ghiChu: dv.cheDoGia === 'BAC_THANG' ? 'Bậc thang' : (dv.donGia == null ? 'Chưa có giá' : ''),
    })) ?? row.danhSachDichVu ?? [],
  }))
}

export async function guiDatLichHen(yeuCau: YeuCauDatLichHen, hopCat?: string): Promise<KetQuaDatLichHen> {
  const response = await fetch(`/api/public/dat-lich-hen${truyVanHopCat(hopCat)}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(yeuCau),
  })
  if (!response.ok) {
    throw await toApiError(response, 'Không thể đặt lịch hẹn xem phòng.')
  }
  return response.json()
}

export async function fetchPublicLichHen(token: string, toaNhaId?: number): Promise<LichHenXemPhong[]> {
  const qs = toaNhaId ? `?toaNhaId=${toaNhaId}` : ''
  const response = await fetch(`/api/lich-hen${qs}`, { headers: authorizationHeaders(token) })
  if (!response.ok) {
    throw await toApiError(response, 'Không thể tải danh sách lịch hẹn.')
  }
  return response.json()
}

export async function capNhatTrangThaiLichHen(token: string, id: number, trangThai: string): Promise<void> {
  const response = await fetch(`/api/lich-hen/${id}/trang-thai`, {
    method: 'PATCH',
    headers: { ...authorizationHeaders(token), 'Content-Type': 'application/json' },
    body: JSON.stringify({ trangThai }),
  })
  if (!response.ok) {
    throw await toApiError(response, 'Không thể cập nhật trạng thái lịch hẹn.')
  }
}

export type TaiSanPhong = {
  id: number
  phongId: number
  soPhong?: string
  tenTaiSan: string
  loaiTaiSan: string
  soLuong: number
  tinhTrang: string
  giaTriUocTinh: string
  ghiChu?: string
  ngayLap: string
}

export type YeuCauKhaiBaoTaiSan = {
  tenTaiSan: string
  loaiTaiSan?: string
  soLuong?: number
  tinhTrang?: string
  giaTriUocTinh?: string | number
  ghiChu?: string
}

export type ChiTietBienBan = {
  id?: number
  taiSanId?: number
  tenTaiSan: string
  soLuong: number
  tinhTrangLucGiao?: string
  tinhTrangLucTra?: string
  tienKhauTru?: string | number
  lyDoKhauTru?: string
  anhMinhChung?: string
}

export type BienBanBanGiao = {
  id: number
  hopDongId: number
  phongId: number
  soPhong?: string
  loaiBienBan: 'NHAN_PHONG' | 'TRA_PHONG'
  ngayThucHien: string
  nguoiLapId?: number
  tenNguoiLap?: string
  ghiChuChung?: string
  tongTienKhauTru: string
  taoLuc?: string
  chiTiet: ChiTietBienBan[]
}

export type YeuCauChiTietBienBan = {
  taiSanId?: number
  tenTaiSan: string
  soLuong?: number
  tinhTrangLucGiao?: string
  tinhTrangLucTra?: string
  tienKhauTru?: string | number
  lyDoKhauTru?: string
  anhMinhChung?: string
}

export type YeuCauLapBienBan = {
  loaiBienBan: 'NHAN_PHONG' | 'TRA_PHONG'
  ngayThucHien: string
  ghiChuChung?: string
  chiTiet: YeuCauChiTietBienBan[]
}

export async function fetchTaiSanPhong(token: string, phongId: number): Promise<TaiSanPhong[]> {
  const response = await fetch(`/api/phong/${phongId}/tai-san`, { headers: authorizationHeaders(token) })
  if (!response.ok) {
    throw await toApiError(response, 'Không thể tải danh sách tài sản phòng.')
  }
  return response.json()
}

export async function themTaiSanPhong(token: string, phongId: number, data: YeuCauKhaiBaoTaiSan): Promise<{ thanhCong: boolean; taiSanId: number; thongBao: string }> {
  const response = await fetch(`/api/phong/${phongId}/tai-san`, {
    method: 'POST',
    headers: { ...authorizationHeaders(token), 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  })
  if (!response.ok) {
    throw await toApiError(response, 'Không thể thêm tài sản vào phòng.')
  }
  return response.json()
}

export async function xoaTaiSanPhong(token: string, id: number): Promise<void> {
  const response = await fetch(`/api/tai-san/${id}`, {
    method: 'DELETE',
    headers: authorizationHeaders(token),
  })
  if (!response.ok) {
    throw await toApiError(response, 'Không thể xoá tài sản.')
  }
}

export async function fetchBienBanTaiSan(token: string, hopDongId: number): Promise<BienBanBanGiao[]> {
  const response = await fetch(`/api/hop-dong/${hopDongId}/bien-ban-tai-san`, { headers: authorizationHeaders(token) })
  if (!response.ok) {
    throw await toApiError(response, 'Không thể tải biên bản bàn giao tài sản.')
  }
  return response.json()
}

export async function lapBienBanTaiSan(token: string, hopDongId: number, data: YeuCauLapBienBan): Promise<{ thanhCong: boolean; bienBanId: number; thongBao: string }> {
  const response = await fetch(`/api/hop-dong/${hopDongId}/bien-ban-tai-san`, {
    method: 'POST',
    headers: { ...authorizationHeaders(token), 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  })
  if (!response.ok) {
    throw await toApiError(response, 'Không thể lập biên bản bàn giao.')
  }
  return response.json()
}

export type CauHinhBenADto = {
  id?: number
  toaNhaId: number
  loaiChuThe: 'CA_NHAN' | 'TO_CHUC'
  tenChuThe: string
  maSoDinhDanh: string
  diaChiLienHe: string
  soDienThoai: string
  email?: string
  hoTenNguoiKy: string
  chucVuNguoiKy?: string
  tuCachKy: 'CHU_SO_HUU' | 'DAI_DIEN_PHAP_LUAT' | 'NGUOI_DUOC_UY_QUYEN'
  canCuUyQuyen?: string
  thongTinDonViQuanLy?: string
  soTaiKhoan?: string
  tenNganHang?: string
  chuTaiKhoan?: string
}

export type MauHopDongDto = {
  id?: number
  toaNhaId: number
  tenMau: string
  phienBan: number
  trangThai: 'DRAFT' | 'PUBLISHED' | 'LUU_TRU'
  tieuDe: string
  noiDungDieuKhoan: string
  nguoiTaoId?: number
  taoLuc?: string
  capNhatLuc?: string
}

export type ThongTinNguoiOCungDto = {
  id: number
  hopDongId: number
  nguoiThueId: number
  hoTenNguoiThue: string
  quanHe?: string
  tuNgay?: string
  denNgay?: string
  vaiTro?: string
  trangThai?: 'CHO_DUYET' | 'DA_DUYET' | 'TU_CHOI' | 'DA_ROI_DI'
  nguoiDeNghiId?: number
  thoiDiemDeNghi?: string
  nguoiDuyetId?: number
  thoiDiemDuyet?: string
  lyDoTuChoi?: string
  lyDoRoiDi?: string
  soDienThoai?: string
  soGiayToChe?: string
  coTaiKhoan?: boolean
}

export type HopDongHoSoDto = {
  id?: number
  hopDongId: number
  revision: number
  expectedRevision?: number
  trangThaiTaiLieu: 'DRAFT' | 'DA_CHOT' | 'DA_GHI_NHAN_KY'
  mauHopDongId?: number
  mauPhienBan?: number
  tieuDe: string
  ngayLap: string
  diaDiemLap: string
  mucDichThue: string
  phamViSuDung: string
  ngayNhanPhong?: string
  phuongThucThanhToan: string
  kyThanhToanThang: number
  hanThanhToanNgay: number
  taiKhoanNhanTien?: string
  dieuKienDieuChinhGia?: string
  bienBanBanGiaoId?: number

  // Chính sách vận hành đã thỏa thuận
  soNguoiToiDa?: number
  soNgayBaoTruocGiaHan?: number
  soNgayHoanCoc?: number
  khungGioYenTinh?: string

  // Bên A
  benALoaiChuThe?: 'CA_NHAN' | 'TO_CHUC'
  benATenChuThe?: string
  benADinhDanh?: string
  benADiaChi?: string
  benADienThoai?: string
  benAEmail?: string
  benANguoiKy?: string
  benAChucVu?: string
  benATuCachKy?: string
  benACanCuUyQuyen?: string
  benADonViQuanLy?: string

  // Bên B
  benBHoTen?: string
  benBNgaySinh?: string
  benBLoaiGiayTo?: string
  benBSoGiayTo?: string
  benBNgayCap?: string
  benBNoiCap?: string
  benBThuongTru?: string
  benBLienHe?: string
  benBDienThoai?: string
  benBEmail?: string

  // Bất động sản
  bdsTenToaNha?: string
  bdsDiaChiToaNha?: string
  bdsSoPhong?: string
  bdsTang?: number
  bdsDienTich?: number

  // Snapshots & Terms
  dieuKhoanTuyBien?: string
  snapshotDichVuJson?: string
  snapshotTaiSanJson?: string

  // Metadata
  chotBoiNguoiDungId?: number
  thoiDiemChot?: string
  ghiNhanKyBoiId?: number
  ngayKy?: string
  thoiDiemGhiNhanKy?: string
  ghiChuKy?: string
  fileScanDinhKem?: string
  taoLuc?: string
  capNhatLuc?: string

  // Bổ trợ hiển thị
  giaThue?: string | number
  tienCocThoaThuan?: string | number
  tienCocThucThu?: string | number
  ngayBatDau?: string
  ngayKetThuc?: string
  soNgayBaoTruoc?: number
  trangThaiHopDong?: string
  dsNguoiOCung?: ThongTinNguoiOCungDto[]
  canhBaoThieuThongTin?: string[]
  daCoHoSoChot?: boolean
}

export type HopDongPhuLucDto = {
  id: number
  hopDongId: number
  soPhuLuc: number
  tieuDe: string
  ngayLap: string
  ngayHieuLuc: string
  noiDungThayDoi: string
  trangThai: 'DRAFT' | 'DA_CHOT'
  nguoiTaoId?: number
  taoLuc?: string
}

export async function fetchCauHinhBenA(token: string, toaNhaId: number): Promise<CauHinhBenADto | null> {
  const response = await fetch(`/api/toa-nha/${toaNhaId}/ben-a`, { headers: authorizationHeaders(token) })
  if (response.status === 404 || response.status === 204) return null
  if (!response.ok) throw await toApiError(response, 'Không thể tải cấu hình Bên A.')
  const text = await response.text()
  return text ? JSON.parse(text) : null
}

export async function luuCauHinhBenA(token: string, toaNhaId: number, data: Partial<CauHinhBenADto>): Promise<CauHinhBenADto> {
  const response = await fetch(`/api/toa-nha/${toaNhaId}/ben-a`, {
    method: 'PUT',
    headers: { ...authorizationHeaders(token), 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  })
  if (!response.ok) throw await toApiError(response, 'Không thể lưu cấu hình Bên A.')
  return response.json()
}

export async function fetchMauHopDong(token: string, toaNhaId: number): Promise<MauHopDongDto[]> {
  const response = await fetch(`/api/toa-nha/${toaNhaId}/mau-hop-dong`, { headers: authorizationHeaders(token) })
  if (!response.ok) throw await toApiError(response, 'Không thể tải mẫu hợp đồng.')
  return response.json()
}

export async function fetchMauHopDongChuan(token: string, toaNhaId: number): Promise<MauHopDongDto> {
  const response = await fetch(`/api/toa-nha/${toaNhaId}/mau-hop-dong/chuan`, { headers: authorizationHeaders(token) })
  if (!response.ok) throw await toApiError(response, 'Không thể tải mẫu hợp đồng chuẩn.')
  return response.json()
}

export async function fetchHoSoHopDong(token: string, hopDongId: number): Promise<HopDongHoSoDto> {
  const response = await fetch(`/api/hop-dong/${hopDongId}/ho-so`, { headers: authorizationHeaders(token) })
  if (!response.ok) throw await toApiError(response, 'Không thể tải hồ sơ hợp đồng.')
  return response.json()
}

export async function luuDraftHoSo(token: string, hopDongId: number, data: Partial<HopDongHoSoDto>): Promise<HopDongHoSoDto> {
  const response = await fetch(`/api/hop-dong/${hopDongId}/ho-so/draft`, {
    method: 'PUT',
    headers: { ...authorizationHeaders(token), 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  })
  if (!response.ok) throw await toApiError(response, 'Không thể lưu bản nháp hợp đồng.')
  return response.json()
}

export async function chotHoSoHopDong(token: string, hopDongId: number, data: { expectedRevision?: number; revision?: number; duLieuHoSo?: Partial<HopDongHoSoDto> }): Promise<HopDongHoSoDto> {
  const response = await fetch(`/api/hop-dong/${hopDongId}/ho-so/chot`, {
    method: 'POST',
    headers: { ...authorizationHeaders(token), 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  })
  if (!response.ok) throw await toApiError(response, 'Không thể chốt hợp đồng.')
  return response.json()
}

export async function ghiNhanKyHopDong(token: string, hopDongId: number, data: { expectedRevision?: number; ngayKy?: string; ghiChuKy?: string; fileScanDinhKem?: string }): Promise<HopDongHoSoDto> {
  const response = await fetch(`/api/hop-dong/${hopDongId}/ho-so/ghi-nhan-ky`, {
    method: 'POST',
    headers: { ...authorizationHeaders(token), 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  })
  if (!response.ok) throw await toApiError(response, 'Không thể ghi nhận ký.')
  return response.json()
}

export async function fetchPhuLucHopDong(token: string, hopDongId: number): Promise<HopDongPhuLucDto[]> {
  const response = await fetch(`/api/hop-dong/${hopDongId}/phu-luc`, { headers: authorizationHeaders(token) })
  if (!response.ok) throw await toApiError(response, 'Không thể tải danh sách phụ lục.')
  return response.json()
}

export async function taoPhuLucHopDong(token: string, hopDongId: number, data: { tieuDe: string; ngayLap?: string; ngayHieuLuc: string; noiDungThayDoi: string }): Promise<HopDongPhuLucDto> {
  const response = await fetch(`/api/hop-dong/${hopDongId}/phu-luc`, {
    method: 'POST',
    headers: { ...authorizationHeaders(token), 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  })
  if (!response.ok) throw await toApiError(response, 'Không thể tạo phụ lục.')
  return response.json()
}

export type ThongTinGiaDichVuPhongDto = {
  dichVuId: number
  tenDichVu: string
  donVi: string
  cachTinh: 'THEO_CHI_SO' | 'CO_DINH'
  cheDoGia: 'CO_DINH' | 'BAC_THANG'
  donGia?: string | number | null
  nguonGia: 'GHI_DE' | 'KE_THUA' | 'THIEU_BANG_GIA'
  ngayHieuLuc?: string | null
  bangGiaPhongId?: number | null
}

export async function moLaiDraftHoSo(token: string, hopDongId: number, data?: { expectedRevision?: number; lyDo?: string }): Promise<HopDongHoSoDto> {
  const response = await fetch(`/api/hop-dong/${hopDongId}/ho-so/mo-lai-draft`, {
    method: 'POST',
    headers: { ...authorizationHeaders(token), 'Content-Type': 'application/json' },
    body: JSON.stringify(data || {}),
  })
  if (!response.ok) throw await toApiError(response, 'Không thể mở lại bản nháp hợp đồng.')
  return response.json()
}

export async function duyetNguoiOCung(token: string, hopDongId: number, id: number): Promise<ThongTinNguoiOCungDto> {
  const response = await fetch(`/api/hop-dong/${hopDongId}/nguoi-o-cung/${id}/duyet`, {
    method: 'PUT',
    headers: authorizationHeaders(token),
  })
  if (!response.ok) throw await toApiError(response, 'Không thể phê duyệt người ở cùng.')
  return response.json()
}

export async function tuChoiNguoiOCung(token: string, hopDongId: number, id: number, lyDo: string): Promise<ThongTinNguoiOCungDto> {
  const response = await fetch(`/api/hop-dong/${hopDongId}/nguoi-o-cung/${id}/tu-choi`, {
    method: 'PUT',
    headers: { ...authorizationHeaders(token), 'Content-Type': 'application/json' },
    body: JSON.stringify({ lyDo }),
  })
  if (!response.ok) throw await toApiError(response, 'Không thể từ chối người ở cùng.')
  return response.json()
}

export async function roiPhongNguoiOCung(token: string, hopDongId: number, id: number, data?: { ngayRoiDi?: string; lyDo?: string }): Promise<ThongTinNguoiOCungDto> {
  const response = await fetch(`/api/hop-dong/${hopDongId}/nguoi-o-cung/${id}/roi-phong`, {
    method: 'PUT',
    headers: { ...authorizationHeaders(token), 'Content-Type': 'application/json' },
    body: JSON.stringify(data || {}),
  })
  if (!response.ok) throw await toApiError(response, 'Không thể ghi nhận rời phòng.')
  return response.json()
}

export async function fetchGiaDichVuPhong(token: string, phongId: number): Promise<ThongTinGiaDichVuPhongDto[]> {
  const response = await fetch(`/api/phong/${phongId}/bang-gia-dich-vu`, { headers: authorizationHeaders(token) })
  if (!response.ok) throw await toApiError(response, 'Không thể tải giá dịch vụ theo phòng.')
  return response.json()
}

export async function themGiaDichVuPhong(token: string, phongId: number, dichVuId: number, data: { donGia: string | number; ngayHieuLuc: string }): Promise<ThongTinGiaDichVuPhongDto> {
  const response = await fetch(`/api/phong/${phongId}/dich-vu/${dichVuId}/bang-gia`, {
    method: 'POST',
    headers: { ...authorizationHeaders(token), 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  })
  if (!response.ok) throw await toApiError(response, 'Không thể áp dụng đơn giá phòng.')
  return response.json()
}

export async function xoaGiaDichVuPhong(token: string, phongId: number, bangGiaPhongId: number): Promise<void> {
  const response = await fetch(`/api/phong/${phongId}/bang-gia/${bangGiaPhongId}`, {
    method: 'DELETE',
    headers: authorizationHeaders(token),
  })
  if (!response.ok) throw await toApiError(response, 'Không thể xóa đơn giá riêng của phòng.')
}

/* =========================================================================
 * DASHBOARD CHỦ NHÀ & QUẢN LÝ (VẬN HÀNH & KINH DOANH)
 * ========================================================================= */

export type ThongTinDashboardChu = {
  toaNhaId: number | null
  tenToaNha: string
  tuNgay: string
  denNgay: string
  thoiDiemCapNhat: string
  kpi: {
    doanhThuPhatHanh: number | string
    thucThu: number | string
    daThuHopDong: number | string
    congNoHienTai: number | string
    soHoaDonQuaHan: number
    tyLeLapDay: number | string
    tongSoPhong: number
    soPhongDangThue: number
    soPhongTrong: number
    soPhongDangSua: number
    chiPhiBaoTri: number | string
    soSuCoDangMo: number
  }
  taiChinhTheoThang: Array<{
    thang: string
    nhan: string
    doanhThuPhatHanh: number | string
    thucThu: number | string
    daThuTheoHoaDon: number | string
    congNo: number | string
  }>
  coCauPhong: {
    tongSo: number
    dangThue: number
    tyLeDangThue: number | string
    trong: number
    tyLeTrong: number | string
    daCoc: number
    tyLeDaCoc: number | string
    dangSua: number
    tyLeDangSua: number | string
    ngung: number
    tyLeNgung: number | string
  }
  tyLeLapDayLichSu: Array<{
    ky: string
    tyLe: number | string
    soPhongThue: number
    tongPhong: number
    duDuLieu: boolean
  }>
  soSanhToaNha: Array<{
    toaNhaId: number
    tenToaNha: string
    doanhThuPhatHanh: number | string
    thucThu: number | string
    congNo: number | string
    tyLeLapDay: number | string
    tongSoPhong: number
    soPhongDangThue: number
    chiPhiBaoTri: number | string
  }>
  tieuThuDienNuoc: {
    dien: Array<{ kyId: number | null; nhan: string; phong: number | string; dungChung: number | string; tong: number | string; donVi: string }>
    nuoc: Array<{ kyId: number | null; nhan: string; phong: number | string; dungChung: number | string; tong: number | string; donVi: string }>
  }
  tuoiNo: {
    chuaDenHan: { soLuong: number; soTien: number | string }
    quaHan1Den7: { soLuong: number; soTien: number | string }
    quaHan8Den30: { soLuong: number; soTien: number | string }
    quaHanTren30: { soLuong: number; soTien: number | string }
  }
  chiPhiBaoTri: Array<{
    thang: string
    nhan: string
    chiPhi: number | string
    soSuCo: number
  }>
  dienNuocDungChung: {
    khuVucChung: Array<{
      diemDoId: number
      maCongTo: string
      tenCongTo: string
      khuVuc: string
      donVi: string
      donGiaMua: number | string
      mucTieuThu: number | string
      chiPhi: number | string
    }>
    doiSoat: {
      trangThai: string
      mucTong: number | string | null
      mucPhong: number | string | null
      mucChungDoRieng: number | string | null
      chenhLech: number | string | null
      donVi: string
      nguongChoPhep: number | string
      vuotNguong: boolean
      ghiChu: string
      toaNhaId?: number | null
      tenToaNha?: string | null
      kyId?: number | null
      tenKy?: string | null
    } | null
    chiPhiUocTinh: number | string
  }
}

export type ThongTinDashboardQuanLy = {
  toaNhaId: number | null
  tenToaNha: string
  thoiDiemCapNhat: string
  kpi: {
    khoanConPhaiThu: number | string
    soHoaDonQuaHan: number
    tienQuaHan: number | string
    soPhongDangThue: number
    soPhongTrong: number
    soPhongDangSua: number
    tongSoPhong: number
    tyLeLapDay: number | string
    soCongToChuaGhi: number
    soSuCoCanXuLy: number
    soCanhBaoDienNuocDangMo: number
  }
  canhBaoDienNuoc: Array<{
    id: number
    toaNhaId: number
    tenToaNha: string
    diemDoId: number | null
    tenDiemDo: string | null
    phongId: number | null
    soPhong: string | null
    kyId: number
    tenKy: string
    loaiDichVu: string
    loaiCanhBao: string
    mucTieuThuKyNay: number | string | null
    mucThamChieu: number | string | null
    mucTang: number | string | null
    tyLeTang: number | string | null
    lyDo: string
    trangThai: string
    nguoiXacNhan: string | null
    ghiChuXuLy: string | null
    thoiDiemTao: string | null
    duongDanHanhDong: string
  }>
  coCauPhong: ThongTinDashboardChu['coCauPhong']
  tuoiNo: ThongTinDashboardChu['tuoiNo']
  congToChuaGhi: {
    kyHienTaiId: number | null
    tenKyHienTai: string
    tongSoCongTo: number
    soCongToDaGhi: number
    soCongToChuaGhi: number
    danhSachChuaGhi: Array<{
      viTriId: number
      tenViTri: string
      toaNhaId: number
      tenToaNha: string
      tenDichVu: string
      donVi: string
      loaiDiemDo: string
      kyId: number
      chiSoCuoiKyTruoc?: number | string | null
    }>
  }
  dienNuocDungChung: ThongTinDashboardChu['dienNuocDungChung']
  lichHenSapToi: Array<{
    id: number
    hoTen: string
    soDienThoai: string
    soPhong: string
    thoiGian: string
    loai: string
    trangThai: string
  }>
}

export async function fetchDashboardChu(
  token: string,
  toaNhaId?: number | null,
  tuNgay?: string,
  denNgay?: string,
  tatCa = false
): Promise<ThongTinDashboardChu> {
  const query = new URLSearchParams()
  if (toaNhaId) query.set('toaNhaId', String(toaNhaId))
  if (tatCa) {
    query.set('tatCa', 'true')
  } else {
    if (tuNgay) query.set('tuNgay', tuNgay)
    if (denNgay) query.set('denNgay', denNgay)
  }

  const response = await fetch(`/api/dashboard/chu?${query.toString()}`, {
    headers: authorizationHeaders(token),
  })
  if (!response.ok) {
    throw await toApiError(response, 'Không thể tải dashboard chủ nhà.')
  }
  return response.json()
}

export async function fetchDashboardQuanLy(
  token: string,
  toaNhaId?: number | null
): Promise<ThongTinDashboardQuanLy> {
  const query = new URLSearchParams()
  if (toaNhaId) query.set('toaNhaId', String(toaNhaId))

  const response = await fetch(`/api/dashboard/quan-ly?${query.toString()}`, {
    headers: authorizationHeaders(token),
  })
  if (!response.ok) {
    throw await toApiError(response, 'Không thể tải dashboard quản lý.')
  }
  return response.json()
}

export async function fetchCanhBaoTieuThu(
  token: string,
  toaNhaId?: number | null,
  trangThai?: string
): Promise<ThongTinDashboardQuanLy['canhBaoDienNuoc']> {
  const query = new URLSearchParams()
  if (toaNhaId) query.set('toaNhaId', String(toaNhaId))
  if (trangThai) query.set('trangThai', trangThai)

  const response = await fetch(`/api/canh-bao-tieu-thu?${query.toString()}`, {
    headers: authorizationHeaders(token),
  })
  if (!response.ok) {
    throw await toApiError(response, 'Không thể tải danh sách cảnh báo tiêu thụ.')
  }
  return response.json()
}

export async function capNhatCanhBaoTieuThu(
  token: string,
  id: number,
  trangThai: string,
  ghiChu?: string
): Promise<void> {
  const response = await fetch(`/api/canh-bao-tieu-thu/${id}/trang-thai`, {
    method: 'POST',
    headers: { ...authorizationHeaders(token), 'Content-Type': 'application/json' },
    body: JSON.stringify({ trangThai, ghiChu: ghiChu || '' }),
  })
  if (!response.ok) {
    throw await toApiError(response, 'Không thể cập nhật trạng thái cảnh báo.')
  }
}

export type YeuCauGhiChiSoDungChung = {
  diemDoId: number
  kyId: number
  chiSoDau?: number | null
  chiSoCuoi: number
  coThayCongTo?: boolean
  chiSoCuoiCongToCu?: number | null
  chiSoDauCongToMoi?: number | null
  ghiChu?: string | null
}

export type ChiSoDungChungDto = {
  id: number
  diemDoId: number
  maCongTo: string
  tenCongTo: string
  khuVuc: string
  loaiDichVu: string
  kyId: number
  tenKy: string
  chiSoDau: number | null
  chiSoCuoi: number | null
  coThayCongTo: boolean
  chiSoCuoiCongToCu: number | null
  chiSoDauCongToMoi: number | null
  mucTieuThu: number | null
  donVi: string
  ngayGhi: string | null
  nguoiGhi: string | null
  ghiChu: string | null
}

export async function ghiChiSoDungChung(
  token: string,
  payload: YeuCauGhiChiSoDungChung
): Promise<void> {
  const response = await fetch('/api/cong-to-dung-chung/ghi-chi-so', {
    method: 'POST',
    headers: { ...authorizationHeaders(token), 'Content-Type': 'application/json' },
    body: JSON.stringify({
      diemDoId: payload.diemDoId,
      kyId: payload.kyId,
      chiSoDau: payload.chiSoDau != null ? payload.chiSoDau : null,
      chiSoCuoi: payload.chiSoCuoi,
      coThayCongTo: Boolean(payload.coThayCongTo),
      chiSoCuoiCongToCu: payload.chiSoCuoiCongToCu != null ? payload.chiSoCuoiCongToCu : null,
      chiSoDauCongToMoi: payload.chiSoDauCongToMoi != null ? payload.chiSoDauCongToMoi : null,
      ghiChu: payload.ghiChu || '',
    }),
  })
  if (!response.ok) {
    throw await toApiError(response, 'Không thể ghi chỉ số công tơ dùng chung.')
  }
}

export async function fetchChiSoDungChung(token: string, kyId: number): Promise<ChiSoDungChungDto[]> {
  const response = await fetch(`/api/cong-to-dung-chung/chi-so?kyId=${kyId}`, {
    headers: authorizationHeaders(token),
  })
  if (!response.ok) {
    throw await toApiError(response, 'Không thể tải chỉ số dùng chung.')
  }
  return response.json()
}

export async function fetchDoiSoatDienNuoc(
  token: string,
  toaNhaId: number,
  kyId: number,
  loaiDichVu = 'DIEN'
): Promise<any> {
  const response = await fetch(
    `/api/cong-to-dung-chung/doi-soat?toaNhaId=${toaNhaId}&kyId=${kyId}&loaiDichVu=${loaiDichVu}`,
    { headers: authorizationHeaders(token) }
  )
  if (!response.ok) {
    throw await toApiError(response, 'Không thể tải kết quả đối soát điện nước.')
  }
  return response.json()
}






// ---- S8: thành viên, mã tham gia, nền tảng ----
export type DongThanhVien = { id: number | null; hoTen: string | null; emailChe: string; vaiTro: string; toaNhaIds: number[]; trangThai: 'HOAT_DONG' | 'BI_KHOA' | 'CHO_NHAN' | 'CHO_DUYET'; nguoiMoi: string | null; laChinhMinh: boolean }
export type DongMaThamGia = { id: number; maCuoi: string; vaiTro: string; toaNhaId: number | null; tenToa: string | null; nguoiThueId: number | null; tenNguoiThue: string | null; soLanDaDung: number; soLanToiDa: number; hetHan: string; trangThai: 'CON_DUNG' | 'DA_THU_HOI' | 'HET_HAN' | 'DUNG_HET'; nguoiTao: string; canDuyet: boolean; ghiChu: string | null }
export type YeuCauTaoMa = { vaiTro: string; toaNhaId?: number | null; nguoiThueId?: number | null; soLanToiDa?: number; hanNgay?: number; canDuyet?: boolean }
export type MaVuaTao = { id: number; ma: string; lienKet: string; hetHan: string }
export type ToChucNenTang = { id: number; ma: string; ten: string; taoLuc: string; trangThai: 'HOAT_DONG' | 'BI_KHOA'; lyDoKhoa: string | null; soToaNha: number; soPhong: number; thanhVienTheoVai: Record<string, number>; dangNhapGanNhat: string | null }
export type SoLieuNenTang = { toChucTheoTrangThai: Record<string, number>; taiKhoanMoi7Ngay: number; taiKhoanMoi30Ngay: number; toChucMoi7Ngay: number; toChucMoi30Ngay: number; toChucCoDangNhap7Ngay: number }

async function goiS8<T>(token: string, method: string, url: string, loi: string, body?: unknown): Promise<T> {
  const response = await fetch(url, { method, headers: body === undefined ? authorizationHeaders(token) : jsonAuthorizationHeaders(token), body: body === undefined ? undefined : JSON.stringify(body) })
  if (!response.ok) throw await toApiError(response, loi)
  return (response.status === 204 ? undefined : await response.json()) as T
}

export const fetchThanhVien = (token: string) => goiS8<DongThanhVien[]>(token, 'GET', '/api/thanh-vien', 'Không thể tải danh sách thành viên.')
export const moiThanhVien = (token: string, y: { email: string; vaiTro: string; toaNhaId?: number | null; nguoiThueId?: number | null }) => goiS8<{ daGui: boolean }>(token, 'POST', '/api/thanh-vien/moi', 'Không thể gửi lời mời.', y)
export const hanhDongThanhVien = (token: string, id: number, viec: 'duyet' | 'tu-choi' | 'khoa' | 'mo-khoa') => goiS8<void>(token, 'POST', `/api/thanh-vien/${id}/${viec}`, 'Không thể thực hiện thao tác.')
export const doiToaThanhVien = (token: string, id: number, toaNhaIds: number[]) => goiS8<void>(token, 'PUT', `/api/thanh-vien/${id}/toa-nha`, 'Không thể đổi toà.', { toaNhaIds })
export const capLaiMatKhauThanhVien = (token: string, id: number) => goiS8<{ lienKet: string }>(token, 'POST', `/api/thanh-vien/${id}/cap-lai-mat-khau`, 'Không thể cấp link đặt lại mật khẩu.')
export const fetchMaThamGia = (token: string) => goiS8<DongMaThamGia[]>(token, 'GET', '/api/ma-tham-gia', 'Không thể tải danh sách mã tham gia.')
export const taoMaThamGia = (token: string, y: YeuCauTaoMa) => goiS8<MaVuaTao>(token, 'POST', '/api/ma-tham-gia', 'Không thể tạo mã tham gia.', y)
export const thuHoiMaThamGia = (token: string, id: number) => goiS8<void>(token, 'POST', `/api/ma-tham-gia/${id}/thu-hoi`, 'Không thể thu hồi mã.')
export const fetchToChucNenTang = (token: string) => goiS8<ToChucNenTang[]>(token, 'GET', '/api/nen-tang/to-chuc', 'Không thể tải danh sách tổ chức.') // tìm/lọc làm phía client trong DataTable (shortcut: đổi sang ?q=&trangThai= khi > vài trăm tổ chức)
export const khoaToChuc = (token: string, id: number, lyDo: string) => goiS8<void>(token, 'POST', `/api/nen-tang/to-chuc/${id}/khoa`, 'Không thể khoá tổ chức.', { lyDo })
export const moKhoaToChuc = (token: string, id: number) => goiS8<void>(token, 'POST', `/api/nen-tang/to-chuc/${id}/mo-khoa`, 'Không thể mở khoá tổ chức.')
export const fetchSoLieuNenTang = (token: string) => goiS8<SoLieuNenTang>(token, 'GET', '/api/nen-tang/so-lieu', 'Không thể tải số liệu nền tảng.')
