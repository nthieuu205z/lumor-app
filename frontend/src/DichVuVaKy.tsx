import { useEffect, useRef, useState, type FormEvent } from 'react'
import { NhapTien, kiemTraNhapTien } from './design/forms/NhapTien'
import { managementRequest, type Service } from './managementApi'
import { BuildingSelect, Field, Feedback, SaveButton, fieldStyle, gridStyle, today, useAction, useBuildings } from './ManagementShared'
import { Button } from './design/core/Button'
import { Icon } from './design/core/Icon'
import { StatusTag } from './design/core/StatusTag'
import { EmptyState } from './design/feedback/EmptyState'
import { Card } from './design/layout/Card'
import { DauTrang } from './design/layout/DauTrang'
import { DataTable, type DataTableColumn } from './design/table/DataTable'
import './DanhMucPhongPanel.css'

type Price = { id: number; donGia: string; ngayHieuLuc: string; dangApDung: boolean }
type Tier = { bac: number; tuSoLuong: string; denSoLuong: string; tyLe: string }
type TierSet = { ngayHieuLuc: string; dangApDung: boolean; cacBac: Tier[] }
const MAU_DICH_VU_GOI_Y = [
  { nhan: 'Điện (kWh)', ten: 'Điện sinh hoạt', cachTinh: 'THEO_CHI_SO', cheDoGia: 'BAC_THANG', donVi: 'kWh', laDien: true },
  { nhan: 'Nước (m³)', ten: 'Nước sinh hoạt', cachTinh: 'THEO_CHI_SO', cheDoGia: 'CO_DINH', donVi: 'm³', laDien: false },
  { nhan: 'Internet', ten: 'Internet Wifi', cachTinh: 'CO_DINH', cheDoGia: 'CO_DINH', donVi: 'Phòng', laDien: false },
  { nhan: 'Rác & Vệ sinh', ten: 'Vệ sinh & Rác', cachTinh: 'THEO_NGUOI', cheDoGia: 'CO_DINH', donVi: 'Người', laDien: false },
  { nhan: 'Gửi xe máy', ten: 'Gửi xe máy', cachTinh: 'THEO_SO_LUONG', cheDoGia: 'CO_DINH', donVi: 'Chiếc', laDien: false },
] as const

