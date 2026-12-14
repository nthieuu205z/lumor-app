import { useEffect, useRef, useState, type FormEvent, type MouseEvent, type ReactNode } from 'react'
import { ApiError, TEN_VAI_TRO, type DangChon } from '../api'
import { layToChucCuaToi, nhanLoiMoi, taoToChuc, thamGia, tuChoiLoiMoi, xemMaThamGia, type ThanhVienCuaToi, type XemTruocMa } from './apiTaiKhoan'
import '../congKhai/landing.css'
import { chuanHoaMa, catMaThamGia, docMaTuHash, layMaDaCat, xoaMaDaCat } from './phien'

export type PhienMoi = { token: string; dangChon: DangChon | null }
export type VaoPhien = (res: PhienMoi, den?: string) => Promise<void>
type Props = { token: string; hoTen: string; vaoPhien: VaoPhien; onLogout: () => void; onClick: (e: MouseEvent<HTMLElement>) => void }

const loiTu = (e: unknown) => (e instanceof Error ? e.message : 'Không thực hiện được. Thử lại sau.')
const vaiTen = (v: string) => TEN_VAI_TRO[v] ?? v

function KhungBatDau({ hoTen, onLogout, onClick, children }: Omit<Props, 'token' | 'vaoPhien'> & { children: ReactNode }) {
  return (
    <div className="ardo" onClick={onClick}>
      <header className="dau">
        <div className="khung dau-trong">
          <a className="logo" href="/" aria-label="Lumor, về trang chủ"><img src="/brand/lumor-logo-nho.svg" alt="" width={115} height={26} /></a>
          <p className="tk-ai" style={{ marginLeft: 'auto' }}><span>{hoTen}</span> <button type="button" className="lk" onClick={onLogout} style={{ border: 0, background: 'none', cursor: 'pointer' }}>Đăng xuất</button></p>
        </div>
      </header>
      <main className="khung bd">{children}</main>
    </div>
  )
}

/** Thẻ "Nhập mã tham gia": xem trước (tên tổ chức, vai, toà/phòng, tên che) rồi Xác nhận. `maBanDau` có thì tự xem trước. */
function NhapMa({ token, vaoPhien, maBanDau }: Pick<Props, 'token' | 'vaoPhien'> & { maBanDau?: string }) {
  const [ma, setMa] = useState(maBanDau ? chuanHoaMa(maBanDau) : '')
  const [xem, setXem] = useState<XemTruocMa | null>(null)
  const [loi, setLoi] = useState<string | null>(null)
  const [dang, setDang] = useState(false)
  const [choDuyet, setChoDuyet] = useState(false)
  const daXemTuDong = useRef(false)

  async function xemTruoc(maXem: string) {
    setDang(true); setLoi(null)
    try { setXem(await xemMaThamGia(token, maXem)) } catch (e) {
      // 404 và mọi mã không dùng được cùng một câu: không cho dò mã.
      setLoi(e instanceof ApiError && e.status !== 404 && e.status !== 400 && e.status !== 410 ? e.message : 'Mã này không dùng được. Có thể mã sai, đã hết hạn hoặc đã có người dùng. Hỏi lại người gửi mã cho bạn.')
    } finally { setDang(false) }
  }
  useEffect(() => { if (maBanDau && !daXemTuDong.current) { daXemTuDong.current = true; void xemTruoc(chuanHoaMa(maBanDau)) } }, []) // eslint-disable-line react-hooks/exhaustive-deps

  async function gui(e: FormEvent) {
    e.preventDefault()
    if (!xem) { await xemTruoc(chuanHoaMa(ma)); return }
    setDang(true); setLoi(null)
    try {
      const kq = await thamGia(token, chuanHoaMa(ma))
      if (kq.trangThai === 'CHO_DUYET' || !kq.token) setChoDuyet(true)
      else await vaoPhien({ token: kq.token, dangChon: kq.dangChon })
    } catch (err) { setLoi(loiTu(err)) } finally { setDang(false) }
  }

  if (choDuyet) return <p role="status"><strong>Đang chờ chủ duyệt.</strong> Khi được duyệt, tổ chức sẽ hiện trong danh sách tổ chức của bạn.</p>
  return (
    <form onSubmit={gui} noValidate>
      <div className="o">
        <label htmlFor="bd-ma-o">Mã tham gia</label>
        <input id="bd-ma-o" name="ma" type="text" autoCapitalize="characters" autoComplete="off" spellCheck={false} maxLength={14} placeholder="Ví dụ: 7K2MQ-9XA4T" value={ma}
          onChange={(e) => { setMa(chuanHoaMa(e.target.value)); setXem(null); setLoi(null) }} aria-describedby={loi ? 'loi-ma' : undefined} aria-invalid={loi ? true : undefined} />
        {loi ? <p className="loi" id="loi-ma" role="alert">{loi}</p> : null}
      </div>
      {xem ? (
        <div className="bd-xn" role="status">
          <span className="nho">Bạn sắp tham gia</span>
          <strong>{xem.tenToChuc}</strong>
          <span>Vai {vaiTen(xem.vaiTro)}{xem.tenToa ? ` · ${xem.tenToa}` : ''}{xem.phong ? `, phòng ${xem.phong}` : ''}</span>
          {xem.hoTenChe ? <span className="nho">Hồ sơ của {xem.hoTenChe}. Không phải bạn thì đừng xác nhận.</span> : null}
          {xem.canDuyet ? <span className="nho">Chủ tổ chức sẽ duyệt trước khi bạn vào.</span> : null}
        </div>
      ) : null}
      <button className="nut nut-lon nut-day" type="submit" disabled={dang || chuanHoaMa(ma).length < 11}>{dang ? 'Đang xử lý…' : xem ? 'Xác nhận tham gia' : 'Tham gia'}</button>
    </form>
  )
}

