import { useCallback, useEffect, useState, type FormEvent } from 'react'
import {
  capLaiMatKhauThanhVien, doiToaThanhVien, fetchMaThamGia, fetchThanhVien, fetchToaNha, hanhDongThanhVien, moiThanhVien, taoMaThamGia, thuHoiMaThamGia,
  type DongMaThamGia, type DongThanhVien, type MaVuaTao, type ThongTinToaNha,
} from '../api'
import { Button } from '../design/core/Button'
import { StatusTag, type StatusTagProps } from '../design/core/StatusTag'
import { ConfirmDialog } from '../design/feedback/ConfirmDialog'
import { EmptyState } from '../design/feedback/EmptyState'
import { Toast } from '../design/feedback/Toast'
import { Card } from '../design/layout/Card'
import { DauTrang } from '../design/layout/DauTrang'
import { CheckboxField, CheckboxGroup, FormField, ScreenNotice } from '../design/layout/Screen'
import { DataTable, type DataTableColumn } from '../design/table/DataTable'
import { HopMa, NHAN_VAI, ngayVN } from './HopMa'

const TT_THANH_VIEN: Record<string, [string, StatusTagProps['tone']]> = {
  HOAT_DONG: ['Hoạt động', 'done'], BI_KHOA: ['Đã khoá', 'closed'], CHO_NHAN: ['Chờ nhận', 'waiting'], CHO_DUYET: ['Chờ duyệt', 'urgent'],
}
const TT_MA: Record<string, [string, StatusTagProps['tone']]> = {
  CON_DUNG: ['Còn dùng', 'done'], DA_THU_HOI: ['Đã thu hồi', 'closed'], HET_HAN: ['Hết hạn', 'closed'], DUNG_HET: ['Dùng hết', 'closed'],
}
const loiTu = (e: unknown, mac: string) => (e instanceof Error && e.message ? e.message : mac)

type Dialog =
  | { loai: 'moi' } | { loai: 'tao-ma' } | { loai: 'doi-toa'; tv: DongThanhVien }
  | { loai: 'khoa'; tv: DongThanhVien } | { loai: 'thu-hoi'; ma: DongMaThamGia }

