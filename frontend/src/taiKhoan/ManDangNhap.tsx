import { useEffect, useRef, useState, type FormEvent } from 'react'
import { login, type DangNhapResponse } from '../api'
import { dangKy, datLaiMatKhau, quenMatKhau, xacThucEmail, xemMaXacThuc } from './apiTaiKhoan'
import { KhungTaiKhoan, OMatKhau, type TrangTaiKhoanProps } from './KhungTaiKhoan'
import { docMaTuHash, ghiEmailLoiMoi, LOI_MOI, theoLoiMoi, TIEP_TUC_LOI_MOI, xoaMaDaCat } from './phien'

const loiTu = (e: unknown) => (e instanceof Error ? e.message : 'Không thực hiện được. Thử lại sau.')
const MA_HONG = 'Link này không dùng được. Có thể đã hết hạn hoặc đã dùng rồi.'
type VaoPhien = (res: DangNhapResponse, den?: string) => Promise<void>
const veLoiMoi = { href: TIEP_TUC_LOI_MOI, nhan: 'Quay lại lối mã mời' }
const AN_TOAN_MAT_KHAU = 'Lumor không bao giờ hỏi mật khẩu qua email hay tin nhắn.'

function useLoiMoi() {
  const tuLoiMoi = theoLoiMoi()
  useEffect(() => { if (!tuLoiMoi) xoaMaDaCat() }, [tuLoiMoi])
  return tuLoiMoi
}

function usePhatLoi() {
  const [loi, setLoi] = useState<string | null>(null)
  const [dang, setDang] = useState(false)
  const chay = (viec: () => Promise<void>) => async (e?: FormEvent) => {
    e?.preventDefault()
    setDang(true); setLoi(null)
    try { await viec() } catch (err) { setLoi(loiTu(err)) } finally { setDang(false) }
  }
  return { loi, dang, chay }
}
const Loi = ({ loi, id = 'tk-loi' }: { loi: string | null; id?: string }) => (loi ? <p className="loi" id={id} role="alert">{loi}</p> : null)

export function ManDangNhap({ onClick, vaoPhien, dangTaiPhien, healthError }: TrangTaiKhoanProps & { vaoPhien: VaoPhien; dangTaiPhien: boolean; healthError: string | null }) {
  useEffect(() => { document.title = 'Đăng nhập — Lumor' }, [])
  const [dinhDanh, setDinhDanh] = useState('')
  const [matKhau, setMatKhau] = useState('')
  const { loi, dang, chay } = usePhatLoi()
  const tuLoiMoi = useLoiMoi()
  const suffix = tuLoiMoi ? LOI_MOI : ''
  return <KhungTaiKhoan onClick={onClick} tieuDe="Đăng nhập" quayLai={tuLoiMoi ? veLoiMoi : undefined}
    moTa={tuLoiMoi ? 'Đăng nhập để quay lại kiểm tra lời mời của bạn.' : undefined}>
    {healthError ? <p className="loi" role="alert">Mất kết nối máy chủ: {healthError}</p> : null}
    {dangTaiPhien ? <p role="status">Đang kiểm tra phiên đăng nhập…</p> : (
      <form className="form" aria-labelledby="auth-title" onSubmit={chay(async () => { await vaoPhien(await login({ dinhDanh: dinhDanh.trim(), matKhau }), tuLoiMoi ? TIEP_TUC_LOI_MOI : undefined) })}>
        <div className="o">
          <label htmlFor="dn-ten">Email</label>
          <input id="dn-ten" type="text" autoComplete="username" required value={dinhDanh} onChange={(e) => setDinhDanh(e.target.value)} />
        </div>
        <div className="o">
          <label htmlFor="dn-mk">Mật khẩu</label>
          <input id="dn-mk" type="password" autoComplete="current-password" required value={matKhau} onChange={(e) => setMatKhau(e.target.value)} aria-invalid={loi ? true : undefined} aria-describedby={loi ? 'dn-loi' : undefined} />
          <Loi loi={loi} id="dn-loi" />
        </div>
        <p className="form-foot"><a href={`/quen-mat-khau${suffix}`}>Quên mật khẩu?</a></p>
        <button className="pill" type="submit" disabled={dang}>{dang ? 'Đang đăng nhập…' : 'Đăng nhập'}</button>
        <p className="form-foot">Chưa có tài khoản? <a href={`/dang-ky${suffix}`}>Tạo tài khoản</a></p>
        <p className="form-foot"><a href="/tim-phong">Chỉ đang tìm phòng? Không cần đăng nhập</a></p>
      </form>
    )}
  </KhungTaiKhoan>
}

