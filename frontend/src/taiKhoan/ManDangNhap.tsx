import { useEffect, useRef, useState, type FormEvent } from 'react'
import { login, type DangNhapResponse } from '../api'
import { dangKy, datLaiMatKhau, quenMatKhau, xacThucEmail, xemMaXacThuc } from './apiTaiKhoan'
import { KhungTaiKhoan, LinkTimPhong, OMatKhau, type TrangTaiKhoanProps } from './KhungTaiKhoan'
import { docMaTuHash } from './phien'

const loiTu = (e: unknown) => (e instanceof Error ? e.message : 'Không thực hiện được. Thử lại sau.')
const MA_HONG = 'Link này không dùng được. Có thể đã hết hạn hoặc đã dùng rồi.'
type VaoPhien = (res: DangNhapResponse) => Promise<void>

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
  return (
    <KhungTaiKhoan onClick={onClick} nav={<a className="lk" href="/dang-ky">Tạo tài khoản</a>}
      phai={<LinkTimPhong chu="Chỉ đang tìm phòng? Không cần đăng nhập" />}>
      <div className="tk-than">
        <h1 id="auth-title">Đăng nhập</h1>
        {healthError ? <p className="loi" role="alert">Mất kết nối máy chủ: {healthError}</p> : null}
        {dangTaiPhien ? <p aria-live="polite">Đang kiểm tra phiên đăng nhập…</p> : (
          <form aria-labelledby="auth-title" onSubmit={chay(async () => { await vaoPhien(await login({ dinhDanh: dinhDanh.trim(), matKhau })) })}>
            <div className="o">
              <label htmlFor="dn-ten">Email</label>
              <input id="dn-ten" type="text" autoComplete="username" required value={dinhDanh} onChange={(e) => setDinhDanh(e.target.value)} />
            </div>
            <div className="o">
              <div className="tk-hang"><label htmlFor="dn-mk">Mật khẩu</label><a className="lk" href="/quen-mat-khau">Quên mật khẩu?</a></div>
              <input id="dn-mk" type="password" autoComplete="current-password" required value={matKhau} onChange={(e) => setMatKhau(e.target.value)} aria-invalid={loi ? true : undefined} aria-describedby={loi ? 'dn-loi' : undefined} />
              <Loi loi={loi} id="dn-loi" />
            </div>
            <button className="nut nut-lon nut-day" type="submit" disabled={dang}>{dang ? 'Đang đăng nhập…' : 'Đăng nhập'}</button>
          </form>
        )}
        <p className="nho">Chưa có tài khoản? <a href="/dang-ky">Tạo tài khoản miễn phí</a></p>
      </div>
    </KhungTaiKhoan>
  )
}

export function ManDangKy({ onClick }: TrangTaiKhoanProps) {
  useEffect(() => { document.title = 'Tạo tài khoản — Lumor' }, [])
  const [f, setF] = useState({ hoTen: '', email: '', soDienThoai: '' })
  const [daGui, setDaGui] = useState(false)
  const { loi, dang, chay } = usePhatLoi()
  const o = (k: keyof typeof f) => ({ value: f[k], onChange: (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value }) })
  return (
    <KhungTaiKhoan onClick={onClick} nav={<a className="lk" href="/dang-nhap">Đăng nhập</a>}
      phai={<><h2 className="t2">Ba bước là vào việc.</h2><ol><li>Nhập họ tên và email.</li><li>Bấm link trong thư xác nhận, đặt mật khẩu.</li><li>Tạo tổ chức của bạn, hoặc nhập mã tham gia được gửi.</li></ol><LinkTimPhong chu="Chỉ đang tìm phòng? Không cần tài khoản" /></>}>
      {daGui ? (
        // Cùng một màn cho mọi email: không lộ email đã có tài khoản hay chưa.
        <div className="tk-than" role="status">
          <h1>Kiểm tra email của bạn</h1>
          <p>Nếu email hợp lệ, Lumor vừa gửi link xác nhận tới hộp thư của bạn. Bấm link trong thư để đặt mật khẩu. Link dùng được 24 giờ.</p>
          <p className="nho">Không thấy thư? Xem mục Thư rác, hoặc <a href="/dang-ky" onClick={() => setDaGui(false)}>nhập lại email</a>.</p>
        </div>
      ) : (
        <div className="tk-than">
          <h1>Tạo tài khoản</h1>
          <p>Tài khoản là của riêng bạn. Chủ nhà, quản lý, thợ hay người thuê đều bắt đầu ở đây.</p>
          <form onSubmit={chay(async () => { await dangKy({ hoTen: f.hoTen.trim(), email: f.email.trim(), ...(f.soDienThoai.trim() ? { soDienThoai: f.soDienThoai.trim() } : {}) }); setDaGui(true) })}>
            <div className="o"><label htmlFor="dk-ten">Họ và tên</label><input id="dk-ten" type="text" autoComplete="name" required {...o('hoTen')} /></div>
            <div className="o">
              <label htmlFor="dk-email">Email</label>
              <input id="dk-email" type="email" autoComplete="email" inputMode="email" required aria-describedby="dk-email-gy" {...o('email')} />
              <p className="nho" id="dk-email-gy">Lumor gửi link xác nhận tới email này. Bạn đặt mật khẩu sau khi bấm link.</p>
            </div>
            <div className="o"><label htmlFor="dk-sdt">Số điện thoại (không bắt buộc)</label><input id="dk-sdt" type="tel" autoComplete="tel" inputMode="tel" {...o('soDienThoai')} /></div>
            <Loi loi={loi} />
            <button className="nut nut-lon nut-day" type="submit" disabled={dang}>{dang ? 'Đang gửi…' : 'Tạo tài khoản'}</button>
          </form>
          <p className="nho">Đã có tài khoản? <a href="/dang-nhap">Đăng nhập</a></p>
        </div>
      )}
    </KhungTaiKhoan>
  )
}