export default function ThanhVien({ token }: { token: string }) {
  const [tab, setTab] = useState<'QUAN_LY' | 'THO' | 'NGUOI_THUE' | 'ma'>('QUAN_LY')
  const [thanhVien, setThanhVien] = useState<DongThanhVien[]>([])
  const [ma, setMa] = useState<DongMaThamGia[]>([])
  const [toa, setToa] = useState<ThongTinToaNha[]>([])
  const [dangTai, setDangTai] = useState(true)
  const [loi, setLoi] = useState<string | null>(null)
  const [tin, setTin] = useState<string | null>(null)
  const [dialog, setDialog] = useState<Dialog | null>(null)
  const [maMoi, setMaMoi] = useState<{ ma: MaVuaTao; soLan: number } | null>(null)

  const tai = useCallback(async () => {
    try {
      const [tv, m, t] = await Promise.all([fetchThanhVien(token), fetchMaThamGia(token), fetchToaNha(token)])
      setThanhVien(tv); setMa(m); setToa(t); setLoi(null)
    } catch (e) { setLoi(loiTu(e, 'Không thể tải dữ liệu thành viên.')) } finally { setDangTai(false) }
  }, [token])
  useEffect(() => { void tai() }, [tai])

  const tenToa = (ids: number[]) => ids.map((id) => toa.find((t) => t.id === id)?.ten ?? `Toà #${id}`).join(', ') || '—'
  const chay = async (viec: () => Promise<unknown>, thanhCong: string) => {
    setLoi(null); setTin(null)
    try { await viec(); setTin(thanhCong); await tai() } catch (e) { setLoi(loiTu(e, 'Không thể thực hiện thao tác.')) }
  }
  const capLink = async (tv: DongThanhVien) => {
    setLoi(null); setTin(null)
    try { const { lienKet } = await capLaiMatKhauThanhVien(token, tv.id!); setTin(`Link đặt lại mật khẩu cho ${tv.hoTen}: ${lienKet}`) } catch (e) { setLoi(loiTu(e, 'Không thể cấp link.')) }
  }

  const cotTV: DataTableColumn<DongThanhVien>[] = [
    { key: 'hoTen', label: 'Họ tên', sortable: true, sortValue: (d) => d.hoTen, render: (d) => d.trangThai === 'CHO_NHAN' ? <span style={{ color: 'var(--ma-text-secondary)' }}>—</span> : <b>{d.hoTen}{d.laChinhMinh ? ' · bạn' : ''}</b> },
    { key: 'email', label: 'Email', render: (d) => d.trangThai === 'CHO_NHAN' ? `Đã mời ${d.emailChe} · chờ nhận` : d.emailChe || '—' },
    { key: 'vai', label: 'Vai', sortable: true, sortValue: (d) => d.vaiTro, render: (d) => NHAN_VAI[d.vaiTro] ?? d.vaiTro },
    { key: 'toa', label: 'Toà', render: (d) => d.vaiTro === 'QUAN_LY' ? tenToa(d.toaNhaIds) : '—' },
    { key: 'tt', label: 'Trạng thái', sortable: true, sortValue: (d) => d.trangThai, render: (d) => { const [n, tone] = TT_THANH_VIEN[d.trangThai] ?? [d.trangThai, 'neutral' as const]; return <StatusTag tone={tone}>{n}</StatusTag> } },
    {
      key: 'thaoTac', label: 'Thao tác', the: 'hanh-dong', render: (d) => {
        if (d.id === null || d.laChinhMinh) return null
        const id = d.id
        return <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
          {d.trangThai === 'CHO_DUYET' ? <>
            <Button size="sm" onClick={() => void chay(() => hanhDongThanhVien(token, id, 'duyet'), `Đã duyệt ${d.hoTen}.`)}>Duyệt<span className="sr-only"> {d.hoTen}</span></Button>
            <Button size="sm" variant="secondary" onClick={() => void chay(() => hanhDongThanhVien(token, id, 'tu-choi'), `Đã từ chối ${d.hoTen}.`)}>Từ chối<span className="sr-only"> {d.hoTen}</span></Button>
          </> : null}
          {d.vaiTro === 'QUAN_LY' && d.trangThai !== 'CHO_DUYET' ? <Button size="sm" variant="secondary" onClick={() => setDialog({ loai: 'doi-toa', tv: d })}>Đổi toà<span className="sr-only"> {d.hoTen}</span></Button> : null}
          {d.trangThai === 'HOAT_DONG' ? <Button size="sm" variant="secondary" onClick={() => setDialog({ loai: 'khoa', tv: d })}>Khoá<span className="sr-only"> {d.hoTen}</span></Button> : null}
          {d.trangThai === 'BI_KHOA' ? <Button size="sm" variant="secondary" onClick={() => void chay(() => hanhDongThanhVien(token, id, 'mo-khoa'), `Đã mở khoá ${d.hoTen}.`)}>Mở khoá<span className="sr-only"> {d.hoTen}</span></Button> : null}
          {d.trangThai === 'HOAT_DONG' ? <Button size="sm" variant="text" onClick={() => void capLink(d)}>Cấp link đặt lại mật khẩu<span className="sr-only"> {d.hoTen}</span></Button> : null}
        </div>
      },
    },
  ]
  const cotMa: DataTableColumn<DongMaThamGia>[] = [
    { key: 'ma', label: 'Mã', render: (m) => <code>…{m.maCuoi}</code> },
    { key: 'vai', label: 'Vai', render: (m) => NHAN_VAI[m.vaiTro] ?? m.vaiTro },
    { key: 'doiTuong', label: 'Toà / hồ sơ', render: (m) => m.tenToa ?? m.tenNguoiThue ?? '—' },
    { key: 'dung', label: 'Đã dùng', align: 'num', render: (m) => `${m.soLanDaDung}/${m.soLanToiDa}` },
    { key: 'han', label: 'Hạn', render: (m) => ngayVN(m.hetHan) },
    { key: 'tt', label: 'Trạng thái', render: (m) => { const [n, tone] = TT_MA[m.trangThai] ?? [m.trangThai, 'neutral' as const]; return <StatusTag tone={tone}>{n}</StatusTag> } },
    { key: 'tao', label: 'Người tạo', render: (m) => m.nguoiTao },
    { key: 'thaoTac', label: 'Thao tác', the: 'hanh-dong', render: (m) => m.trangThai === 'CON_DUNG' ? <Button size="sm" variant="secondary" onClick={() => setDialog({ loai: 'thu-hoi', ma: m })}>Thu hồi<span className="sr-only"> mã …{m.maCuoi}</span></Button> : null },
  ]

  const nhom = {
    QUAN_LY: thanhVien.filter((t) => t.vaiTro === 'QUAN_LY' || t.vaiTro === 'CHU'),
    THO: thanhVien.filter((t) => t.vaiTro === 'THO'),
    NGUOI_THUE: thanhVien.filter((t) => t.vaiTro === 'NGUOI_THUE'),
  }
  const choDuyet = thanhVien.filter((t) => t.trangThai === 'CHO_DUYET').length
  return (
    <section style={{ display: 'grid', gap: 16, minWidth: 0 }} aria-labelledby="thanh-vien-tieu-de" data-testid="thanh-vien">
      <DauTrang
        tieuDe={<span id="thanh-vien-tieu-de">Thành viên</span>}
        phu={`${thanhVien.length} thành viên${choDuyet ? ` · ${choDuyet} chờ duyệt` : ''}`}
        hanhDong={<div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}><Button onClick={() => setDialog({ loai: 'moi' })}>Thêm thành viên</Button></div>}
      />
      <div className="report-tools">
        <nav className="tabs report-nav" aria-label="Thành viên">
          {(['QUAN_LY', 'THO', 'NGUOI_THUE'] as const).map((vai) => (
            <button key={vai} type="button" className="tab" aria-current={tab === vai ? 'page' : undefined} onClick={() => setTab(vai)}>
              {vai === 'QUAN_LY' ? 'Quản lý' : NHAN_VAI[vai]}<span className="n">{nhom[vai].length}</span>
            </button>
          ))}
          <button type="button" className="tab" aria-current={tab === 'ma' ? 'page' : undefined} onClick={() => setTab('ma')}>Mã tham gia</button>
        </nav>
        <Button variant="secondary" onClick={() => setDialog({ loai: 'tao-ma' })}>Tạo mã tham gia</Button>
      </div>
      {loi ? <div role="alert"><ScreenNotice tone="urgent">{loi}</ScreenNotice></div> : null}
      {tin ? <Toast>{tin}</Toast> : null}
      {dangTai ? <div role="status" aria-label="Đang tải" className="skel skel-line" /> : tab !== 'ma' ? (
        nhom[tab].length === 0 ? <EmptyState title="Nhóm này chưa có thành viên." /> : (
          <Card><DataTable key={tab} rows={nhom[tab]} columns={cotTV} getRowId={(d) => d.id ?? `moi-${d.emailChe}-${d.vaiTro}-${d.toaNhaIds.join()}`}
            timTheo={(d) => `${d.hoTen ?? ''} ${d.emailChe}`} giuDauKhiCoDau searchLabel="Tìm tên hoặc email" noun="thành viên" pageSize={10} rowLabel={(d) => d.hoTen ?? d.emailChe} /></Card>)
      ) : (
        ma.length === 0 ? <EmptyState title="Chưa có mã tham gia." actionLabel="Tạo mã tham gia" onAction={() => setDialog({ loai: 'tao-ma' })} /> : (
          <Card><DataTable rows={ma} columns={cotMa} getRowId={(m) => m.id} noun="mã" pageSize={10} rowLabel={(m) => `mã …${m.maCuoi}`} /></Card>)
      )}

      {dialog?.loai === 'moi' ? <FormMoi toa={toa} onDong={() => setDialog(null)} onGui={async (y) => {
        setDialog(null)
        await chay(() => moiThanhVien(token, y), `Đã gửi lời mời tới ${y.email}.`)
      }} /> : null}
      {dialog?.loai === 'tao-ma' ? <FormTaoMa toa={toa} onDong={() => setDialog(null)} onTao={async (y) => {
        setLoi(null)
        try { const m = await taoMaThamGia(token, y); setDialog(null); setMaMoi({ ma: m, soLan: y.soLanToiDa ?? 1 }); await tai() } catch (e) { setLoi(loiTu(e, 'Không thể tạo mã tham gia.')); setDialog(null) }
      }} /> : null}
      {dialog?.loai === 'doi-toa' ? <FormDoiToa tv={dialog.tv} toa={toa} onDong={() => setDialog(null)} onLuu={(ids) => { const d = dialog.tv; setDialog(null); void chay(() => doiToaThanhVien(token, d.id!, ids), `Đã đổi toà cho ${d.hoTen}.`) }} /> : null}
      {dialog?.loai === 'khoa' ? <ConfirmDialog title={`Khoá ${dialog.tv.hoTen}?`} consequence={<>{dialog.tv.hoTen} sẽ <strong>không vào được tổ chức này</strong> cho tới khi bạn mở khoá. Dữ liệu cũ vẫn giữ.</>} confirmLabel="Khoá thành viên" variant="danger"
        onCancel={() => setDialog(null)} onConfirm={() => { const d = dialog.tv; setDialog(null); void chay(() => hanhDongThanhVien(token, d.id!, 'khoa'), `Đã khoá ${d.hoTen}.`) }} /> : null}
      {dialog?.loai === 'thu-hoi' ? <ConfirmDialog title={`Thu hồi mã …${dialog.ma.maCuoi}?`} consequence={<>Mã đã dùng {dialog.ma.soLanDaDung}/{dialog.ma.soLanToiDa} lần sẽ <strong>không dùng được nữa</strong>. Người đã tham gia không bị ảnh hưởng.</>} confirmLabel="Thu hồi mã" variant="danger"
        onCancel={() => setDialog(null)} onConfirm={() => { const m = dialog.ma; setDialog(null); void chay(() => thuHoiMaThamGia(token, m.id), `Đã thu hồi mã …${m.maCuoi}.`) }} /> : null}
      {maMoi ? <HopMa ma={maMoi.ma} soLan={maMoi.soLan} onDong={() => setMaMoi(null)} /> : null}
    </section>
  )
}

