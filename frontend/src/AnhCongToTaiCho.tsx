import { useEffect, useRef, useState } from 'react'
import { fetchLienKetAnh } from './api'
import { Icon } from './design/core/Icon'

export function AnhCongToTaiCho({ token, nhan, tep, anhId, chiDoc, tamChan = false, chon }: {
  token: string; nhan: string; tep?: File | null; anhId?: number | null; chiDoc: boolean; tamChan?: boolean; chon: (tep: File) => void
}) {
  const file = useRef<HTMLInputElement>(null)
  const dialog = useRef<HTMLDialogElement>(null)
  const [url, setUrl] = useState<string>()
  const [urlDaLuu, setUrlDaLuu] = useState<string>()
  const [loi, setLoi] = useState(false)
  useEffect(() => {
    if (!tep) { setUrl(undefined); return }
    const src = URL.createObjectURL(tep)
    setUrl(src)
    return () => URL.revokeObjectURL(src)
  }, [tep])
  const chup = () => { if (file.current) { file.current.value = ''; file.current.click() } }
  const xem = () => {
    setLoi(false)
    setUrlDaLuu(undefined)
    dialog.current?.showModal()
    if (!tep && anhId != null) void fetchLienKetAnh(token, anhId).then(setUrlDaLuu).catch(() => setLoi(true))
  }
  const coAnh = !!tep || anhId != null
  return <span className="ghi-anh-tai-cho">
    {!chiDoc && <input ref={file} type="file" aria-label={`Chọn ảnh ${nhan}`} accept="image/*" capture="environment" disabled={tamChan} hidden onChange={e => {
      const selected = e.target.files?.[0]
      if (selected) chon(selected)
    }} />}
    {(coAnh || !chiDoc) && <button type="button" className="ghi-may-anh" aria-label={`${coAnh ? 'Xem' : 'Chụp'} ảnh ${nhan}`} title={`${coAnh ? 'Xem' : 'Chụp'} ảnh ${nhan}`} disabled={!coAnh && tamChan} onClick={coAnh ? xem : chup}>
      {url ? <img src={url} alt="" /> : <Icon name="camera" size="sm" />}
    </button>}
    {coAnh && <dialog className="ghi-xem-anh" ref={dialog} aria-label={`Ảnh ${nhan}`}>
      <h3>Ảnh {nhan}</h3>
      {url || urlDaLuu ? <img src={url || urlDaLuu} alt={`Ảnh ${nhan}`} /> : <p role="status">{loi ? 'Không tải được ảnh công tơ.' : 'Đang tải ảnh…'}</p>}
      <div className="ghi-anh-hanh-dong">
        {!chiDoc && <button className="btn btn-secondary" type="button" disabled={tamChan} onClick={chup}>Chụp lại</button>}
        <button className="btn btn-secondary" type="button" onClick={() => dialog.current?.close()}>Đóng</button>
      </div>
    </dialog>}
  </span>
}