/** Hai ô mật khẩu giống nhau (hiện/ẩn) dùng cho đặt mật khẩu lần đầu và đặt lại. */
function FormMatKhauMoi({ nhanNut, onGui, dang, loi }: { nhanNut: string; onGui: (mk: string) => Promise<void>; dang: boolean; loi: string | null }) {
  const [mk, setMk] = useState('')
  const [lai, setLai] = useState('')
  const [khop, setKhop] = useState<string | null>(null)
  return (
    <form onSubmit={(e) => { e.preventDefault(); if (mk !== lai) { setKhop('Hai mật khẩu chưa giống nhau.'); return } setKhop(null); void onGui(mk) }}>
      <OMatKhau id="mk-moi" nhan="Mật khẩu" autoComplete="new-password" value={mk} onChange={setMk} gyId="mk-gy" gy="Ít nhất 8 ký tự." />
      <OMatKhau id="mk-lai" nhan="Nhập lại mật khẩu" autoComplete="new-password" value={lai} onChange={setLai} />
      <Loi loi={khop ?? loi} />
      <button className="nut nut-lon nut-day" type="submit" disabled={dang}>{dang ? 'Đang lưu…' : nhanNut}</button>
    </form>
  )
}

const phaiNgan = <><h2 className="t2">Một tài khoản cho mọi nơi bạn tham gia.</h2><p>Mật khẩu chỉ có bạn biết. Lumor không bao giờ hỏi mật khẩu qua email hay tin nhắn.</p></>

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
  return (
    <KhungTaiKhoan onClick={onClick} nav={<a className="lk" href="/dang-nhap">Đăng nhập</a>} phai={phaiNgan}>
      <div className="tk-than">
        {emailChe && ma ? <>
          <h1>Đặt mật khẩu</h1>
          <p>Email <strong>{emailChe}</strong> đã được xác nhận. Đặt mật khẩu để hoàn tất tài khoản.</p>
          <FormMatKhauMoi nhanNut="Lưu và tiếp tục" dang={dang} loi={loi} onGui={(mk) => chay(async () => { await vaoPhien(await xacThucEmail(ma, mk)) })()} />
        </> : tt === 'hong' ? <>
          <h1>Link không dùng được</h1>
          <p role="alert">{MA_HONG}</p>
          <a className="nut nut-lon nut-day" href="/dang-ky">Tạo tài khoản lại</a>
        </> : <p aria-live="polite">Đang kiểm tra link…</p>}
      </div>
    </KhungTaiKhoan>
  )
}

export function ManQuenMatKhau({ onClick }: TrangTaiKhoanProps) {
  useEffect(() => { document.title = 'Quên mật khẩu — Lumor' }, [])
  const [email, setEmail] = useState('')
  const [daGui, setDaGui] = useState(false)
  const { loi, dang, chay } = usePhatLoi()
  return (
    <KhungTaiKhoan onClick={onClick} nav={<a className="lk" href="/dang-nhap">Đăng nhập</a>} phai={phaiNgan}>
      {daGui ? (
        <div className="tk-than" role="status">
          <h1>Kiểm tra email của bạn</h1>
          <p>Nếu email có tài khoản, Lumor vừa gửi link đặt lại mật khẩu. Link dùng được một lần.</p>
          <a className="lk" href="/dang-nhap">Về đăng nhập</a>
        </div>
      ) : (
        <div className="tk-than">
          <h1>Quên mật khẩu</h1>
          <p>Nhập email của tài khoản. Lumor gửi link để bạn đặt mật khẩu mới.</p>
          <form onSubmit={chay(async () => { await quenMatKhau(email.trim()); setDaGui(true) })}>
            <div className="o"><label htmlFor="qm-email">Email</label><input id="qm-email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></div>
            <Loi loi={loi} />
            <button className="nut nut-lon nut-day" type="submit" disabled={dang}>{dang ? 'Đang gửi…' : 'Gửi link đặt lại'}</button>
          </form>
        </div>
      )}
    </KhungTaiKhoan>
  )
}

export function ManDatLaiMatKhau({ onClick }: TrangTaiKhoanProps) {
  useEffect(() => { document.title = 'Đặt lại mật khẩu — Lumor' }, [])
  const [ma, setMa] = useState<string | null>(null)
  const [xong, setXong] = useState(false)
  const [daDocHash, setDaDocHash] = useState(false)
  const daDoc = useRef(false)
  const { loi, dang, chay } = usePhatLoi()
  useEffect(() => { if (daDoc.current) return; daDoc.current = true; setMa(docMaTuHash()); setDaDocHash(true) }, [])
  return (
    <KhungTaiKhoan onClick={onClick} nav={<a className="lk" href="/dang-nhap">Đăng nhập</a>} phai={phaiNgan}>
      <div className="tk-than">
        {xong ? <div role="status"><h1>Đã đặt lại mật khẩu</h1><p>Đăng nhập bằng mật khẩu mới.</p><a className="nut nut-lon nut-day" href="/dang-nhap">Đăng nhập</a></div>
          : ma ? <>
            <h1>Đặt lại mật khẩu</h1>
            <FormMatKhauMoi nhanNut="Lưu mật khẩu mới" dang={dang} loi={loi} onGui={(mk) => chay(async () => { await datLaiMatKhau(ma, mk); setXong(true) })()} />
          </> : daDocHash ? <><h1>Link không dùng được</h1><p role="alert">{MA_HONG}</p><a className="nut nut-lon nut-day" href="/quen-mat-khau">Gửi link mới</a></> : null}
      </div>
    </KhungTaiKhoan>
  )
}
