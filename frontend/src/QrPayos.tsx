import QRCode from 'qrcode'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Button } from './design/core/Button'
import { dinhDangTien } from './design/core/format'
import { Icon } from './design/core/Icon'
import type { KetQuaTaoQrCoc, TinhTrangYeuCauPayos, YeuCauPayos } from './managementApi'

const CHU_KY_HOI_MS = 3000
const NGUONG_NGUNG_HOI_MS = 10 * 60_000

type Props = {
  taoYeuCau: () => Promise<KetQuaTaoQrCoc>
  layTinhTrang: (id: number) => Promise<TinhTrangYeuCauPayos>
  thuCoc?: boolean
  /** Gọi một lần khi tiền về (đủ hoặc một phần): nơi gọi tải lại hoá đơn/sổ. */
  onDaNhan?: (t: TinhTrangYeuCauPayos, giaLap?: boolean) => void
}

const conLaiGiay = (hetHanLuc: string) => Math.max(0, Math.ceil((Date.parse(hetHanLuc) - Date.now()) / 1000))
const mmss = (giay: number) => `${String(Math.floor(giay / 60)).padStart(2, '0')}:${String(giay % 60).padStart(2, '0')}`

/** QR payOS của một yêu cầu thanh toán: vẽ tại chỗ (data: SVG, không nới CSP), đếm ngược, hỏi trạng thái mỗi 3 giây. */
export default function QrPayos({ taoYeuCau, layTinhTrang, onDaNhan, thuCoc = false }: Props) {
  const [yc, setYc] = useState<YeuCauPayos | null>(null)
  const [qr, setQr] = useState<string | null>(null)
  const [loi, setLoi] = useState<string | null>(null)
  const [daDuCoc, setDaDuCoc] = useState(false)
  const [ketQua, setKetQua] = useState<TinhTrangYeuCauPayos | null>(null)
  const [giay, setGiay] = useState(0)
  const [ngungHoi, setNgungHoi] = useState(false)
  const [lanTao, setLanTao] = useState(0)
  const onDaNhanRef = useRef(onDaNhan)
  onDaNhanRef.current = onDaNhan

  useEffect(() => {
    let song = true
    setYc(null); setQr(null); setLoi(null); setKetQua(null); setNgungHoi(false)
    setDaDuCoc(false)
    taoYeuCau().then(async (r) => {
      if (!song) return
      if (r.trangThai === 'DA_COC') {
        setDaDuCoc(true)
        onDaNhanRef.current?.({ trangThai: 'DA_NHAN', hoaDonTrangThai: 'DA_COC', soTien: r.soTien, daNhan: '0.00', conNo: '0.00', hetHanLuc: '' })
        return
      }
      const svg = await QRCode.toString(r.giaLap ? `LUMOR-DEMO:${r.orderCode}` : r.qrCode, { type: 'svg', margin: 1 })
      if (!song) return
      setQr(`data:image/svg+xml;utf8,${encodeURIComponent(svg)}`); setGiay(conLaiGiay(r.hetHanLuc)); setYc(r)
    }).catch((e: unknown) => { if (song) setLoi(e instanceof Error && e.message ? e.message : 'Chưa tạo được mã QR. Thử lại sau ít phút.') })
    return () => { song = false }
  }, [taoYeuCau, lanTao])

  const choTien = Boolean(yc) && !ketQua && giay > 0
  useEffect(() => {
    if (!choTien) return
    const t = window.setInterval(() => setGiay(conLaiGiay(yc!.hetHanLuc)), 1000)
    return () => window.clearInterval(t)
  }, [choTien, yc])

  const hoi = !ketQua && Boolean(yc) && giay > 0 && !ngungHoi
  useEffect(() => {
    if (!hoi) return
    const batDau = Date.now()
    let song = true
    const t = window.setInterval(() => {
      if (Date.now() - batDau >= NGUONG_NGUNG_HOI_MS) { setNgungHoi(true); return }
      layTinhTrang(yc!.id).then((s) => {
        if (!song || s.trangThai === 'CHO') return
        setKetQua(s)
        if (s.trangThai === 'DA_NHAN' || s.trangThai === 'DA_NHAN_MOT_PHAN') onDaNhanRef.current?.(s, yc!.giaLap)
      }, () => undefined) // lỗi mạng thoáng qua: lần hỏi sau thử lại
    }, CHU_KY_HOI_MS)
    return () => { song = false; window.clearInterval(t) }
  }, [hoi, yc, layTinhTrang])

  const taoMoi = useCallback(() => setLanTao((n) => n + 1), [])

  if (loi) return <div className="nt-qrpayos" data-qr-payos-loi><p className="nt-phu nt-tre" role="alert">{loi}</p><Button variant="secondary" onClick={taoMoi}>Thử lại</Button></div>
  if (daDuCoc) return <p role="status">Đã đủ cọc, không cần thanh toán thêm.</p>
  if (!yc || !qr) return <p className="nt-phu" aria-busy="true" data-qr-payos-dang-tao>Đang tạo mã QR…</p>

  const nhanGiaLap = yc.giaLap ? `Giả lập · Đơn #${yc.orderCode} — ` : ''
  if (ketQua?.trangThai === 'DA_NHAN') return <p className="nt-trangthai" role="status" data-qr-payos-xong>{nhanGiaLap}Đã nhận {dinhDangTien(ketQua.daNhan)} ₫{thuCoc ? ' tiền cọc — sổ cọc đã cập nhật.' : ' — hoá đơn đã thanh toán.'}</p>
  if (ketQua?.trangThai === 'DA_NHAN_MOT_PHAN') return (
    <div className="nt-qrpayos" data-qr-payos-mot-phan>
      <p className="nt-trangthai" role="status">{nhanGiaLap}Đã nhận {dinhDangTien(ketQua.daNhan)} ₫. Còn nợ {dinhDangTien(ketQua.conNo)} ₫.</p>
      <Button variant="secondary" onClick={taoMoi}>Tạo QR cho phần còn lại</Button>
    </div>
  )
  if (ketQua?.trangThai === 'CAN_XU_LY') return <p className="nt-trangthai" role="alert" data-qr-payos-can-xu-ly>{nhanGiaLap}{yc.giaLap ? 'Giao dịch cần xử lý trong hộp cát.' : 'Tiền đã về nhưng chưa ghi được vào hoá đơn. Quản lý sẽ xử lý, bạn không cần chuyển lại.'}</p>

  const hetHan = giay <= 0 || ketQua?.trangThai === 'HET_HAN' || ketQua?.trangThai === 'HUY'
  return (
    <div className="nt-qrpayos" data-qr-payos>
      {yc.giaLap && <p className="nt-ten">Giả lập · Đơn #{yc.orderCode} · Không dùng để chuyển tiền</p>}
      <img className={`nt-qr${hetHan ? ' nt-qr-het' : ''}`} data-qr src={qr} alt={yc.giaLap ? 'Mã QR giả lập, không dùng để chuyển tiền' : `Mã QR payOS chuyển khoản ${dinhDangTien(yc.soTien)} ₫`} width={220} height={220} />
      <div className="nt-ten" data-qr-payos-so-tien>{dinhDangTien(yc.soTien)} ₫</div>
      {!yc.giaLap && yc.tenTkNhan ? <p className="nt-phu" data-qr-payos-tk>Người nhận: <b>{yc.tenTkNhan}</b>{yc.cuoi4TkNhan ? ` · ••••${yc.cuoi4TkNhan}` : ''}</p> : null}
      {hetHan ? (
        <>
          <p className="nt-phu nt-tre" role="status" data-qr-payos-het-han>{yc.giaLap ? 'Đơn giả lập không còn chờ xác nhận.' : 'Mã QR đã hết hạn. Đừng chuyển vào mã này.'}</p>
          <Button variant="primary" className="btn-block" onClick={taoMoi}>Tạo QR mới</Button>
        </>
      ) : (
        <>
          <p className="nt-phu" data-qr-payos-dem-nguoc><Icon name="clock" size="sm" /> Hết hạn sau <b>{mmss(giay)}</b></p>
          <p className="nt-phu" role="status" data-qr-payos-cho>{yc.giaLap
            ? (ngungHoi ? 'Đã ngừng tự kiểm tra. Bấm Kiểm tra lại để cập nhật.' : 'Đang chờ xác nhận từ trang điều khiển hộp cát.')
            : (ngungHoi ? 'Đã ngừng tự kiểm tra. Chuyển xong mà chưa thấy báo, bấm Kiểm tra lại.' : 'Đang chờ tiền về, màn này tự cập nhật.')}</p>
          {ngungHoi ? <Button variant="secondary" onClick={() => setNgungHoi(false)}>Kiểm tra lại</Button> : null}
        </>
      )}
      {!yc.giaLap && yc.checkoutUrl && <a className="nt-phu" data-qr-payos-mo href={yc.checkoutUrl} target="_blank" rel="noopener noreferrer">Mở trang payOS</a>}
    </div>
  )
}
