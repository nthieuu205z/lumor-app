import { useEffect, useRef, useState, type KeyboardEvent, type MouseEvent } from 'react'
import { CU, tinhHoaDon } from './hoaDonMau'
import './landing.css'

const d = (n: number) => n.toLocaleString('vi-VN')
const VAI = ['chu', 'quan-ly', 'tho', 'nguoi-thue'] as const
type Vai = (typeof VAI)[number]

/** Trang chủ `/`: landing bán phần mềm Lumor cho chủ nhà. Nguồn thiết kế: docs/design/ardo-landing/prototype (đã duyệt, nút chính "Dùng thử miễn phí"). */
// Fable thay nội dung file này; giữ: export default, 3 CTA (Dùng thử miễn phí → /dang-ky, Tìm phòng → /tim-phong, Đăng nhập → /dang-nhap) và đích của chúng.
export default function TrangBanArdo({ onClick }: { onClick?: (e: MouseEvent<HTMLElement>) => void }) {
  useEffect(() => { document.title = 'Lumor — Phần mềm quản lý nhà cho thuê, hoá đơn tự tính' }, [])
  const [vai, setVai] = useState<Vai>('chu')
  const [so, setSo] = useState({ dien: 384, nuoc: 20 })
  const [moMenu, setMoMenu] = useState(false)
  const menu = useRef<HTMLDialogElement>(null)
  const goc = useRef<HTMLDivElement>(null)
  const hd = tinhHoaDon(so.dien, so.nuoc)
  const sai = (['dien', 'nuoc'] as const).filter((k) => !Number.isInteger(so[k]) || so[k] < CU[k])
  const [hdc, setHdc] = useState({ ...tinhHoaDon(384, 20)!, dien: 384, nuoc: 20 })
  // Hoá đơn giữ lần tính hợp lệ gần nhất khi ô đang sai.
  useEffect(() => { if (hd) setHdc({ ...hd, dien: so.dien, nuoc: so.nuoc }) }, [so.dien, so.nuoc]) // eslint-disable-line react-hooks/exhaustive-deps

  const doiVai = (e: KeyboardEvent<HTMLButtonElement>) => {
    const s = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key]
    if (!s) return
    e.preventDefault()
    const n = VAI[(VAI.indexOf(vai) + s + VAI.length) % VAI.length]
    setVai(n)
    document.getElementById('tab-' + n)?.focus()
  }

  // Hiện dần khi cuộn tới; giảm chuyển động hoặc không có IntersectionObserver thì hiện sẵn.
  useEffect(() => {
    if (!window.matchMedia?.('(prefers-reduced-motion: no-preference)').matches || !('IntersectionObserver' in window)) return
    const io = new IntersectionObserver((ds) => ds.forEach((x) => { if (x.isIntersecting) { x.target.classList.add('hien'); io.unobserve(x.target) } }), { rootMargin: '0px 0px -8% 0px' })
    goc.current?.querySelectorAll('[data-hien]').forEach((e) => { e.classList.add('cho'); io.observe(e) })
    return () => io.disconnect()
  }, [])

  return (
    <div className="ardo" ref={goc} onClick={onClick} data-man="landing">
      <a className="bo-qua" href="#noi-dung">Tới nội dung chính</a>

      <header className="dau">
        <div className="khung dau-trong">
          <a className="logo" href="/" aria-label="Lumor, về trang chủ"><img src="/brand/lumor-logo-nho.svg" alt="" width={115} height={26} /></a>
          <nav className="dau-nav" aria-label="Điều hướng chính">
            <a href="#tinh-nang">Tính năng</a>
            <a href="#cach-hoat-dong">Cách hoạt động</a>
            <a href="/tim-phong">Tìm phòng</a>
          </nav>
          <a className="dau-dn" href="/dang-nhap">Đăng nhập</a>
          <a className="nut nut-nho" href="/dang-ky">Dùng thử miễn phí</a>
          <button className="dau-menu" type="button" aria-expanded={moMenu} aria-controls="thuc-don" onClick={() => menu.current?.showModal()}>Menu</button>
        </div>
      </header>

      <dialog className="thuc-don" id="thuc-don" aria-label="Menu" ref={menu} onClose={() => setMoMenu(false)} onToggle={(e) => setMoMenu((e.currentTarget as HTMLDialogElement).open)} onClick={(e) => { if ((e.target as HTMLElement).closest('a')) menu.current?.close() }}>
        <div className="td-dau">
          <a className="logo" href="/" aria-label="Lumor, về trang chủ"><img src="/brand/lumor-logo-nho.svg" alt="" width={115} height={26} /></a>
          <form method="dialog"><button className="dau-menu" autoFocus>Đóng</button></form>
        </div>
        <nav className="td-nav" aria-label="Điều hướng chính trên điện thoại">
          <a href="#tinh-nang">Tính năng</a>
          <a href="#cach-hoat-dong">Cách hoạt động</a>
          <a href="/tim-phong">Tìm phòng</a>
        </nav>
        <div className="td-chan">
          <a className="nut nut-lon nut-phu" href="/dang-nhap">Đăng nhập</a>
          <a className="nut nut-lon" href="/dang-ky">Dùng thử miễn phí</a>
        </div>
      </dialog>

      <main id="noi-dung">

<section className="hero khung">
  <div className="v-intro"><h1 className="t1">Nhà cho thuê, hoá đơn tự tính.</h1>
  <div className="luoi hero-duoi">
    <p className="dan">Lumor là phần mềm quản lý nhà cho thuê và chung cư mini. Ghi chỉ số điện nước mỗi tháng, hoá đơn tính sẵn theo bậc thang, người thuê quét mã QR để trả, còn bạn biết ngay ai đang nợ.</p>
    <div className="hero-nut">
      <a className="lk" href="/tim-phong">Đang tìm phòng? Xem phòng trống</a>
      <a className="nut nut-lon" href="/dang-ky">Dùng thử miễn phí</a>
    </div>
  </div>
  </div><div className="v-demo"><div className="san hero-san" data-hien>
    <img className="hero-may" src="/landing/man-hom-nay.webp" width={1184} height={800} alt="Màn Hôm nay của chủ nhà trong Lumor: còn phải thu 173.450.000 đồng, danh sách ai đang nợ kèm nút gọi, và sáu việc cần quyết trong ngày." />
    <div className="dt"><img src="/landing/man-can-tra.webp" width={390} height={782} alt="Màn Tiền nhà của người thuê trên điện thoại: bạn cần trả 7.580.000 đồng, nút Trả và danh sách các tháng còn thiếu." /></div>
  </div>
  <p className="nho hero-chu">Ảnh chụp từ ứng dụng với dữ liệu mẫu. Bên trái là màn của chủ nhà, bên phải là màn của người thuê.</p></div>
</section>

<section className="dai khung" id="cach-hoat-dong">
  <div className="luoi muc-dau" data-hien>
    <h2 className="t2">Mỗi tháng, bốn bước.</h2>
    <p className="dan">Thử ngay ở bước đầu: đổi chỉ số điện của phòng 101 rồi xem hoá đơn ở bước ba tự tính lại.</p>
  </div>

  <ol className="buoc">
    <li className="luoi b" data-hien>
      <div className="b-chu">
        <h3 className="t3">Đầu tiên, ghi số.</h3>
        <p>Nhập chỉ số điện, nước từng phòng trên điện thoại lúc đi đọc công tơ, hoặc gõ cả bảng trên máy tính. Số nhỏ hơn tháng trước bị chặn ngay.</p>
      </div>
      <form className="ui b-manh" id="ghi-so" data-ui noValidate onSubmit={(e) => e.preventDefault()}>
        <p className="ui-dau"><strong>Phòng 101</strong> <span>An Nhiên Residence · tháng 11/2026</span></p>
        {([['dien', 'so-dien', 'Điện sinh hoạt (kWh)', 'Dùng', hd?.kwh], ['nuoc', 'so-nuoc', 'Nước sạch (m³)', 'Dùng', hd?.m3]] as const).map(([k, id, nhan, , dung]) => (
          <div className="ghi-hang" key={k}>
            <label htmlFor={id}>{nhan}</label>
            <span className="ghi-cu">Tháng trước <b>{CU[k]}</b></span>
            <input id={id} name={k} type="number" inputMode="numeric" min={CU[k]} step={1} value={Number.isNaN(so[k]) ? '' : so[k]} aria-invalid={sai.includes(k)} aria-describedby="loi-ghi" onChange={(e) => setSo({ ...so, [k]: e.target.valueAsNumber })} />
            <output htmlFor={id}>Dùng <b>{dung ?? '—'}</b></output>
          </div>
        ))}
        <p className="ui-loi" id="loi-ghi" role="alert" hidden={!sai.length}>{sai.length ? `Chỉ số ${sai[0] === 'dien' ? 'điện' : 'nước'} mới phải là số nguyên từ ${CU[sai[0]]} trở lên. Số nhỏ hơn tháng trước không lưu được.` : ''}</p>
      </form>
    </li>

    <li className="luoi b" data-hien>
      <div className="b-chu">
        <h3 className="t3">Rồi khoá chỉ số.</h3>
        <p>Lumor kiểm lại giúp: đã ghi đủ phòng chưa, có số nào lùi không. Khoá xong thì chỉ số không sửa được nữa; sai thì lập hoá đơn điều chỉnh.</p>
      </div>
      <div className="b-manh b-khoa"><img src="/landing/man-khoa.webp" width={780} height={330} loading="lazy" alt="Màn Tháng 11/2026 ở bước Khoá chỉ số: đã ghi đủ 9 trên 9 phòng, không có chỉ số nào nhỏ hơn tháng trước." /></div>
    </li>

    <li className="luoi b" data-hien>
      <div className="b-chu">
        <h3 className="t3">Gửi hoá đơn cho cả toà.</h3>
        <p>Hoá đơn nháp được tính sẵn theo đơn giá và bậc thang của từng toà. Xem thử một tờ, rồi gửi cả loạt. Người thuê thấy rõ từng khoản được tính thế nào.</p>
      </div>
      <div className="ui to b-manh" data-ui aria-live="polite">
        <p className="ui-dau"><strong>Hoá đơn tháng 11/2026</strong> <span>Phòng 101 · An Nhiên Residence</span></p>
        <dl>
          <dt>Tiền phòng</dt><dd>3.200.000 ₫</dd>
          <dd className="ct">Trọn tháng</dd>
          <dt>Điện sinh hoạt</dt><dd>{d(hdc.tDien)} ₫</dd>
          <dd className="ct"><span>{CU.dien} → {hdc.dien} · {hdc.kwh} kWh</span>{hdc.bac.map(([n, g], i) => <span key={i}>{n} kWh {i ? 'tiếp' : 'đầu'} × {d(g)} ₫ = {d(n * g)} ₫</span>)}</dd>
          <dt>Nước sạch</dt><dd>{d(hdc.tNuoc)} ₫</dd>
          <dd className="ct">{CU.nuoc} → {hdc.nuoc} · {hdc.m3} m³ × {d(hdc.giaNuoc)} ₫</dd>
          <dt>Vệ sinh khu vực chung</dt><dd>100.000 ₫</dd>
          <dd className="ct">2 người × 50.000 ₫</dd>
          <dt className="tong">Cộng tháng 11</dt><dd className="tong">{d(hdc.tong)} ₫</dd>
        </dl>
        <p className="ui-ghi-chu">Bậc giá điện ở đây là đơn giá mẫu. Mỗi toà tự đặt bảng giá riêng.</p>
      </div>
    </li>

    <li className="luoi b" data-hien>
      <div className="b-chu">
        <h3 className="t3">Cuối cùng, thu tiền.</h3>
        <p>Người thuê quét mã VietQR, tiền vào thẳng tài khoản ngân hàng của bạn, rồi họ bấm báo đã chuyển. Bạn đối chiếu và ghi thu. Phần còn thiếu thành công nợ theo từng người, nhắc được cả loạt.</p>
      </div>
      <div className="b-manh b-thu">
        <div className="dt"><img src="/landing/man-qr.webp" width={390} height={844} loading="lazy" alt="Màn chuyển khoản của người thuê trên điện thoại: mã QR, số tài khoản, nội dung chuyển khoản và nút Tôi đã chuyển khoản." /></div>
        <div className="san"><img src="/landing/man-cong-no.webp" width={790} height={560} loading="lazy" alt="Bảng Còn nợ của chủ nhà: từng người thuê, nợ mấy tháng, đã trả bao nhiêu, còn nợ bao nhiêu." /></div>
      </div>
    </li>
  </ol>
</section>

<section className="dai khung" id="tinh-nang">
  <div className="luoi vai-dau" data-hien>
    <h2 className="t2">Mỗi người một màn hình riêng.</h2>
    <p className="dan">Chủ nhà xem tiền, quản lý chạy việc hằng tháng, thợ nhận việc, người thuê trả tiền. Chọn một vai để xem màn hình của họ.</p>
  </div>
  <div className="luoi vai" data-hien>
    <div className="vai-ten" role="tablist" aria-label="Chọn vai để xem màn hình">
      <button type="button" role="tab" id="tab-chu" aria-controls="vai-chu" aria-selected={vai === 'chu'} tabIndex={vai === 'chu' ? 0 : -1} onClick={() => setVai('chu')} onKeyDown={doiVai}>Chủ nhà</button>
      <button type="button" role="tab" id="tab-quan-ly" aria-controls="vai-quan-ly" aria-selected={vai === 'quan-ly'} tabIndex={vai === 'quan-ly' ? 0 : -1} onClick={() => setVai('quan-ly')} onKeyDown={doiVai}>Quản lý</button>
      <button type="button" role="tab" id="tab-tho" aria-controls="vai-tho" aria-selected={vai === 'tho'} tabIndex={vai === 'tho' ? 0 : -1} onClick={() => setVai('tho')} onKeyDown={doiVai}>Thợ</button>
      <button type="button" role="tab" id="tab-nguoi-thue" aria-controls="vai-nguoi-thue" aria-selected={vai === 'nguoi-thue'} tabIndex={vai === 'nguoi-thue' ? 0 : -1} onClick={() => setVai('nguoi-thue')} onKeyDown={doiVai}>Người thuê</button>
    </div>

    <div className="vai-o" role="tabpanel" id="vai-chu" aria-labelledby="tab-chu" hidden={vai !== 'chu'}>
      <ul className="vai-y">
        <li>Mở ra là thấy còn phải thu bao nhiêu, ai đang nợ, việc gì cần quyết hôm nay.</li>
        <li>Báo cáo doanh thu, tỷ lệ lấp đầy, tiêu thụ điện nước, chi phí bảo trì. Xuất Excel được.</li>
        <li>Hợp đồng từ mẫu có sẵn: ký, gia hạn, thanh lý, giữ và trả cọc.</li>
        <li>Giao từng toà cho từng quản lý. Ai vào tổ chức là do bạn quyết.</li>
      </ul>
      <div className="san vai-san"><img src="/landing/vai-chu.webp" width={1184} height={930} loading="lazy" alt="Màn Báo cáo của chủ nhà: đã thu 116.172.000 đồng, còn nợ 50.398.000 đồng, biểu đồ gửi hoá đơn và đã thu theo tháng, nợ theo thời gian quá hạn." /></div>
    </div>

    <div className="vai-o" role="tabpanel" id="vai-quan-ly" aria-labelledby="tab-quan-ly" hidden={vai !== 'quan-ly'}>
      <ul className="vai-y">
        <li>Làm trọn bốn bước của tháng cho các toà được giao: ghi số, khoá, gửi hoá đơn, ghi thu.</li>
        <li>Sự cố đi một đường thẳng: tiếp nhận, giao thợ, duyệt báo giá, nghiệm thu, trả tiền thợ.</li>
        <li>Phòng và tài sản trong phòng, hợp đồng mới, lịch hẹn xem phòng.</li>
        <li>An toàn PCCC: theo dõi hạn kiểm định của bình chữa cháy và thiết bị.</li>
      </ul>
      <div className="san vai-san"><img src="/landing/vai-quan-ly.webp" width={1184} height={1000} loading="lazy" alt="Màn Sự cố: danh sách việc cần quyết, thợ đang làm, đã xong; bên phải là một yêu cầu sửa điều hoà phòng 403 với tám bước từ báo hỏng tới trả tiền thợ." /></div>
    </div>

    <div className="vai-o" role="tabpanel" id="vai-tho" aria-labelledby="tab-tho" hidden={vai !== 'tho'}>
      <ul className="vai-y">
        <li>Nhận việc trên điện thoại, có sẵn phòng, mô tả và số của người thuê, quản lý để gọi.</li>
        <li>Khảo sát xong gửi báo giá từng dòng vật tư và công, chờ duyệt rồi mới sửa.</li>
        <li>Sửa xong báo nghiệm thu, theo dõi tiền công từng việc.</li>
      </ul>
      <div className="san vai-san hai">
        <div className="dt"><img src="/landing/vai-tho-1.webp" width={390} height={844} loading="lazy" alt="Màn Việc của thợ trên điện thoại: sửa khoá cửa phòng 103, nút gọi người thuê và quản lý, nút Bắt đầu khảo sát." /></div>
        <div className="dt"><img src="/landing/vai-tho-2.webp" width={390} height={844} loading="lazy" alt="Màn Báo giá của thợ trên điện thoại: nhập từng dòng vật tư hoặc công, số lượng, đơn giá và ghi chú cho quản lý." /></div>
      </div>
    </div>

    <div className="vai-o" role="tabpanel" id="vai-nguoi-thue" aria-labelledby="tab-nguoi-thue" hidden={vai !== 'nguoi-thue'}>
      <ul className="vai-y">
        <li>Xem cần trả bao nhiêu và từng khoản được tính thế nào, không phải hỏi lại chủ nhà.</li>
        <li>Quét mã QR để chuyển khoản, bấm báo đã chuyển.</li>
        <li>Báo hỏng kèm ảnh, theo dõi tới khi sửa xong.</li>
        <li>Xem hợp đồng và lịch sử trả tiền của mình. Dùng bằng trình duyệt, không phải cài gì.</li>
      </ul>
      <div className="san vai-san hai">
        <div className="dt"><img src="/landing/vai-nguoi-thue-1.webp" width={390} height={844} loading="lazy" alt="Màn Báo hỏng của người thuê trên điện thoại: chọn hỏng cái gì, mô tả ngắn, chụp ảnh chỗ hỏng, nút Gửi báo hỏng." /></div>
        <img className="roi" src="/landing/vai-nguoi-thue-2.webp" width={390} height={524} loading="lazy" alt="Phần Tháng 10 tính thế nào trong hoá đơn của người thuê: tiền phòng, điện, nước, internet, vệ sinh, cộng 3.790.000 đồng." />
      </div>
    </div>
  </div>
</section>

<section className="dai khung">
  <div className="luoi dang" data-hien>
    <h2 className="t2">Phòng trống tự lên trang tìm phòng.</h2>
    <div className="san dang-san">
      <img src="/landing/man-tim-phong.webp" width={1200} height={1300} loading="lazy" alt="Trang Tìm phòng công khai: 12 phòng đang trống ở 6 toà, mỗi phòng có ảnh, giá thuê, giá điện nước." />
      <p className="dang-tat" aria-hidden="true"><strong>Đang tắt.</strong> Phòng trống chỉ người trong tổ chức thấy.</p>
    </div>
    <div className="dang-chu">
      <p>Bật một công tắc trong hồ sơ toà. Phòng nào đang trống sẽ hiện ở trang tìm phòng của Lumor, kèm ảnh, giá thuê và giá điện nước từng khoản. Có người thuê thì phòng tự ẩn. Người xem đặt lịch ngay trên trang, lịch hẹn về thẳng màn Lịch xem phòng của quản lý.</p>
      <label className="ui cong-tac" data-ui><input type="checkbox" role="switch" defaultChecked /> Đăng phòng trống lên Lumor</label>
      <a className="lk" href="/tim-phong">Xem trang tìm phòng</a>
    </div>
  </div>
</section>

<section className="toi" id="du-lieu">
  <div className="khung luoi">
    <div className="toi-dau" data-hien>
      <h2 className="t2">Dữ liệu của ai, người đó thấy.</h2>
      <p className="dan">Nhiều chủ nhà cùng dùng Lumor, nhưng mỗi tổ chức là một vùng dữ liệu riêng. Bạn tạo tổ chức thì bạn là chủ.</p>
    </div>
    <ul className="toi-ds" data-hien>
      <li><h3 className="t3">Mỗi tổ chức một vùng riêng.</h3><p>Toà nhà, hợp đồng, hoá đơn, người thuê chỉ người trong tổ chức mở được. Yêu cầu từ tổ chức khác bị máy chủ từ chối, kể cả khi đoán đúng đường dẫn.</p></li>
      <li><h3 className="t3">Mỗi vai chỉ thấy phần của mình.</h3><p>Quản lý thấy toà được giao. Thợ thấy việc được giao. Người thuê thấy phòng, hợp đồng và hoá đơn của mình.</p></li>
      <li><h3 className="t3">Mọi thay đổi đều có nhật ký.</h3><p>Ai sửa chỉ số, ai ghi thu, ai duyệt báo giá, lúc nào: đều ghi lại và không sửa được về sau.</p></li>
      <li><h3 className="t3">Tiền không đi qua Lumor.</h3><p>Người thuê chuyển khoản thẳng vào tài khoản ngân hàng của bạn. Lumor chỉ tạo mã QR và ghi sổ.</p></li>
    </ul>
  </div>
</section>

<section className="dai khung">
  <div className="luoi hoi">
    <h2 className="t2" data-hien>Câu hỏi thường gặp</h2>
    <div className="hoi-ds" data-hien>
      <details name="hoi" open>
        <summary>Lumor có mất phí không? <span className="cj" aria-hidden="true"></span></summary>
        <p>Hiện chưa. Lumor đang ở giai đoạn thử nghiệm và chưa thu tiền. Nếu sau này có gói trả phí, bạn sẽ được báo trước.</p>
      </details>
      <details name="hoi">
        <summary>Tôi chỉ có một nhà trọ vài phòng, dùng được không? <span className="cj" aria-hidden="true"></span></summary>
        <p>Được. Tạo tài khoản, tạo tổ chức của bạn, thêm toà và phòng, nhập đơn giá điện nước là ghi được số của tháng đầu tiên.</p>
      </details>
      <details name="hoi">
        <summary>Mã tham gia là gì? <span className="cj" aria-hidden="true"></span></summary>
        <p>Là mã 10 ký tự chủ nhà hoặc quản lý tạo cho người cần vào tổ chức, gắn sẵn vai, toà và phòng. Mã có hạn dùng và thu hồi được. Người nhận tự tạo tài khoản rồi nhập mã. Một tài khoản tham gia được nhiều tổ chức, ví dụ thợ nhận việc của hai chủ nhà.</p>
      </details>
      <details name="hoi">
        <summary>Người thuê có phải cài ứng dụng không? <span className="cj" aria-hidden="true"></span></summary>
        <p>Không. Người thuê mở Lumor bằng trình duyệt trên điện thoại, tạo tài khoản bằng email rồi nhập mã tham gia bạn gửi.</p>
      </details>
      <details name="hoi">
        <summary>Điện nước tính theo bậc thang được không? <span className="cj" aria-hidden="true"></span></summary>
        <p>Được. Mỗi toà có bảng giá dịch vụ riêng, đặt đồng giá hay bậc thang đều được. Hoá đơn ghi rõ từng bậc để người thuê tự kiểm.</p>
      </details>
      <details name="hoi">
        <summary>Tôi đang tìm phòng thì vào đâu? <span className="cj" aria-hidden="true"></span></summary>
        <p>Vào <a href="/tim-phong">trang Tìm phòng</a>. Xem phòng trống và đặt lịch xem không cần tài khoản.</p>
      </details>
    </div>
  </div>
</section>

<section className="keu">
  <div className="khung luoi" data-hien>
    <div className="keu-chu">
      <h2 className="t2">Bắt đầu từ toà&nbsp;nhà đầu&nbsp;tiên.</h2>
      <p className="dan">Đặt tên cho tổ chức của bạn, tạo tài khoản, thêm toà và phòng. Tháng này ghi số được luôn.</p>
    </div>
    <form className="ui keu-manh" data-ui action="dang-ky.html" method="get">
      <div className="o">
        <label htmlFor="keu-ten">Tên tổ chức của bạn</label>
        <input id="keu-ten" name="toChuc" type="text" maxLength={80} autoComplete="organization" placeholder="Ví dụ: Nhà trọ Hoa Sữa" />
      </div>
      <button className="nut nut-lon nut-day" type="submit">Dùng thử miễn phí</button>
      <p className="nho">Chưa nghĩ ra tên thì để trống, đổi được sau. Có mã tham gia? <a href="/dang-ky">Tạo tài khoản</a> rồi nhập mã.</p>
    </form>
  </div>
</section>

</main>

      <footer className="chan">
  <div className="khung">
    <div className="luoi chan-tren" data-hien>
      <p className="chan-loi">Phần mềm quản lý nhà cho thuê và chung cư mini.</p>
      <nav className="chan-cot" aria-label="Sản phẩm">
        <h3>Sản phẩm</h3>
        <a href="#tinh-nang">Tính năng</a>
        <a href="#cach-hoat-dong">Cách hoạt động</a>
        <a href="#du-lieu">Dữ liệu và quyền</a>
      </nav>
      <nav className="chan-cot" aria-label="Tài khoản">
        <h3>Tài khoản</h3>
        <a href="/dang-ky">Dùng thử miễn phí</a>
        <a href="/dang-nhap">Đăng nhập</a>
        <a href="/bat-dau">Nhập mã tham gia</a>
      </nav>
      <nav className="chan-cot" aria-label="Người tìm phòng">
        <h3>Người tìm phòng</h3>
        <a href="/tim-phong">Tìm phòng</a>
      </nav>
    </div>
    <div className="chan-duoi" data-hien>
      <img className="chan-logo" src="/brand/lumor-trang.svg" width={456} height={103} alt="Lumor"/>
      <p>© 2026 Lumor. Dự án học tập, đang thử nghiệm và chưa thu phí.</p>
    </div>
  </div>
</footer>
    </div>
  )
}