export function ManBatDau(p: Props) {
  useEffect(() => { document.title = 'Bắt đầu — Lumor' }, [])
  const { token, vaoPhien } = p
  const [ten, setTen] = useState('')
  const [loi, setLoi] = useState<string | null>(null)
  const [dang, setDang] = useState(false)
  const [moi, setMoi] = useState<ThanhVienCuaToi[]>([])
  const [loiMoi, setLoiMoi] = useState<string | null>(null)
  const taiMoi = () => layToChucCuaToi(token).then((ds) => setMoi(ds.filter((t) => t.trangThai === 'CHO_NHAN')), () => undefined)
  useEffect(() => { void taiMoi() }, [token]) // eslint-disable-line react-hooks/exhaustive-deps

  async function tao(e: FormEvent) {
    e.preventDefault()
    setDang(true); setLoi(null)
    try { await vaoPhien(await taoToChuc(token, ten.trim()), '/thiet-lap') } catch (err) { setLoi(loiTu(err)); setDang(false) }
  }
  async function traLoiMoi(t: ThanhVienCuaToi, nhan: boolean) {
    setLoiMoi(null)
    try {
      if (nhan) await vaoPhien(await nhanLoiMoi(token, t.nguoiDungId))
      else { await tuChoiLoiMoi(token, t.nguoiDungId); await taiMoi() }
    } catch (err) { setLoiMoi(loiTu(err)) }
  }
  const ten1 = p.hoTen.trim().split(/\s+/).slice(-1)[0] ?? ''
  return (
    <KhungBatDau {...p}>
      <h1 className="t2">{ten1 ? `Chào ${ten1}, bạn bắt đầu thế nào?` : 'Bạn bắt đầu thế nào?'}</h1>
      <p className="dan">Chọn một trong hai. Sau này bạn vẫn tham gia thêm được tổ chức khác.</p>
      {moi.length ? (
        <section className="bd-moi" aria-labelledby="bd-moi-td">
          <h2 className="t3" id="bd-moi-td">Lời mời đang chờ</h2>
          {moi.map((t) => (
            <div className="bd-moi-o" key={t.nguoiDungId}>
              <p><strong>{t.tenToChuc}</strong> mời bạn làm {vaiTen(t.vaiTro)}.{t.nguoiMoi ? <span className="nho">Người mời: {t.nguoiMoi}.</span> : null}</p>
              <div className="bd-moi-nut">
                <button className="nut" type="button" onClick={() => void traLoiMoi(t, true)}>Nhận</button>
                <button className="nut nut-phu" type="button" onClick={() => void traLoiMoi(t, false)}>Từ chối</button>
              </div>
            </div>
          ))}
          {loiMoi ? <p className="loi" role="alert">{loiMoi}</p> : null}
        </section>
      ) : null}
      <p className="bd-cuoi"><a className="lk" href="/tim-phong">Chỉ đang tìm phòng? Xem phòng trống, không cần tham gia tổ chức nào</a></p>
      <div className="bd-chon">
        <section className="bd-o" aria-labelledby="bd-tao">
          <h2 className="t3" id="bd-tao">Tạo tổ chức của tôi</h2>
          <p>Dành cho chủ nhà hoặc đơn vị vận hành. Bạn là chủ của tổ chức, thêm toà nhà rồi mời quản lý, thợ, người thuê vào sau.</p>
          <form onSubmit={tao}>
            <div className="o">
              <label htmlFor="bd-ten">Tên tổ chức</label>
              <input id="bd-ten" type="text" maxLength={80} autoComplete="organization" placeholder="Ví dụ: Nhà trọ Hoa Sữa" required value={ten} onChange={(e) => setTen(e.target.value)} aria-describedby={loi ? 'bd-loi' : undefined} />
              {loi ? <p className="loi" id="bd-loi" role="alert">{loi}</p> : null}
            </div>
            <button className="nut nut-lon nut-day" type="submit" disabled={dang}>{dang ? 'Đang tạo…' : 'Tạo tổ chức'}</button>
          </form>
        </section>
        <section className="bd-o" aria-labelledby="bd-ma">
          <h2 className="t3" id="bd-ma">Nhập mã tham gia</h2>
          <p>Dành cho quản lý, thợ và người thuê. Mã gồm 10 ký tự, do chủ nhà hoặc quản lý của bạn gửi qua Zalo, tin nhắn hoặc email.</p>
          <NhapMa token={token} vaoPhien={vaoPhien} />
        </section>
      </div>
    </KhungBatDau>
  )
}

