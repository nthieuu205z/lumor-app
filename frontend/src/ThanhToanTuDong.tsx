import './ThanhToanTuDong.css'
import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { ApiError } from './api'
import { Button } from './design/core/Button'
import { StatusTag } from './design/core/StatusTag'
import { ConfirmDialog } from './design/feedback/ConfirmDialog'
import { EmptyState } from './design/feedback/EmptyState'
import { Toast } from './design/feedback/Toast'
import { Card } from './design/layout/Card'
import { DauTrang } from './design/layout/DauTrang'
import { FormField, ScreenNotice } from './design/layout/Screen'
import { fetchCauHinhPayos, kiemTraCauHinhPayos, luuCauHinhPayos, xoaCauHinhPayos, type CauHinhPayos } from './managementApi'

const KHONG_KHOA = { clientId: '', apiKey: '', checksumKey: '' }
const loiTu = (e: unknown, mac: string) => (e instanceof Error && e.message ? e.message : mac)
const che = (cuoi: string | null) => (cuoi ? `••••${cuoi}` : '—')
const luc = (iso: string) => new Date(iso).toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'Asia/Ho_Chi_Minh' })

/** Cấu hình payOS của tổ chức (chỉ Chủ). Khoá đầy đủ chỉ nằm trong ô nhập đến khi lưu; sau đó state bị xoá, trang chỉ giữ 4 ký tự cuối do máy chủ trả. */
export default function ThanhToanTuDong({ token }: { token: string }) {
  const [ch, setCh] = useState<CauHinhPayos | null>(null)
  const [dangTai, setDangTai] = useState(true)
  const [loiTai, setLoiTai] = useState<{ thongBao: string; cam: boolean } | null>(null)
  const [khoa, setKhoa] = useState(KHONG_KHOA)
  const [dangLam, setDangLam] = useState<null | 'luu' | 'kiem-tra' | 'xoa'>(null)
  const [loi, setLoi] = useState<string | null>(null)
  const [tin, setTin] = useState<string | null>(null)
  const [hoiXoa, setHoiXoa] = useState(false)

  const tai = useCallback(async () => {
    try { setCh(await fetchCauHinhPayos(token)); setLoiTai(null) } catch (e) {
      setLoiTai({ thongBao: loiTu(e, 'Không thể tải cấu hình thanh toán tự động.'), cam: e instanceof ApiError && e.status === 403 })
    } finally { setDangTai(false) }
  }, [token])
  useEffect(() => { void tai() }, [tai])

  const chay = async (loai: 'luu' | 'kiem-tra' | 'xoa', viec: () => Promise<unknown>, thanhCong: string) => {
    setDangLam(loai); setLoi(null); setTin(null)
    try { await viec(); setTin(thanhCong) } catch (e) { setLoi(loiTu(e, 'Không thực hiện được. Thử lại sau ít phút.')) }
    try { await tai() } finally { setDangLam(null) }
  }
  const luu = (e: FormEvent) => {
    e.preventDefault()
    const k = { clientId: khoa.clientId.trim(), apiKey: khoa.apiKey.trim(), checksumKey: khoa.checksumKey.trim() }
    void chay('luu', async () => { await luuCauHinhPayos(token, k); setKhoa(KHONG_KHOA) }, 'Đã lưu khoá. Bấm Kiểm tra kết nối để xác nhận.')
  }

  if (dangTai) return <section aria-labelledby="ttd-tieu-de"><DauTrang tieuDe={<span id="ttd-tieu-de">Thanh toán tự động</span>} /><EmptyState kind="loading" title="Đang tải cấu hình…" /></section>
  if (!ch) return (
    <section aria-labelledby="ttd-tieu-de"><DauTrang tieuDe={<span id="ttd-tieu-de">Thanh toán tự động</span>} />
      <EmptyState kind="error" title={loiTai?.cam ? 'Chỉ Chủ mới xem và sửa được phần này.' : loiTai?.thongBao ?? 'Không thể tải cấu hình.'} body={loiTai?.cam ? 'Nhờ Chủ tổ chức cấu hình giúp.' : 'Dữ liệu chưa bị thay đổi.'} actionLabel={loiTai?.cam ? undefined : 'Thử lại'} onAction={loiTai?.cam ? undefined : () => { setDangTai(true); void tai() }} />
    </section>
  )

  const daKiemTra = Boolean(ch.kiemTraLuc), daXacNhan = Boolean(ch.webhookXacNhanLuc)
  const trangThai = !ch.daCauHinh ? <StatusTag tone="neutral">Chưa cấu hình</StatusTag>
    : daXacNhan ? <StatusTag tone="done">Đã kết nối</StatusTag>
      : daKiemTra ? <StatusTag tone="waiting">Chưa xác nhận webhook</StatusTag>
        : <StatusTag tone="waiting">Chưa kiểm tra kết nối</StatusTag>
  const day = Object.values(khoa).every((v) => v.trim())

  return (
    <section style={{ display: 'grid', gap: 16, minWidth: 0 }} aria-labelledby="ttd-tieu-de" data-testid="thanh-toan-tu-dong">
      <DauTrang tieuDe={<span id="ttd-tieu-de">Thanh toán tự động</span>} phu="Khách quét QR payOS, tiền về thẳng tài khoản của bạn, hoá đơn tự chuyển Đã thanh toán." />
      {!ch.mayChuSanSang ? <div role="alert"><ScreenNotice tone="urgent">Máy chủ Lumor chưa bật payOS. Bạn chưa lưu được khoá; khách thanh toán trực tiếp cho quản lý.</ScreenNotice></div> : null}
      {loi ? <div role="alert"><ScreenNotice tone="urgent">{loi}</ScreenNotice></div> : null}
      {tin ? <Toast>{tin}</Toast> : null}

      <Card title="Trạng thái" action={trangThai}>
        {ch.daCauHinh ? (
          <dl className="ttd-ds" data-ttd-trang-thai>
            <div><dt>Client ID</dt><dd data-ttd-client>{che(ch.cuoi4Client)}</dd></div>
            <div><dt>API key</dt><dd data-ttd-api>{che(ch.cuoi4Api)}</dd></div>
            <div><dt>Checksum key</dt><dd data-ttd-checksum>{che(ch.cuoi4Checksum)}</dd></div>
            <div><dt>Tài khoản nhận</dt><dd>{ch.tenTkNhan ? `${ch.tenTkNhan} · ${che(ch.cuoi4TkNhan)}` : 'Chưa có, bấm Kiểm tra kết nối'}</dd></div>
            <div><dt>Webhook</dt><dd>{daXacNhan ? `Đã xác nhận lúc ${luc(ch.webhookXacNhanLuc!)}` : daKiemTra ? 'Chưa nhận được webhook mẫu từ payOS' : 'Chưa kiểm tra'}</dd></div>
          </dl>
        ) : <EmptyState title="Chưa có khoá payOS." body="Khách chưa thể thanh toán online và sẽ thanh toán trực tiếp cho quản lý. Dán 3 khoá bên dưới để bật thanh toán tự động." />}
        {ch.daCauHinh ? (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 12 }}>
            <Button blocked={dangLam !== null} blockedReason="Đang xử lý, chờ một chút." onClick={() => void chay('kiem-tra', () => kiemTraCauHinhPayos(token), 'Đã gửi kiểm tra tới payOS.')}>{dangLam === 'kiem-tra' ? 'Đang kiểm tra…' : 'Kiểm tra kết nối'}</Button>
            <Button variant="danger" blocked={dangLam !== null} blockedReason="Đang xử lý, chờ một chút." onClick={() => setHoiXoa(true)}>Xoá cấu hình</Button>
          </div>
        ) : null}
        {ch.daCauHinh && !daXacNhan && ch.webhookUrl ? <p className="t-sm" data-ttd-webhook-url style={{ margin: '12px 0 0' }}>Nếu payOS không xác nhận được, tự khai webhook ở my.payos.vn: <code style={{ overflowWrap: 'anywhere' }}>{ch.webhookUrl}</code></p> : null}
      </Card>

      <Card title={ch.daCauHinh ? 'Đổi khoá payOS' : 'Dán khoá payOS'}>
        <div role="note" className="alert" data-ttd-canh-bao style={{ margin: '0 0 12px', background: 'var(--ma-waiting-bg)', color: 'var(--ma-text-primary)' }}>Nên tạo kênh payOS riêng cho Lumor. Kiểm tra kết nối sẽ đặt webhook của kênh payOS này về Lumor, ghi đè webhook đang dùng cho ứng dụng khác.</div>
        <ol className="t-sm" style={{ margin: '0 0 12px', paddingLeft: 22, lineHeight: 1.7, listStyle: 'decimal' }}>
          <li>Đăng nhập <b>my.payos.vn</b>, mở kênh thanh toán dùng cho Lumor.</li>
          <li>Vào phần cài đặt kênh, chép <b>Client ID</b>, <b>API Key</b> và <b>Checksum Key</b>.</li>
          <li>Dán vào ba ô dưới đây, bấm Lưu, rồi bấm Kiểm tra kết nối.</li>
        </ol>
        <form onSubmit={luu} style={{ display: 'grid', gap: 12, maxWidth: 480 }} autoComplete="off">
          <FormField label="Client ID"><input className="input" type="password" autoComplete="off" name="payos-client-id" value={khoa.clientId} onChange={(e) => setKhoa({ ...khoa, clientId: e.target.value })} /></FormField>
          <FormField label="API key"><input className="input" type="password" autoComplete="off" name="payos-api-key" value={khoa.apiKey} onChange={(e) => setKhoa({ ...khoa, apiKey: e.target.value })} /></FormField>
          <FormField label="Checksum key"><input className="input" type="password" autoComplete="off" name="payos-checksum-key" value={khoa.checksumKey} onChange={(e) => setKhoa({ ...khoa, checksumKey: e.target.value })} /></FormField>
          <div><Button type="submit" blocked={!day || dangLam !== null || !ch.mayChuSanSang} blockedReason={!ch.mayChuSanSang ? 'Máy chủ chưa bật payOS.' : dangLam ? 'Đang xử lý, chờ một chút.' : 'Dán đủ cả ba khoá.'}>{dangLam === 'luu' ? 'Đang lưu…' : 'Lưu'}</Button></div>
        </form>
      </Card>

      {hoiXoa ? <ConfirmDialog title="Xoá cấu hình payOS?" consequence={<>Khách sẽ <strong>không thể thanh toán online</strong> và phải thanh toán trực tiếp cho quản lý. Mã QR payOS đang chờ sẽ bị huỷ; tiền khách đã chuyển vào mã cũ có thể không tự ghi.</>} confirmLabel="Xoá cấu hình" variant="danger"
        onCancel={() => setHoiXoa(false)} onConfirm={() => { setHoiXoa(false); void chay('xoa', () => xoaCauHinhPayos(token), 'Đã xoá cấu hình payOS.') }} /> : null}
    </section>
  )
}