export function ManDangKy({ onClick }: TrangTaiKhoanProps) {
  useEffect(() => { document.title = 'Tạo tài khoản — Lumor' }, [])
  const [f, setF] = useState({ hoTen: '', email: '', soDienThoai: '' })
  const [daGui, setDaGui] = useState(false)
  const { loi, dang, chay } = usePhatLoi()
  const tuLoiMoi = useLoiMoi()
  const o = (k: keyof typeof f) => ({ value: f[k], onChange: (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value }) })
  return <KhungTaiKhoan onClick={onClick} tieuDe={daGui ? 'Kiểm tra email của bạn' : 'Tạo tài khoản Lumor'} buoc={daGui ? 2 : 1} quayLai={tuLoiMoi ? veLoiMoi : undefined}
    moTa={daGui ? 'Xác thực địa chỉ email để đặt mật khẩu.' : 'Dùng email của bạn. Sau khi xác thực, bạn mới cần đặt mật khẩu.'}>
    {daGui ? (
      // Một phản hồi cho mọi email, không lộ tài khoản đã tồn tại.
      <div className="form" role="status">
        <p>Nếu email hợp lệ, Lumor vừa gửi link xác nhận tới hộp thư của bạn. Bấm link trong thư để đặt mật khẩu. Link dùng được 24 giờ.</p>
        {tuLoiMoi ? <p className="helper">Mở link xác thực trong tab này để tiếp tục lời mời. Nếu dùng tab khác, mở lại lời mời sau khi đăng nhập.</p> : null}
        <p className="form-foot">Không thấy thư? Xem mục Thư rác, hoặc <button type="button" className="text-button" onClick={() => setDaGui(false)}>nhập lại email</button>.</p>
      </div>
    ) : (
      <form className="form" aria-labelledby="auth-title" onSubmit={chay(async () => {
        const email = f.email.trim()
        await dangKy({ hoTen: f.hoTen.trim(), email, ...(f.soDienThoai.trim() ? { soDienThoai: f.soDienThoai.trim() } : {}) })
        if (tuLoiMoi) ghiEmailLoiMoi(email)
        setDaGui(true)
      })}>
        <div className="o"><label htmlFor="dk-ten">Họ và tên</label><input id="dk-ten" type="text" autoComplete="name" required {...o('hoTen')} /></div>
        <div className="o"><label htmlFor="dk-email">Email</label><input id="dk-email" type="email" autoComplete="email" inputMode="email" required {...o('email')} /></div>
        <div className="o"><label htmlFor="dk-sdt">Số điện thoại (không bắt buộc)</label><input id="dk-sdt" type="tel" autoComplete="tel" inputMode="tel" {...o('soDienThoai')} /></div>
        <Loi loi={loi} />
        <button className="pill" type="submit" disabled={dang}>{dang ? 'Đang gửi…' : 'Tạo tài khoản'}</button>
        <p className="form-foot">Đã có tài khoản? <a href={`/dang-nhap${tuLoiMoi ? LOI_MOI : ''}`}>Đăng nhập</a></p>
      </form>
    )}
  </KhungTaiKhoan>
}

/** Hai ô mật khẩu giống nhau (hiện/ẩn) dùng cho đặt mật khẩu lần đầu và đặt lại. */
function FormMatKhauMoi({ nhanNut, onGui, dang, loi }: { nhanNut: string; onGui: (mk: string) => Promise<void>; dang: boolean; loi: string | null }) {
  const [mk, setMk] = useState('')
  const [lai, setLai] = useState('')
  const [khop, setKhop] = useState<string | null>(null)
  return (
    <form className="form" onSubmit={(e) => { e.preventDefault(); if (mk !== lai) { setKhop('Hai mật khẩu chưa giống nhau.'); return } setKhop(null); void onGui(mk) }}>
      <OMatKhau id="mk-moi" nhan="Mật khẩu" autoComplete="new-password" value={mk} onChange={setMk} gyId="mk-gy" gy="Ít nhất 8 ký tự." />
      <OMatKhau id="mk-lai" nhan="Nhập lại mật khẩu" autoComplete="new-password" value={lai} onChange={setLai} />
      <Loi loi={khop ?? loi} />
      <button className="pill" type="submit" disabled={dang}>{dang ? 'Đang lưu…' : nhanNut}</button>
    </form>
  )
}