/** `/tham-gia#ma=…` (link trong thư/tin nhắn). Chưa đăng nhập: cất mã vào sessionStorage rồi sang đăng nhập; đăng nhập xong quay lại đây. */
export function ManThamGia({ token, hoTen, vaoPhien, onLogout, onClick, chuyenToi }: Omit<Props, 'token'> & { token: string | null; chuyenToi: (duongDan: string) => void }) {
  useEffect(() => { document.title = 'Tham gia tổ chức — Lumor' }, [])
  const [ma, setMa] = useState<string | null | undefined>(undefined)
  const daDoc = useRef(false)
  useEffect(() => {
    if (daDoc.current) return
    daDoc.current = true
    const m = docMaTuHash() ?? layMaDaCat()
    if (token) { xoaMaDaCat(); setMa(m); return }
    if (m) catMaThamGia(m)
    chuyenToi('/dang-nhap')
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  if (!token || ma === undefined) return null
  return (
    <KhungBatDau hoTen={hoTen} onLogout={onLogout} onClick={onClick}>
      <h1 className="t2">Tham gia tổ chức</h1>
      <p className="dan">Kiểm tra thông tin dưới đây. Đúng là bạn thì bấm xác nhận.</p>
      <div className="bd-chon" style={{ gridTemplateColumns: 'minmax(0, 560px)' }}>
        <section className="bd-o" aria-labelledby="bd-ma"><h2 className="t3" id="bd-ma">Mã tham gia</h2><NhapMa token={token} vaoPhien={vaoPhien} maBanDau={ma ?? undefined} /></section>
      </div>
    </KhungBatDau>
  )
}
