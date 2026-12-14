import { useEffect, useRef, useState, type FormEvent, type MouseEvent } from 'react'
import { ApiError, TEN_VAI_TRO, type DangChon } from '../api'
import { layToChucCuaToi, nhanLoiMoi, taoToChuc, thamGia, tuChoiLoiMoi, xemMaThamGia, type ThanhVienCuaToi, type XemTruocMa } from './apiTaiKhoan'
import { KhungTaiKhoan } from './KhungTaiKhoan'
import { chuanHoaMa, catMaThamGia, docMaTuHash, layMaDaCat, LOI_MOI, theoLoiMoi, xoaMaDaCat } from './phien'

export type PhienMoi = { token: string; dangChon: DangChon | null }
export type VaoPhien = (res: PhienMoi, den?: string) => Promise<void>
type Props = { token: string; hoTen: string; vaoPhien: VaoPhien; onLogout: () => void; onClick: (e: MouseEvent<HTMLElement>) => void }

const loiTu = (e: unknown) => (e instanceof Error ? e.message : 'Không thực hiện được. Thử lại sau.')
const vaiTen = (v: string) => TEN_VAI_TRO[v] ?? v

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
    <form className="form" onSubmit={gui} noValidate>
      <div className="o">
        <label htmlFor="bd-ma-o">Mã tham gia</label>
        <input id="bd-ma-o" name="ma" type="text" autoCapitalize="characters" autoComplete="off" spellCheck={false} maxLength={14} value={ma}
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
      <button className="pill" type="submit" disabled={dang || chuanHoaMa(ma).length < 11}>{dang ? 'Đang xử lý…' : xem ? 'Xác nhận tham gia' : 'Xem trước lời mời'}</button>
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
    <KhungTaiKhoan onClick={p.onClick} vaoApp="/bat-dau" tieuDe={ten1 ? `Chào ${ten1}, bạn bắt đầu thế nào?` : 'Bạn bắt đầu thế nào?'}
      moTa="Tổ chức là nơi bạn quản lý tòa nhà, phòng và các thành viên.">
      <div className="form">
      {moi.length ? (
        <section className="bd-moi" aria-labelledby="bd-moi-td">
          <h2 className="t3" id="bd-moi-td">Lời mời đang chờ</h2>
          {moi.map((t) => (
            <div className="bd-moi-o" key={t.nguoiDungId}>
              <p><strong>{t.tenToChuc}</strong> mời bạn làm {vaiTen(t.vaiTro)}.{t.nguoiMoi ? <span className="nho">Người mời: {t.nguoiMoi}.</span> : null}</p>
              <div className="bd-moi-nut">
                <button className="pill" type="button" onClick={() => void traLoiMoi(t, true)}>Nhận</button>
                <button className="pill soft" type="button" onClick={() => void traLoiMoi(t, false)}>Từ chối</button>
              </div>
            </div>
          ))}
          {loiMoi ? <p className="loi" role="alert">{loiMoi}</p> : null}
        </section>
      ) : null}
        <section className="bd-o" aria-labelledby="bd-tao">
          <h2 className="t3" id="bd-tao">Tạo tổ chức của tôi</h2>
          <p>Dành cho chủ nhà hoặc đơn vị vận hành. Bạn là chủ của tổ chức, thêm toà nhà rồi mời quản lý, thợ, người thuê vào sau.</p>
          <form className="form" onSubmit={tao}>
            <div className="o">
              <label htmlFor="bd-ten">Tên tổ chức</label>
              <input id="bd-ten" type="text" maxLength={80} autoComplete="organization" placeholder="Ví dụ: Nhà trọ Hoa Sữa" required value={ten} onChange={(e) => setTen(e.target.value)} aria-describedby={loi ? 'bd-loi' : undefined} />
              {loi ? <p className="loi" id="bd-loi" role="alert">{loi}</p> : null}
            </div>
            <button className="pill" type="submit" disabled={dang}>{dang ? 'Đang tạo…' : 'Tạo tổ chức'}</button>
          </form>
        </section>
        <section className="bd-o" aria-labelledby="bd-ma">
          <h2 className="t3" id="bd-ma">Nhập mã tham gia</h2>
          <p>Dành cho quản lý, thợ và người thuê. Mã gồm 10 ký tự, do chủ nhà hoặc quản lý của bạn gửi qua Zalo, tin nhắn hoặc email.</p>
          <NhapMa token={token} vaoPhien={vaoPhien} />
        </section>
        <p className="form-foot"><a href="/tim-phong">Chỉ đang tìm phòng? Không cần tham gia tổ chức</a></p>
        <button type="button" className="pill soft" onClick={p.onLogout}>Đăng xuất</button>
      </div>
    </KhungTaiKhoan>
  )
}

/** Mã từ link chỉ vào bộ nhớ tab; URL auth chỉ mang dấu hiệu vào từ lời mời. */
export function ManThamGia({ token, vaoApp, vaoPhien, onLogout, onClick }: Omit<Props, 'token' | 'hoTen'> & { token: string | null; vaoApp: string | null }) {
  useEffect(() => { document.title = 'Tham gia tổ chức — Lumor' }, [])
  const [ma, setMa] = useState<string | null>(null)
  const daDoc = useRef(false)
  useEffect(() => {
    if (daDoc.current) return
    daDoc.current = true
    const tuLink = docMaTuHash()
    const m = tuLink ?? (theoLoiMoi() ? layMaDaCat() : null)
    if (token) { xoaMaDaCat(); setMa(m); return }
    if (tuLink) { xoaMaDaCat(); catMaThamGia(tuLink) }
    else if (!theoLoiMoi()) xoaMaDaCat()
  }, [token])
  return <KhungTaiKhoan onClick={onClick} vaoApp={vaoApp} tieuDe={token ? 'Tham gia tổ chức' : 'Bạn có mã mời?'}
    moTa={token ? 'Kiểm tra tên tổ chức, vai trò và phòng trước khi xác nhận.' : 'Quản lý, thợ và người thuê dùng mã do chủ nhà hoặc quản lý gửi để vào đúng tổ chức.'}>
    {token ? <div className="form">
      <NhapMa key={ma} token={token} vaoPhien={vaoPhien} maBanDau={ma ?? undefined} />
      <button type="button" className="pill soft" onClick={onLogout}>Đăng xuất</button>
    </div> : <div className="form">
      <h2>Tiếp tục với tài khoản Lumor</h2>
      <p className="helper">Đăng nhập hoặc tạo tài khoản, rồi kiểm tra lời mời trước khi xác nhận.</p>
      <a className="pill" href={`/dang-nhap${LOI_MOI}`}>Đăng nhập để tiếp tục</a>
      <a className="pill soft" href={`/dang-ky${LOI_MOI}`}>Tạo tài khoản</a>
    </div>}
  </KhungTaiKhoan>
}
