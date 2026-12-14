import { useCallback, useEffect, useRef, useState } from 'react'
import { danhDauThongBaoDaDoc, fetchThongBao, type ThongTinHopThongBao } from './api'
import './ChuongThongBao.css'
import { Button } from './design/core/Button'
import { Icon } from './design/core/Icon'
import type { TrangProps } from './dinhTuyen'
import { SU_KIEN_CHUA_DOC } from './ThongBao'

function truocDay(iso: string): string {
  const phut = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 60000))
  if (phut < 1) return 'Vừa xong'
  if (phut < 60) return `${phut} phút trước`
  if (phut < 1440) return `${Math.floor(phut / 60)} giờ trước`
  return new Date(iso).toLocaleDateString('vi-VN')
}

export default function ChuongThongBao({ token, dieuHuong, onUnreadCountChange }: TrangProps & {
  onUnreadCountChange?: (count: number) => void
}) {
  const [hop, setHop] = useState<ThongTinHopThongBao | null>(null)
  const [mo, setMo] = useState(false)
  const [loiTai, setLoiTai] = useState(false)
  const [loiDanhDau, setLoiDanhDau] = useState(false)
  const [dangDanhDau, setDangDanhDau] = useState(false)
  const goc = useRef<HTMLDivElement>(null)
  const nutRef = useRef<HTMLButtonElement>(null)
  const popRef = useRef<HTMLDivElement>(null)

  const tai = useCallback(async () => {
    setLoiTai(false)
    try {
      const data = await fetchThongBao(token)
      setHop(data)
      onUnreadCountChange?.(data.soChuaDoc)
    } catch { setLoiTai(true) }
  }, [token, onUnreadCountChange])

  useEffect(() => { void tai() }, [tai])
  useEffect(() => {
    const nghe = (e: Event) => setHop((h) => h ? { ...h, soChuaDoc: (e as CustomEvent<number>).detail } : h)
    window.addEventListener(SU_KIEN_CHUA_DOC, nghe)
    return () => window.removeEventListener(SU_KIEN_CHUA_DOC, nghe)
  }, [])

  const dong = useCallback((traFocus: boolean) => {
    setMo(false)
    if (traFocus) nutRef.current?.focus()
  }, [])

  useEffect(() => {
    if (!mo) return
    popRef.current?.focus({ preventScroll: true })
    const phim = (e: KeyboardEvent) => { if (e.key === 'Escape') dong(true) }
    const ngoai = (e: PointerEvent) => { if (!goc.current?.contains(e.target as Node)) dong(false) }
    document.addEventListener('keydown', phim)
    document.addEventListener('pointerdown', ngoai)
    return () => { document.removeEventListener('keydown', phim); document.removeEventListener('pointerdown', ngoai) }
  }, [mo, dong])

  const soChuaDoc = hop?.soChuaDoc ?? 0
  const tin = (hop?.thongBao ?? []).slice(0, 5)

  async function danhDauTatCa() {
    setDangDanhDau(true)
    setLoiDanhDau(false)
    const ketQua = await Promise.allSettled((hop?.thongBao ?? []).filter((t) => !t.daDoc).map((t) => danhDauThongBaoDaDoc(token, t.maThamChieu)))
    await tai()
    setLoiDanhDau(ketQua.some((kq) => kq.status === 'rejected'))
    setDangDanhDau(false)
    if (popRef.current && document.activeElement === document.body) popRef.current.focus({ preventScroll: true })
  }

  function moTrang(e: React.MouseEvent<HTMLAnchorElement>) {
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
    e.preventDefault()
    dong(false)
    dieuHuong(e.currentTarget.pathname + e.currentTarget.search)
  }

  return (
    <div className="chuong" ref={goc}>
      <button
        type="button" ref={nutRef} className="icon-btn" data-testid="chuong-nut"
        aria-label={soChuaDoc ? `Thông báo, ${soChuaDoc} chưa đọc` : 'Thông báo'} aria-haspopup="dialog" aria-expanded={mo} aria-controls={mo ? 'chuong-hop' : undefined}
        onClick={() => { if (mo) dong(true); else { setMo(true); setLoiDanhDau(false); void tai() } }}
      >
        <Icon name="bell" />
        {soChuaDoc ? <span className="chuong-n" data-testid="chuong-so" aria-hidden="true">{soChuaDoc > 99 ? '99+' : soChuaDoc}</span> : null}
      </button>
      {mo ? (
        <div id="chuong-hop" className="pop" role="dialog" aria-label="Thông báo" tabIndex={-1} ref={popRef}>
          <header className="pop-h">
            <div>
              <h2 className="h3">Thông báo</h2>
              <p className="chuong-caption" aria-live="polite">{soChuaDoc ? `${soChuaDoc} chưa đọc` : 'Xem nhanh các cập nhật gần đây'}</p>
            </div>
            <Button variant="text" size="sm" aria-label="Đóng thông báo" onClick={() => dong(true)}><Icon name="x" /></Button>
          </header>
          <div className="chuong-content">
            {loiTai ? <div className="chuong-state" role="alert"><p>Không tải được thông báo.</p><Button variant="secondary" size="sm" onClick={() => void tai()}>Thử lại</Button></div> : null}
            {loiDanhDau ? <p className="chuong-state" role="alert">Một số thông báo chưa cập nhật được. Thử lại.</p> : null}
            {!loiTai && !hop ? <p className="chuong-state" role="status">Đang tải thông báo…</p> : null}
            {!loiTai && hop && tin.length === 0 ? <div className="chuong-state"><Icon name="bell" /><strong>Chưa có thông báo nào</strong><p>Cập nhật về hóa đơn, sự cố và tòa nhà sẽ hiện ở đây.</p></div> : null}
            {tin.map((t) => (
              <a key={t.maThamChieu} className="irow" data-unread={!t.daDoc} href={`/thong-bao?tin=${encodeURIComponent(t.maThamChieu)}`} onClick={moTrang}>
                <span className="chuong-dot" aria-hidden="true" />
                <div className="chuong-copy">
                  <span className="chuong-title">{t.tieuDe}</span>
                  {!t.daDoc ? <span className="sr-only"> · Chưa đọc</span> : null}
                  <span className="chuong-summary">{t.noiDung}</span>
                  <time className="chuong-caption" dateTime={t.taoLuc}>{truocDay(t.taoLuc)}</time>
                </div>
              </a>
            ))}
          </div>
          <footer className="chuong-foot">
            {soChuaDoc > 0 ? <Button variant="text" size="sm" blocked={dangDanhDau} onClick={() => void danhDauTatCa()}>{dangDanhDau ? 'Đang cập nhật…' : 'Đọc tất cả'}</Button> : null}
            <a className="btn btn-secondary btn-sm" href="/thong-bao" onClick={moTrang}>Xem tất cả <Icon name="chevron-right" size="sm" /></a>
          </footer>
        </div>
      ) : null}
    </div>
  )
}