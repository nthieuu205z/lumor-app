import { useRef, useState } from 'react'
import { Button } from '../core/Button'
import { Icon } from '../core/Icon'

export function AnhPhongTo({ alt, nhan, src, taiAnh }: { alt: string; nhan: string; src?: string; taiAnh: () => Promise<string> }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [urlMoi, setUrl] = useState<string | null>(null)
  const url = urlMoi ?? src
  const [loi, setLoi] = useState(false)
  const [dangTai, setDangTai] = useState(false)

  async function tai() {
    setDangTai(true)
    setLoi(false)
    try { setUrl(await taiAnh()) }
    catch { setLoi(true) }
    finally { setDangTai(false) }
  }

  function mo() {
    dialog.current?.showModal()
    if ((!url || loi) && !dangTai) void tai()
  }

  return <>
    <Button variant="secondary" size="sm" aria-haspopup="dialog" aria-label={url && !loi ? `Phóng to ${alt.toLowerCase()}` : undefined} style={url && !loi ? { padding: 0, cursor: 'zoom-in', overflow: 'hidden' } : { minHeight: 44 }} onClick={mo}>
      {url && !loi ? <img src={url} alt={alt} onError={() => setLoi(true)} style={{ display: 'block', width: 112, height: 84, objectFit: 'cover' }} /> : <><Icon name="camera" />{nhan}</>}
    </Button>
    <dialog className="ma-anh-phong-to" ref={dialog} aria-label={alt} onClick={(e) => { if (e.target === e.currentTarget) dialog.current?.close() }}>
      <div className="ma-anh-phong-to-khung">
        <Button aria-label="Đóng ảnh" variant="secondary" onClick={() => dialog.current?.close()} style={{ justifySelf: 'end', minHeight: 44 }}><Icon name="x" />Đóng</Button>
        {dangTai ? <p role="status">Đang tải ảnh…</p> : loi ? <div role="alert">Không thể tải ảnh. <Button variant="secondary" onClick={() => void tai()}>Thử tải lại</Button></div>
          : url ? <img src={url} alt={alt} onError={() => setLoi(true)} /> : null}
      </div>
    </dialog>
  </>
}