function Khung({ tieuDe, onDong, onSubmit, children, nhanGui }: { tieuDe: string; onDong: () => void; onSubmit: (e: FormEvent<HTMLFormElement>) => void; children: React.ReactNode; nhanGui: string }) {
  return (
    <div className="scrim" onKeyDown={(e) => { if (e.key === 'Escape') onDong() }}>
      <form className="modal" role="dialog" aria-modal="true" aria-label={tieuDe} onSubmit={onSubmit} style={{ display: 'grid', gap: 14 }}>
        <h2 className="h2">{tieuDe}</h2>
        {children}
        <div className="modal-acts"><Button type="button" variant="secondary" onClick={onDong}>Để sau</Button><Button type="submit">{nhanGui}</Button></div>
      </form>
    </div>
  )
}

function ChonToa({ toa, value, onChange }: { toa: ThongTinToaNha[]; value: number | null; onChange: (id: number | null) => void }) {
  return <FormField label="Toà phụ trách"><select className="select" required value={value ?? ''} onChange={(e) => onChange(e.target.value ? Number(e.target.value) : null)}>
    <option value="">Chọn toà…</option>{toa.map((t) => <option key={t.id} value={t.id}>{t.maToa} · {t.ten}</option>)}</select></FormField>
}

function FormMoi({ toa, onDong, onGui }: { toa: ThongTinToaNha[]; onDong: () => void; onGui: (y: { email: string; vaiTro: string; toaNhaId: number | null }) => void }) {
  const [email, setEmail] = useState(''), [vai, setVai] = useState('QUAN_LY'), [toaId, setToaId] = useState<number | null>(null)
  return <Khung tieuDe="Thêm thành viên" nhanGui="Gửi lời mời" onDong={onDong} onSubmit={(e) => { e.preventDefault(); onGui({ email: email.trim(), vaiTro: vai, toaNhaId: vai === 'QUAN_LY' ? toaId : null }) }}>
    <FormField label="Email"><input className="input" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></FormField>
    <FormField label="Vai"><select className="select" value={vai} onChange={(e) => setVai(e.target.value)}><option value="QUAN_LY">Quản lý toà</option><option value="THO">Thợ</option></select></FormField>
    {vai === 'QUAN_LY' ? <ChonToa toa={toa} value={toaId} onChange={setToaId} /> : null}
  </Khung>
}

