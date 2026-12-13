import { useEffect, useState, type MouseEvent } from 'react'
import { fetchToaNha, type ThongTinToaNha } from '../api'
import { EmptyState } from '../design/feedback/EmptyState'
import DanhMucPhong from '../DanhMucPhong'
import { FormToaNha } from '../DanhMucToaNha'
import { Button } from '../design/core/Button'

const BUOC = ['Tạo toà nhà đầu tiên', 'Thêm phòng', 'Mời thành viên']

type Props = { token: string; mobile: boolean; dieuHuong: (duongDan: string) => void; onClick: (e: MouseEvent<HTMLElement>) => void }

export function ManThietLap(props: Props) {
  return <ThietLap key={props.token} {...props} />
}

function ThietLap({ token, mobile, dieuHuong, onClick }: Props) {
  useEffect(() => { document.title = 'Thiết lập tổ chức — Lumor' }, [])
  const [buoc, setBuoc] = useState<0 | 1 | 2 | null>(null)
  const [toa, setToa] = useState<ThongTinToaNha | null>(null)
  const [loi, setLoi] = useState(false)
  const [lanTai, setLanTai] = useState(0)
  useEffect(() => {
    let con = true
    void fetchToaNha(token).then(([dau]) => {
      if (con) { setToa(dau ?? null); setBuoc(dau ? 1 : 0) }
    }, () => { if (con) setLoi(true) })
    return () => { con = false }
  }, [token, lanTai])
  const vaoApp = () => dieuHuong('/hom-nay')
  const row = { display: 'flex', flexWrap: 'wrap', gap: 12 } as const
  return (
    <div onClick={onClick} style={{ maxWidth: 1040, margin: '0 auto', padding: mobile ? '16px' : '32px 24px', fontFamily: 'var(--ma-font-ui)', color: 'var(--ma-text-primary)' }}>
      <a href="/" aria-label="Lumor, về trang chủ"><img src="/brand/lumor-logo-nho.svg" alt="" width={115} height={26} /></a>
      <h1 style={{ margin: '24px 0 8px' }}>Thiết lập tổ chức của bạn</h1>
      <ol role="list" aria-label="Tiến độ thiết lập" style={{ display: 'flex', flexWrap: 'wrap', gap: '8px 24px', listStyle: 'none', padding: 0, margin: '0 0 24px' }}>
        {BUOC.map((ten, i) => (
          <li key={ten} aria-current={buoc === i ? 'step' : undefined} style={{ borderBottom: '2px solid', borderColor: buoc === i ? 'currentColor' : 'transparent', paddingBottom: 4, fontWeight: buoc === i ? 600 : 400 }}>
            Bước {i + 1}/3 · {i === 0 && toa ? 'Thông tin toà nhà' : ten}
          </li>
        ))}
      </ol>
      {buoc === null ? (loi
        ? <EmptyState kind="error" title="Không tải được danh sách toà" actionLabel="Thử lại" onAction={() => { setLoi(false); setLanTai((n) => n + 1) }} />
        : <EmptyState kind="loading" title="Đang tải thiết lập…" />) : null}
      {buoc !== null ? (
        <section aria-label={toa ? 'Thông tin toà nhà' : BUOC[0]} hidden={buoc !== 0}>
          <p>{toa ? `Đã lưu ${toa.ten}. Bạn có thể chỉnh sửa hoặc tiếp tục thêm phòng.` : 'Khai báo toà nhà đầu tiên để bắt đầu thêm phòng và hợp đồng.'}</p>
          <FormToaNha key={toa?.id} token={token} toa={toa} mobile={mobile} onHuy={toa ? () => setBuoc(1) : vaoApp} onXong={(daLuu) => { setToa(daLuu); setBuoc(1) }} />
          <p style={row}>{toa ? <Button variant="secondary" onClick={() => setBuoc(1)}>Tiếp tục: thêm phòng</Button> : <Button variant="text" onClick={vaoApp}>Bỏ qua, vào ứng dụng</Button>}</p>
        </section>
      ) : null}
      {toa ? (
        <section aria-label={BUOC[1]} hidden={buoc !== 1}>
          <p style={{ ...row, marginBottom: 16 }}><Button variant="secondary" onClick={() => setBuoc(0)}>Quay lại</Button></p>
          <DanhMucPhong token={token} mobile={mobile} toaCoDinhId={toa.id} trongThietLap />
          <p style={row}><Button onClick={() => setBuoc(2)}>Tiếp tục: mời thành viên</Button><Button variant="text" onClick={vaoApp}>Bỏ qua, vào ứng dụng</Button></p>
        </section>
      ) : null}
      {buoc === 2 ? (
        <section aria-label={BUOC[2]}>
          <p>Mời quản lý, thợ hoặc người thuê vào tổ chức bằng email hoặc mã tham gia. Làm được cả sau này.</p>
          <p style={row}><Button variant="secondary" onClick={() => setBuoc(1)}>Quay lại</Button><Button onClick={() => dieuHuong('/thanh-vien')}>Mời thành viên</Button><Button variant="text" onClick={vaoApp}>Bỏ qua, vào ứng dụng</Button></p>
        </section>
      ) : null}
    </div>
  )
}
