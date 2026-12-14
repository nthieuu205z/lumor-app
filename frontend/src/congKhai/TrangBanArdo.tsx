import { useEffect, useState, type MouseEvent } from 'react'
import KhungWeb, { MuiTenWeb } from './KhungWeb'
import { CU, tinhHoaDon } from './hoaDonMau'

const MAX_CHI_SO = 9_999_999
const TIEN_PHONG_VE_SINH = 3_300_000
const tien = (n: number) => `${n.toLocaleString('vi-VN')} ₫`

function HoaDonMau() {
  const [so, setSo] = useState({ dien: 384, nuoc: 20 })
  const [hd, setHd] = useState(() => tinhHoaDon(384, 20)!)
  const hopLe = (k: keyof typeof CU, n: number) => Number.isInteger(n) && n >= CU[k] && n <= MAX_CHI_SO
  const sai = (['dien', 'nuoc'] as const).find((k) => !hopLe(k, so[k]))
  const dong = [['Tiền phòng và vệ sinh', TIEN_PHONG_VE_SINH], ['Điện sinh hoạt', hd.tDien], ['Nước sạch', hd.tNuoc]] as const
  return <div className="bill" aria-labelledby="bill-title">
    <h3 id="bill-title">Thử tính một hóa đơn mẫu</h3>
    <p className="helper">Đổi một chỉ số để xem số tiền thay đổi ngay.</p>
    <div className="bill-grid">
      {(['dien', 'nuoc'] as const).map((k) => <div className="field" key={k}>
        <label htmlFor={`so-${k}`}>Chỉ số {k === 'dien' ? 'điện' : 'nước'} mới</label>
        <input id={`so-${k}`} type="number" inputMode="numeric" min={CU[k]} max={MAX_CHI_SO} step={1} value={Number.isNaN(so[k]) ? '' : so[k]}
          aria-invalid={!hopLe(k, so[k])} aria-describedby={`${k}-cu${sai === k ? ' loi-ghi' : ''}`} onChange={(e) => {
            const moi = { ...so, [k]: e.target.valueAsNumber }
            setSo(moi)
            if (hopLe('dien', moi.dien) && hopLe('nuoc', moi.nuoc)) {
              const kq = tinhHoaDon(moi.dien, moi.nuoc)
              if (kq) setHd(kq)
            }
          }} />
        <small id={`${k}-cu`}>Tháng trước: {CU[k]} {k === 'dien' ? 'kWh' : 'm³'}</small>
      </div>)}
    </div>
    {sai ? <p id="loi-ghi" className="error" role="alert">Chỉ số {sai === 'dien' ? 'điện' : 'nước'} phải là số nguyên từ {CU[sai]} trở lên (tối đa 7 chữ số). Đang hiển thị lần tính hợp lệ gần nhất.</p> : null}
    <dl>
      {dong.map(([nhan, soTien]) => <div className="money-line" key={nhan}><dt>{nhan}</dt><dd>{tien(soTien)}</dd></div>)}
      <div className="money-line total"><dt>Tổng hóa đơn mẫu</dt><dd aria-live="polite">{tien(hd.tong)}</dd></div>
    </dl>
    <p className="sample-label">Đơn giá minh họa.</p>
  </div>
}

export default function TrangBanArdo({ onClick, vaoApp }: { onClick?: (e: MouseEvent<HTMLElement>) => void; vaoApp?: string | null }) {
  useEffect(() => { document.title = 'Lumor — Phần mềm quản lý nhà cho thuê' }, [])
  const batDau = <a className="pill" href={vaoApp ?? '/dang-ky'}>{vaoApp ? 'Vào trang của tôi' : 'Dùng thử miễn phí'}<MuiTenWeb /></a>
  return <KhungWeb onClick={onClick} vaoApp={vaoApp}>
    <section className="wrap hero">
      <div className="hero-inner">
        <h1>Quản lý tiền nhà <span>từ chỉ số đến hóa&nbsp;đơn.</span></h1>
        <div className="hero-copy">
          <p className="lede">Ghi điện nước, gửi hóa đơn và xem ai còn nợ. Lumor giúp bạn theo dõi từng khoản thu mà không phải dò lại sổ hay bảng tính.</p>
          <div className="hero-actions">{batDau}<a className="pill soft" href="/tham-gia">Có mã mời</a><a className="hero-mobile-find" href="/tim-phong">Tìm phòng</a></div>
        </div>
      </div>
      <figure>
        <div className="product-stage">
          <img className="wide" src="/landing/v5-tien.webp" width={1905} height={1215} alt="Màn Tiền của chủ nhà Lumor V5: công nợ theo tòa và theo từng phòng" />
          <img className="phone" src="/landing/v5-hoa-don.webp" width={585} height={1266} alt="Màn Tiền nhà của người thuê phòng 101: số còn phải trả và chi tiết hóa đơn" />
        </div>
        <figcaption className="caption">Chủ nhà theo dõi khoản thu · Người thuê xem hóa đơn (dữ liệu mẫu)</figcaption>
      </figure>
    </section>
    <section className="wrap section chapter" id="cach-hoat-dong">
      <div>
        <h2>Một kỳ tiền nhà, ba việc rõ ràng.</h2>
        <p className="lede">Từ lúc đọc công tơ đến khi biết phòng nào còn thiếu tiền.</p>
        <ol className="steps">
          <li><div><strong>Ghi chỉ số</strong><p>Nhập số mới theo phòng, kiểm lại trước khi khóa chỉ số.</p></div></li>
          <li><div><strong>Gửi hóa đơn</strong><p>Lumor tính từ bảng giá của tòa, người thuê thấy từng khoản.</p></div></li>
          <li><div><strong>Theo dõi khoản thu</strong><p>Xem đã trả, còn nợ; thanh toán QR khi tòa đã bật tính năng.</p></div></li>
        </ol>
      </div>
      <HoaDonMau />
    </section>
    <section className="wrap jump">
      <div><h2>Tìm phòng không cần tài khoản.</h2><p>Xem giá, thông tin phòng và gửi yêu cầu đặt lịch xem.</p></div>
      <a className="pill soft" href="/tim-phong">Xem phòng trống</a>
    </section>
    <section className="wrap section faq">
      <h2>Câu hỏi thường gặp</h2>
      <div>
        <details><summary>Nhà trọ có vài phòng dùng được không?</summary><p>Có. Bạn tạo tổ chức, thêm tòa và phòng rồi khai báo bảng giá để bắt đầu ghi chỉ số.</p></details>
        <details><summary>Quản lý và người thuê vào bằng cách nào?</summary><p>Chủ nhà hoặc quản lý gửi mã tham gia. Người nhận kiểm tra tên tổ chức và vai trò trước khi xác nhận.</p></details>
        <details><summary>Người thuê có phải cài app không?</summary><p>Không. Người thuê mở Lumor trên trình duyệt điện thoại.</p></details>
      </div>
    </section>
    <section className="wrap closing"><h2>Bắt đầu với tòa nhà đầu tiên.</h2>{batDau}</section>
  </KhungWeb>
}
