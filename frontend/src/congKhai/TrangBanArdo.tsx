import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type MouseEvent } from 'react'
import KhungWeb, { MuiTenWeb } from './KhungWeb'
import { CU, tinhHoaDon } from './hoaDonMau'

const MAX_CHI_SO = 9_999_999
const TIEN_PHONG_VE_SINH = 3_300_000
const tien = (n: number) => `${n.toLocaleString('vi-VN')} ₫`

function HoaDonMau() {
  const [so, setSo] = useState({ dien: 384, nuoc: 20 })
  const [hd, setHd] = useState(() => tinhHoaDon(384, 20)!)
  const dem = useRef<HTMLSpanElement>(null)
  const dangHien = useRef(hd.tong)
  const tong = hd.tong

  useLayoutEffect(() => {
    const lopSo = dem.current!
    const giam = window.matchMedia?.('(prefers-reduced-motion: reduce)')
    const tu = dangHien.current
    const chot = () => {
      dangHien.current = tong
      lopSo.removeAttribute('data-count')
    }
    if (tu === tong || giam?.matches) { chot(); return }

    // Lớp đếm chỉ để nhìn; aria-live luôn nhận số chốt ngay từ React.
    const batDau = performance.now()
    let frame: number
    const demTiep = (now: number) => {
      const t = Math.max(0, (now - batDau) / 200)
      if (t >= 1 || giam?.matches) { chot(); return }
      dangHien.current = Math.round(tu + (tong - tu) * (1 - (1 - t) ** 3))
      lopSo.dataset.count = tien(dangHien.current)
      frame = requestAnimationFrame(demTiep)
    }
    demTiep(batDau)
    return () => cancelAnimationFrame(frame)
  }, [tong])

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
      <div className="money-line total"><dt>Tổng hóa đơn mẫu</dt><dd aria-live="polite"><span className="bill-count" ref={dem} aria-hidden="true" /><span>{tien(tong)}</span></dd></div>
    </dl>
    <p className="sample-label">Đơn giá minh họa.</p>
  </div>
}

const SUA_CHUA_MAU = [
  ['Báo hỏng', 'Người thuê', 'Mới báo', 'Người thuê mô tả vòi nước bị rò và đính kèm ảnh ngay trên điện thoại.'],
  ['Giao thợ', 'Quản lý', 'Đã giao thợ', 'Quản lý tiếp nhận yêu cầu và giao cho thợ, kèm thông tin phòng và ảnh chỗ hỏng.'],
  ['Báo sửa xong', 'Thợ', 'Chờ nghiệm thu', 'Thợ nhận việc, báo giá và báo sửa xong sau khi thực hiện. Quản lý thấy yêu cầu đang chờ nghiệm thu.'],
  ['Nghiệm thu', 'Quản lý', 'Đã xong', 'Quản lý xác nhận kết quả. Người thuê theo dõi được trạng thái của yêu cầu đã gửi.'],
] as const

function SuaChuaMau() {
  const [buoc, chon] = useState(0)
  const [, vai, trangThai, moTa] = SUA_CHUA_MAU[buoc]
  return <div className="repair-demo">
    <div className="repair-subject"><h3>Vòi nước bị rò</h3><p>Phòng 302 · Yêu cầu minh họa</p></div>
    <ol className="repair-steps" aria-label="Các bước xử lý">
      {SUA_CHUA_MAU.map(([nhan, nguoi], i) => <li key={nhan}>
        <button type="button" aria-pressed={buoc === i} aria-controls="sua-chua-mau" onClick={() => chon(i)}>
          <span>{nguoi}</span>{nhan}
        </button>
      </li>)}
    </ol>
    <div className="repair-progress" aria-hidden="true" style={{ '--repair-progress': (buoc + 1) / SUA_CHUA_MAU.length } as CSSProperties} />
    <div className="repair-result" id="sua-chua-mau" role="status" aria-atomic="true">
      <div>
        <span className="repair-role">{vai} · Bước {buoc + 1}/{SUA_CHUA_MAU.length}</span>
        <h3>{trangThai}</h3>
        <p>{moTa}</p>
      </div>
    </div>
  </div>
}