export function ManXacThucEmail({ onClick, vaoPhien }: TrangTaiKhoanProps & { vaoPhien: VaoPhien }) {
  useEffect(() => { document.title = 'Đặt mật khẩu — Lumor' }, [])
  const [ma, setMa] = useState<string | null>(null)
  const [emailChe, setEmailChe] = useState<string | null>(null)
  const [tt, setTt] = useState<'cho' | 'hong'>('cho')
  const daDoc = useRef(false) // StrictMode chạy effect hai lần; hash chỉ đọc được một lần
  const { loi, dang, chay } = usePhatLoi()
  useEffect(() => {
    if (daDoc.current) return
    daDoc.current = true
    const m = docMaTuHash()
    if (!m) { setTt('hong'); return }
    setMa(m)
    xemMaXacThuc(m).then((r) => setEmailChe(r.emailChe), () => setTt('hong'))
  }, [])
  const hong = tt === 'hong'
  return <KhungTaiKhoan onClick={onClick} tieuDe={hong ? 'Link không dùng được' : 'Đặt mật khẩu'} buoc={emailChe ? 3 : undefined}
    moTa={emailChe ? <>Email <strong>{emailChe}</strong> đã được xác nhận. Đặt mật khẩu để hoàn tất tài khoản.</> : AN_TOAN_MAT_KHAU}>
    {emailChe && ma ? <FormMatKhauMoi nhanNut="Lưu và tiếp tục" dang={dang} loi={loi} onGui={(mk) => chay(async () => { await vaoPhien(await xacThucEmail(ma, mk)) })()} />
      : hong ? <div className="form"><p role="alert">{MA_HONG}</p><a className="pill" href="/dang-ky">Tạo tài khoản lại</a></div>
        : <p role="status">Đang kiểm tra link…</p>}
  </KhungTaiKhoan>
}

export function ManQuenMatKhau({ onClick }: TrangTaiKhoanProps) {
  useEffect(() => { document.title = 'Quên mật khẩu — Lumor' }, [])
  const [email, setEmail] = useState('')
  const [daGui, setDaGui] = useState(false)
  const { loi, dang, chay } = usePhatLoi()
  const tuLoiMoi = useLoiMoi()
  const veDangNhap = `/dang-nhap${tuLoiMoi ? LOI_MOI : ''}`
  return <KhungTaiKhoan onClick={onClick} tieuDe={daGui ? 'Kiểm tra email của bạn' : 'Quên mật khẩu'}
    moTa="Nhập email của tài khoản. Lumor gửi link để bạn đặt mật khẩu mới."
    quayLai={{ href: veDangNhap, nhan: 'Quay lại đăng nhập' }}>
    {daGui ? <div className="form" role="status"><p>Nếu email có tài khoản, Lumor vừa gửi link đặt lại mật khẩu. Link dùng được một lần.</p><a className="pill soft" href={veDangNhap}>Về đăng nhập</a></div> : (
      <form className="form" aria-labelledby="auth-title" onSubmit={chay(async () => { await quenMatKhau(email.trim()); setDaGui(true) })}>
        <div className="o"><label htmlFor="qm-email">Email</label><input id="qm-email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></div>
        <Loi loi={loi} />
        <button className="pill" type="submit" disabled={dang}>{dang ? 'Đang gửi…' : 'Gửi link đặt lại'}</button>
      </form>
    )}
  </KhungTaiKhoan>
}

export function ManDatLaiMatKhau({ onClick }: TrangTaiKhoanProps) {
  useEffect(() => { document.title = 'Đặt lại mật khẩu — Lumor' }, [])
  const [ma, setMa] = useState<string | null>(null)
  const [xong, setXong] = useState(false)
  const [daDocHash, setDaDocHash] = useState(false)
  const daDoc = useRef(false)
  const { loi, dang, chay } = usePhatLoi()
  useEffect(() => { if (daDoc.current) return; daDoc.current = true; setMa(docMaTuHash()); setDaDocHash(true) }, [])
  const hong = daDocHash && !ma
  return <KhungTaiKhoan onClick={onClick} tieuDe={xong ? 'Đã đặt lại mật khẩu' : hong ? 'Link không dùng được' : 'Đặt lại mật khẩu'} moTa={AN_TOAN_MAT_KHAU}>
    {xong ? <div className="form" role="status"><p>Đăng nhập bằng mật khẩu mới.</p><a className="pill" href="/dang-nhap">Đăng nhập</a></div>
      : ma ? <FormMatKhauMoi nhanNut="Lưu mật khẩu mới" dang={dang} loi={loi} onGui={(mk) => chay(async () => { await datLaiMatKhau(ma, mk); setXong(true) })()} />
        : hong ? <div className="form"><p role="alert">{MA_HONG}</p><a className="pill" href="/quen-mat-khau">Gửi link mới</a></div> : null}
  </KhungTaiKhoan>
}