function FormTaoMa({ toa, onDong, onTao }: { toa: ThongTinToaNha[]; onDong: () => void; onTao: (y: { vaiTro: string; toaNhaId: number | null; soLanToiDa: number; hanNgay: number; canDuyet: boolean }) => void }) {
  const [vai, setVai] = useState('QUAN_LY'), [toaId, setToaId] = useState<number | null>(null), [soLan, setSoLan] = useState(1), [han, setHan] = useState(7), [duyet, setDuyet] = useState(true)
  const ql = vai === 'QUAN_LY'
  return <Khung tieuDe="Tạo mã tham gia" nhanGui="Tạo mã" onDong={onDong} onSubmit={(e) => { e.preventDefault(); onTao({ vaiTro: vai, toaNhaId: ql ? toaId : null, soLanToiDa: soLan, hanNgay: han, canDuyet: ql || duyet }) }}>
    <FormField label="Vai"><select className="select" value={vai} onChange={(e) => setVai(e.target.value)}><option value="QUAN_LY">Quản lý toà</option><option value="THO">Thợ</option></select></FormField>
    {ql ? <ChonToa toa={toa} value={toaId} onChange={setToaId} /> : null}
    <FormField label="Số lần dùng"><input className="input" type="number" min={1} max={50} required value={soLan} onChange={(e) => setSoLan(Number(e.target.value))} /></FormField>
    <FormField label="Hạn (ngày)"><input className="input" type="number" min={1} max={30} required value={han} onChange={(e) => setHan(Number(e.target.value))} /></FormField>
    <CheckboxField><input type="checkbox" checked={ql || duyet} disabled={ql} onChange={(e) => setDuyet(e.target.checked)} /><span>Cần chủ duyệt{ql ? ' (quản lý luôn cần duyệt)' : ''}</span></CheckboxField>
  </Khung>
}

function FormDoiToa({ tv, toa, onDong, onLuu }: { tv: DongThanhVien; toa: ThongTinToaNha[]; onDong: () => void; onLuu: (ids: number[]) => void }) {
  const [ids, setIds] = useState<number[]>(tv.toaNhaIds)
  return <Khung tieuDe={`Đổi toà cho ${tv.hoTen}`} nhanGui="Lưu toà" onDong={onDong} onSubmit={(e) => { e.preventDefault(); onLuu(ids) }}>
    <CheckboxGroup legend="Toà được giao">{toa.map((t) => <CheckboxField key={t.id}><input type="checkbox" checked={ids.includes(t.id)} onChange={(e) => setIds((c) => e.target.checked ? [...c, t.id] : c.filter((x) => x !== t.id))} /><span>{t.maToa} · {t.ten}</span></CheckboxField>)}</CheckboxGroup>
  </Khung>
}