const empty = { ten: '', cachTinh: 'THEO_CHI_SO', cheDoGia: 'CO_DINH', donVi: 'kWh', laDien: false }
const bacDau: Tier = { bac: 1, tuSoLuong: '0', denSoLuong: '', tyLe: '1' }
export default function DichVuVaKy({ token }: { token: string }) {
  const building = useBuildings(token, true)
  const [services, setServices] = useState<Service[]>([])
  const [moForm, setMoForm] = useState(false)
  const [selected, setSelected] = useState<number | null>(null)
  const [form, setForm] = useState(empty)
  const [prices, setPrices] = useState<Price[]>([])
  const [sets, setSets] = useState<TierSet[]>([])
  const [date, setDate] = useState(today())
  const [price, setPrice] = useState('')
  const [average, setAverage] = useState('')
  const [tiers, setTiers] = useState<Tier[]>([bacDau])
  const action = useAction()
  const panelRef = useRef<HTMLDialogElement>(null)
  const tenRef = useRef<HTMLInputElement>(null)
  async function load() { if (building.buildingId) setServices(await managementRequest<Service[]>(token, `/api/toa-nha/${building.buildingId}/dich-vu`)) }
  useEffect(() => { setMoForm(false); setSelected(null); setServices([]); if (building.buildingId) void action.run(load, '') }, [building.buildingId, token])
  useEffect(() => {
    const panel = panelRef.current
    if (!moForm || !panel) return
    if (typeof panel.showModal === 'function') panel.showModal()
    else panel.setAttribute('open', '')
    tenRef.current?.focus()
    return () => { if (panel.open) panel.close?.() }
  }, [moForm])
  useEffect(() => {
    if (!selected) {
      setPrices([])
      setSets([])
      return
    }
    let active = true
    Promise.allSettled([
      managementRequest<Price[]>(token, `/api/dich-vu/${selected}/bang-gia`),
      managementRequest<TierSet[]>(token, `/api/dich-vu/${selected}/bac-thang`),
    ]).then(([resPrices, resSets]) => {
      if (!active) return
      if (resPrices.status === 'fulfilled') {
        setPrices(resPrices.value)
      } else {
        setPrices([])
        if (form.cheDoGia === 'CO_DINH') {
          action.setError(resPrices.reason instanceof Error ? resPrices.reason.message : 'Không thể tải bảng giá cố định')
        }
      }
      if (resSets.status === 'fulfilled') {
        setSets(resSets.value)
      } else {
        setSets([])
        if (form.cheDoGia === 'BAC_THANG') {
          action.setError(resSets.reason instanceof Error ? resSets.reason.message : 'Không thể tải bảng giá bậc thang')
        }
      }
    })
    return () => {
      active = false
    }
  }, [selected, token, form.cheDoGia])
  async function saveService(e: FormEvent) { e.preventDefault(); if (!building.buildingId) return; await action.run(async () => { const row = await managementRequest<Service>(token, `/api/toa-nha/${building.buildingId}/dich-vu${selected ? `/${selected}` : ''}`, selected ? 'PUT' : 'POST', form); await load(); setSelected(row.id) }) }
  async function savePrice(e: FormEvent<HTMLFormElement>) { e.preventDefault(); if (!selected || !kiemTraNhapTien(e.currentTarget)) return; await action.run(async () => { if (form.cheDoGia === 'BAC_THANG') { await managementRequest(token, `/api/dich-vu/${selected}/bac-thang`, 'POST', { ngayHieuLuc: date, giaBanLeBinhQuan: average, cacBac: tiers.map((t) => ({ ...t, denSoLuong: t.denSoLuong || null })) }); setSets(await managementRequest(token, `/api/dich-vu/${selected}/bac-thang`)) } else { await managementRequest(token, `/api/dich-vu/${selected}/bang-gia`, 'POST', { ngayHieuLuc: date, donGia: price }); setPrices(await managementRequest(token, `/api/dich-vu/${selected}/bang-gia`)) } }, 'Đã thêm phiên bản giá mới; lịch sử giá được giữ nguyên.') }
  const dongForm = { display: 'grid', gap: 14 } as const
  const moDichVu = (s?: Service) => {
    setSelected(s?.id ?? null)
    setForm(s ? { ten: s.ten, cachTinh: s.cachTinh, cheDoGia: s.cheDoGia, donVi: s.donVi, laDien: s.laDien } : empty)
    setDate(today()); setPrice(''); setAverage(''); setTiers([bacDau])
    action.setError(null); action.setSuccess(null)
    setMoForm(true)
  }
  const dongDichVu = () => {
    if (action.busy) return
    panelRef.current?.close?.()
    setMoForm(false)
    setSelected(null)
    action.setError(null)
  }
  const cot: DataTableColumn<Service>[] = [
    { key: 'ten', label: 'Dịch vụ', the: 'tieu-de', sortable: true, sortValue: (s) => s.ten, render: (s) => <><span className="td-main">{s.ten}</span><div className="td-sub">{labelCalculation(s.cachTinh)} · {s.cheDoGia === 'BAC_THANG' ? 'Bậc thang' : 'Đơn giá cố định'} · {s.donVi}</div></> },
    { key: 'trangThai', label: 'Trạng thái', render: (s) => <StatusTag tone={s.dangSuDung ? 'done' : 'closed'}>{s.dangSuDung ? 'Đang sử dụng' : 'Ngừng sử dụng'}</StatusTag> },
    {
      key: 'thaoTac', label: 'Thao tác', align: 'num', the: 'hanh-dong',
      render: (s) => <div className="td-acts" style={{ flexWrap: 'wrap' }}>
        <Button variant="secondary" size="sm" blocked={action.busy} aria-haspopup="dialog" onClick={() => moDichVu(s)}>Sửa dịch vụ và giá</Button>
        <Button variant="text" size="sm" blocked={action.busy} onClick={() => void action.run(async () => { await managementRequest(token, `/api/toa-nha/${building.buildingId}/dich-vu/${s.id}/trang-thai`, 'PUT', { dangSuDung: !s.dangSuDung }); await load() })}>{s.dangSuDung ? 'Ngừng sử dụng' : 'Sử dụng lại'}</Button>
      </div>,
    },
  ]
  const tenToa = building.buildings.find((b) => b.id === building.buildingId)?.ten ?? 'Chưa chọn toà'
  return <section className="dv-trang" aria-label="Giá dịch vụ & cài đặt" style={{ display: 'grid', gap: 16, minWidth: 0 }}>
    <style>{CSS_BO_CUC}</style>
    <DauTrang
      tieuDe="Giá dịch vụ & cài đặt"
      phu={`${tenToa} · áp dụng cho hoá đơn từ tháng sau`}
      hanhDong={<>
        <BuildingSelect buildings={building.buildings} value={building.buildingId} onChange={building.setBuildingId} />
        <Button variant="primary" blocked={action.busy || !building.buildingId} aria-haspopup="dialog" onClick={() => moDichVu()}><Icon name="plus" />Thêm dịch vụ</Button>
      </>}
    />
    {!moForm && <Feedback error={action.error ?? building.error} success={action.success} />}
      <Card>
        {services.length === 0
          ? <EmptyState title="Chưa có dịch vụ nào" body="Bấm Thêm dịch vụ để khai báo dịch vụ đầu tiên, rồi đặt giá theo ngày hiệu lực." />
          : <DataTable rows={services} columns={cot} getRowId={(s) => s.id} timTheo={(s) => s.ten} searchLabel="Tìm dịch vụ" noun="dịch vụ" pageSize={20} />}
      </Card>
    {moForm && <dialog ref={panelRef} className="dp-panel dv-panel" aria-labelledby="dv-panel-title" onCancel={(e) => { e.preventDefault(); dongDichVu() }}>
        <header className="dp-panel-dau">
          <div><h2 id="dv-panel-title">{selected ? 'Sửa dịch vụ và giá' : 'Thêm dịch vụ'}</h2><p>{tenToa}</p></div>
          <Button variant="secondary" aria-label="Đóng" blocked={action.busy} onClick={dongDichVu}><Icon name="x" /></Button>
        </header>
        <Feedback error={action.error} success={action.success} />
          <form onSubmit={saveService} style={dongForm}>
            {!selected && <div className="row-wrap" role="group" aria-label="Mẫu dịch vụ gợi ý">
              {MAU_DICH_VU_GOI_Y.map((m) => (
                <button key={m.nhan} type="button" className="chip" onClick={() => setForm({ ten: m.ten, cachTinh: m.cachTinh, cheDoGia: m.cheDoGia, donVi: m.donVi, laDien: m.laDien })}>{m.nhan}</button>
              ))}
            </div>}
            <div style={gridStyle}><Field title="Tên dịch vụ"><input ref={tenRef} style={fieldStyle} required value={form.ten} onChange={(e) => setForm({ ...form, ten: e.target.value })} /></Field><Field title="Cách tính"><select style={fieldStyle} value={form.cachTinh} onChange={(e) => setForm({ ...form, cachTinh: e.target.value })}>{['THEO_CHI_SO','CO_DINH','THEO_NGUOI','THEO_SO_LUONG'].map((c) => <option key={c} value={c}>{labelCalculation(c)}</option>)}</select></Field><Field title="Chế độ giá"><select style={fieldStyle} value={form.cheDoGia} onChange={(e) => setForm({ ...form, cheDoGia: e.target.value })}><option value="CO_DINH">Đơn giá cố định</option><option value="BAC_THANG">Biểu giá bậc thang</option></select></Field><Field title="Đơn vị"><input style={fieldStyle} required value={form.donVi} onChange={(e) => setForm({ ...form, donVi: e.target.value })} /></Field></div>
            <label className="check"><input type="checkbox" checked={form.laDien} onChange={(e) => setForm({ ...form, laDien: e.target.checked })} /> Dịch vụ điện</label>
            <div className="row-wrap"><Button variant="secondary" blocked={action.busy} onClick={dongDichVu}>Huỷ</Button><SaveButton busy={action.busy || !building.buildingId}>Lưu dịch vụ</SaveButton></div>
          </form>
        {selected ? <Card title="Thêm phiên bản giá theo ngày hiệu lực">
          <form onSubmit={savePrice} style={dongForm}>
            <Field title="Ngày hiệu lực"><input type="date" style={fieldStyle} required value={date} onChange={(e) => setDate(e.target.value)} /></Field>
            {form.cheDoGia === 'BAC_THANG' ? <>
              <Field title="Giá bán lẻ điện bình quân (đồng)"><NhapTien style={fieldStyle} decimal min={0} required value={average} onValueChange={setAverage} /></Field>
              {tiers.map((tier, i) => <div key={i} className="card-sunken" style={dongForm}><strong>Bậc {i + 1}</strong><div style={gridStyle}>{(['tuSoLuong', 'denSoLuong', 'tyLe'] as const).map((key) => <Field key={key} title={{ tuSoLuong: 'Từ lượng', denSoLuong: 'Đến lượng (để trống: không giới hạn)', tyLe: 'Tỷ lệ so với giá bình quân' }[key]}><input style={fieldStyle} type="number" step="0.0001" min="0" required={key !== 'denSoLuong'} value={tier[key]} onChange={(e) => setTiers(tiers.map((t, j) => j === i ? { ...t, [key]: e.target.value } : t))} /></Field>)}</div></div>)}
              <div className="row-wrap"><Button variant="secondary" onClick={() => {
                const lastTier = tiers.at(-1)
                const prevDen = lastTier?.denSoLuong?.trim()
                if (!prevDen || isNaN(Number(prevDen))) {
                  action.setError('Cần nhập giới hạn (Đến lượng) cho bậc hiện tại trước khi thêm bậc mới.')
                  return
                }
                const nextTu = String(Number(prevDen) + 1)
                setTiers([...tiers, { bac: tiers.length + 1, tuSoLuong: nextTu, denSoLuong: '', tyLe: '1' }])
              }}>Thêm bậc</Button>{tiers.length > 1 ? <Button variant="text" onClick={() => setTiers(tiers.slice(0, -1))}>Bỏ bậc cuối</Button> : null}</div>
              {sets.map((s) => <p key={s.ngayHieuLuc} className="t-sm" style={{ margin: 0 }}>Hiệu lực {s.ngayHieuLuc} · {s.cacBac.length} bậc{s.dangApDung ? ' · Đang áp dụng' : ''}</p>)}
            </> : <>
              <Field title="Đơn giá (đồng)"><NhapTien style={fieldStyle} decimal min={0} required value={price} onValueChange={setPrice} /></Field>
              {prices.map((p) => <p key={p.id} className="t-sm" style={{ margin: 0 }}>{p.ngayHieuLuc}: {p.donGia} đồng{p.dangApDung ? ' · Đang áp dụng' : ''}</p>)}
            </>}
            <div><Button type="submit" variant="secondary" blocked={action.busy}>Lưu phiên bản giá</Button></div>
          </form>
        </Card> : null}
    </dialog>}
  </section>
}
const CSS_BO_CUC = `
  .dv-panel > :not(:first-child) { margin-block-start: 16px; }
  .dv-panel > form > .row-wrap:last-child { justify-content: flex-end; }
  @media (max-width: 767px) {
    .dv-trang .table-wrap { margin-inline: 0; padding-inline: 0; }
    .dv-trang .ma-dautrang-act .btn { min-height: 44px; }
    .dv-trang .table.table-cards tbody td[data-the="hanh-dong"] { display: block; flex-basis: 100%; }
    .dv-trang .table .td-acts .btn { min-height: 44px; }
    .dv-panel :is(.btn, .chip) { min-height: 44px; }
  }
`
function labelCalculation(value: string) { return ({ THEO_CHI_SO:'Theo chỉ số',CO_DINH:'Cố định theo phòng',THEO_NGUOI:'Theo đầu người',THEO_SO_LUONG:'Theo số lượng' } as Record<string,string>)[value] ?? value }