export default function TrangBanArdo({ onClick, vaoApp }: { onClick?: (e: MouseEvent<HTMLElement>) => void; vaoApp?: string | null }) {
  const danhSachPhong = useRef<HTMLDListElement>(null)
  useEffect(() => { document.title = 'Lumor — Phần mềm quản lý nhà cho thuê' }, [])
  useEffect(() => {
    const danhSach = danhSachPhong.current
    if (!danhSach || !('IntersectionObserver' in window)) return
    const io = new IntersectionObserver(([muc]) => {
      if (!muc.isIntersecting) return
      danhSach.setAttribute('data-entered', '')
      io.disconnect()
    }, { rootMargin: '0px 0px -8% 0px' })
    io.observe(danhSach)
    return () => io.disconnect()
  }, [])
  const batDau = <a className="pill" href={vaoApp ?? '/dang-ky'}>{vaoApp ? 'Vào trang của tôi' : 'Dùng thử miễn phí'}<MuiTenWeb /></a>
  return <KhungWeb onClick={onClick} vaoApp={vaoApp} className="lumor-landing">
    <section className="wrap hero">
      <div className="hero-inner">
        <h1>Quản lý cả tòa nhà.<span>Từ phòng đến tiền thuê.</span></h1>
        <div className="hero-copy">
          <p className="lede">Lumor dành cho chủ nhà trọ và chung cư mini: quản lý phòng, hợp đồng, hóa đơn và sửa chữa trên cùng một hệ thống. Người thuê xem tiền nhà và báo hỏng ngay trên điện thoại.</p>
          <div className="hero-actions">{batDau}<a className="pill soft" href="/tham-gia">Có mã mời</a><a className="hero-mobile-find" href="/tim-phong">Tìm phòng</a></div>
        </div>
      </div>
      <figure>
        <div className="product-stage">
          <img className="wide" src="/landing/v5-tien.webp" width={1905} height={1215} alt="Màn Tiền của chủ nhà Lumor V5: công nợ theo tòa và theo từng phòng" />
          <img className="phone" onAnimationEnd={(e) => { if (e.animationName === 'hero-arrive') e.currentTarget.parentElement?.setAttribute('data-arrived', '') }} src="/landing/v5-hoa-don.webp" width={585} height={1266} alt="Màn Tiền nhà của người thuê phòng 101: số còn phải trả và chi tiết hóa đơn" />
        </div>
        <figcaption className="caption">Chủ nhà theo dõi khoản thu · Người thuê xem hóa đơn (dữ liệu mẫu)</figcaption>
      </figure>
    </section>
    <nav className="wrap story-nav" aria-label="Khám phá Lumor">
      <a href="#van-hanh">Phòng và hợp đồng <MuiTenWeb /></a>
      <a href="#cach-hoat-dong">Hóa đơn và công nợ <MuiTenWeb /></a>
      <a href="#sua-chua">Báo hỏng và sửa chữa <MuiTenWeb /></a>
    </nav>
    <section className="wrap section story-rooms" id="van-hanh" aria-labelledby="rooms-title">
      <div className="story-intro">
        <h2 id="rooms-title">Từ phòng trống đến lúc bàn giao.</h2>
        <p className="lede">Mở một phòng để xem đang trống hay có khách, rồi tra lại hợp đồng và hóa đơn của chính phòng đó.</p>
      </div>
      <div className="story-room-grid">
        <figure>
          <img src="/landing/v5-so-do-tang.webp" width={1100} height={598} loading="lazy" decoding="async" alt="Sơ đồ tầng trong Lumor: các phòng trống và đang thuê được đánh dấu riêng" />
          <figcaption className="caption">Sơ đồ tầng của một tòa nhà trong Lumor · Dữ liệu mẫu</figcaption>
        </figure>
        <dl className="story-list" ref={danhSachPhong}>
          <div><dt>Quản lý phòng theo tầng</dt><dd>Xem trạng thái trên sơ đồ hoặc bảng, tra giá thuê và thông tin từng phòng.</dd></div>
          <div><dt>Đăng phòng và nhận lịch xem</dt><dd>Đưa phòng lên trang Tìm phòng để khách xem ảnh, giá và gửi yêu cầu đặt lịch.</dd></div>
          <div><dt>Theo dõi hợp đồng và tiền cọc</dt><dd>Ghi nhận tiền cọc, theo dõi hạn thuê và tra lịch sử khi gia hạn hoặc trả phòng.</dd></div>
        </dl>
      </div>
    </section>
    <section className="wrap section chapter" id="cach-hoat-dong">
      <div>
        <h2>Một kỳ tiền nhà, ba việc rõ ràng.</h2>
        <p className="lede">Mỗi phòng có một hóa đơn theo kỳ. Chủ nhà biết phòng nào còn nợ, người thuê biết khoản nào cần trả.</p>
        <ol className="steps">
          <li><div><strong>Ghi điện nước</strong><p>Nhập chỉ số mới theo phòng và kiểm lại trước khi khóa kỳ ghi.</p></div></li>
          <li><div><strong>Kiểm tra rồi gửi hóa đơn</strong><p>Lumor tính theo giá dịch vụ của tòa. Kiểm tra bản nháp trước khi phát hành để người thuê thấy từng khoản.</p></div></li>
          <li><div><strong>Theo dõi đã thu và còn nợ</strong><p>Xem số còn phải thu theo tòa, phòng hoặc người thuê. Người thuê có thể trả bằng QR khi tòa đã bật tính năng.</p></div></li>
        </ol>
      </div>
      <HoaDonMau />
    </section>
    <div className="repair-band">
      <section className="wrap section chapter" id="sua-chua" aria-labelledby="repair-title">
        <div>
          <h2 id="repair-title">Một yêu cầu sửa chữa, ai cũng biết tới đâu.</h2>
          <p className="lede">Từ ảnh người thuê gửi đến lúc quản lý nghiệm thu, cả nhóm theo dõi cùng một yêu cầu. Bấm từng bước để xem việc chuyển tay ra sao.</p>
        </div>
        <SuaChuaMau />
      </section>
    </div>
    <section className="wrap section chapter" aria-labelledby="roles-title">
      <div>
        <h2 id="roles-title">Mỗi người thấy phần việc của mình.</h2>
        <p className="lede">Chủ nhà cấp vai trò khi mời thành viên. Quản lý làm việc trên các tòa được giao.</p>
      </div>
      <dl className="story-list role-list">
        <div><dt>Chủ nhà</dt><dd>Theo dõi tình trạng phòng, doanh thu và công nợ theo tòa; phân công quản lý.</dd></div>
        <div><dt>Quản lý</dt><dd>Ghi chỉ số, lập hóa đơn, xử lý lịch xem phòng và điều phối sửa chữa ở tòa được giao.</dd></div>
        <div><dt>Người thuê</dt><dd>Xem hợp đồng, tiền nhà và gửi yêu cầu báo hỏng từ điện thoại.</dd></div>
        <div><dt>Thợ</dt><dd>Xem việc được giao, gửi báo giá và cập nhật kết quả để quản lý nghiệm thu.</dd></div>
      </dl>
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
        <details><summary>Tòa nhà có bảng giá điện nước riêng được không?</summary><p>Có. Khi thiết lập tòa, bạn khai báo giá các dịch vụ, chẳng hạn điện, nước và vệ sinh. Lumor dùng bảng giá đó để tính hóa đơn.</p></details>
        <details><summary>Mọi tòa đều thanh toán được bằng QR?</summary><p>Chỉ khi tính năng thanh toán QR đã được bật cho tòa. Người thuê vẫn có thể xem hóa đơn và số còn phải trả.</p></details>
        <details><summary>Khách mới có cần mã mời để xem phòng?</summary><p>Không. Khách có thể xem phòng công khai và gửi yêu cầu đặt lịch. Mã mời dùng để tham gia tổ chức với vai trò được cấp.</p></details>
      </div>
    </section>
    <section className="wrap closing"><h2>Bắt đầu với tòa nhà đầu tiên.</h2><p className="lede">Tạo tài khoản, thêm tòa và khai báo các phòng để bắt đầu quản lý trên Lumor.</p>{batDau}</section>
  </KhungWeb>
}
