// Local-only: replay signed synthetic payments after rebuilding lumor-local backend.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createCipheriv, createHash, createHmac, randomBytes } from 'node:crypto'
import { writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'

const overlay = resolve(process.argv[2] ?? '')
assert.match(overlay.replaceAll('\\', '/'), /\/cache\/scratch\/qr-only-payos-smoke\.yml$/)
const docker = (args, input) => execFileSync('docker', args, { input, encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'] }).trim()
const format = '{{index .Config.Labels "com.docker.compose.project"}}'
assert.equal(docker(['context', 'show']), 'desktop-linux')
for (const component of ['postgres', 'backend', 'frontend']) {
  assert.equal(docker(['inspect', '-f', format, `lumor-local-${component}-1`]), 'lumor-local')
}
assert.equal(docker(['port', 'lumor-local-frontend-1', '80/tcp']), '127.0.0.1:5173')
const psql = (sql) => docker(['exec', '-i', 'lumor-local-postgres-1', 'psql', '-XqAt', '-v', 'ON_ERROR_STOP=1', '-U', 'miniapart', '-d', 'miniapart'], sql + '\n')
const compose = ['compose', '-p', 'lumor-local', '-f', 'docker-compose.yml', '-f', 'docker-compose.tu-test.yml']
const waitReady = async () => {
  for (let i = 0; i < 90; i++) {
    try {
      const health = docker(['inspect', '-f', '{{.State.Health.Status}}', 'lumor-local-backend-1'])
      if (health === 'healthy' && (await fetch('http://127.0.0.1:5173/api/health', { signal: AbortSignal.timeout(2000) })).ok) return
    } catch { /* wait for the new container */ }
    await sleep(2000)
  }
  throw new Error('Backend local không lên healthy')
}

const [org, building, period, tenant, staff] = psql(`
SELECT t.id,a.id,k.id,n.id,q.id FROM to_chuc t
JOIN toa_nha a ON a.to_chuc_id=t.id
JOIN ky_thanh_toan k ON k.toa_nha_id=a.id
JOIN nguoi_thue n ON n.to_chuc_id=t.id
JOIN phan_quyen_toa p ON p.toa_nha_id=a.id
JOIN nguoi_dung q ON q.id=p.nguoi_dung_id AND q.to_chuc_id=t.id AND q.vai_tro='QUAN_LY'
WHERE t.ma='hop-cat-1' ORDER BY a.id,k.id DESC,n.id,q.id LIMIT 1`).split('|')
for (const id of [org, building, period, tenant, staff]) assert.match(id ?? '', /^\d+$/)
assert.equal(psql(`SELECT count(*) FROM cau_hinh_payos WHERE to_chuc_id=${org}`), '0', 'Không ghi đè cấu hình payOS có sẵn')
const master = randomBytes(32)
const checksum = randomBytes(24).toString('hex')
const hook = randomBytes(24).toString('hex').slice(0, 40)
const tag = `QR74-${randomBytes(5).toString('hex')}`
const encrypt = (text) => {
  const iv = randomBytes(12)
  const cipher = createCipheriv('aes-256-gcm', master, iv).setAAD(Buffer.from(org))
  return `decode('${Buffer.concat([iv, cipher.update(text, 'utf8'), cipher.final(), cipher.getAuthTag()]).toString('hex')}','hex')`
}
const rows = [
  { key: 'thang', invoice: 'thang', amount: 41000 },
  { key: 'quyet_toan', invoice: 'quyet_toan', amount: 52000 },
  { key: 'coc', contract: 'coc', amount: 3000000 },
  { key: 'gia_han', contract: 'gia_han', amount: 500000 },
]
const cfgSql = `INSERT INTO cau_hinh_payos(to_chuc_id,client_id_mh,api_key_mh,checksum_key_mh,client_id_bam,cuoi4_client,cuoi4_api,cuoi4_checksum,ma_webhook,cap_nhat_boi)
VALUES (${org},${encrypt(tag)},${encrypt('local-only')},${encrypt(checksum)},'${createHash('sha256').update(tag).digest('hex')}','0000','0000','0000','${hook}',${staff});`
const roomSql = (r) => `INSERT INTO phong (toa_nha_id,so_phong,tang,dien_tich,suc_chua,gia_thue_mac_dinh,loai_phong,trang_thai)
SELECT ${building},'${tag}-${r}',tang,dien_tich,suc_chua,3000000,loai_phong,'TRONG' FROM phong WHERE toa_nha_id=${building} ORDER BY id LIMIT 1 RETURNING id AS p_${r}`
const contractSql = (r, room, from, to, deposit, state, prior = 'NULL', carried = 0) => `INSERT INTO hop_dong(phong_id,nguoi_thue_id,ngay_bat_dau,ngay_ket_thuc,gia_thue,tien_coc,so_ngay_bao_truoc,trang_thai,hop_dong_nguon_id,tien_coc_chuyen_sang)
VALUES (:p_${room},${tenant},'${from}','${to}',${deposit},${deposit},30,'${state}',${prior},${carried}) RETURNING id AS h_${r}`
const invoiceSql = (r, p, amount) => `INSERT INTO hoa_don(ma_hoa_don,ky_id,hop_dong_id,ngay_phat_hanh,han_thanh_toan,tong_tien,trang_thai,to_chuc_id)
VALUES ('${tag}-${r}',${p},:h_coc,CURRENT_DATE,CURRENT_DATE+7,${amount},'DA_PHAT_HANH',${org}) RETURNING id AS i_${r}`
const requestSql = (r) => `INSERT INTO yeu_cau_thanh_toan_payos(order_code,to_chuc_id,hoa_don_id,hop_dong_id,so_tien,payment_link_id,chuoi_emv,checkout_url,het_han_luc,nguoi_tao_id,trang_thai)
VALUES (nextval('seq_payos_order_code'),${org},${r.invoice ? ':i_' + r.invoice : 'NULL'},${r.contract ? ':h_' + r.contract : 'NULL'},${r.amount},'${tag}-${r.key}','fixture-no-qr','http://127.0.0.1:1',now()+interval '30 minutes',${staff},'CHO') RETURNING id AS y_${r.key}, order_code AS o_${r.key}\n\\gset\n${r.invoice ? `INSERT INTO yeu_cau_payos_hoa_don(yeu_cau_id,to_chuc_id,hoa_don_id,so_tien_phan_bo) VALUES (:y_${r.key},${org},:i_${r.invoice},${r.amount});` : ''}`

writeFileSync(overlay, `services:\n  backend:\n    environment:\n      ARDO_PAYOS_MASTER_KEY: "${master.toString('base64')}"\n      ARDO_PAYOS_BASE_URL: "http://127.0.0.1:1"\n`, { flag: 'wx' })
let configured = false
try {
  docker([...compose, '-f', overlay, 'up', '-d', '--no-deps', '--force-recreate', 'backend'])
  await waitReady()
  const [monthly, settlement, deposit, prior, renewal, ...orders] = psql(`BEGIN;
${cfgSql}
${roomSql('coc')}
\\gset
${roomSql('gia_han')}
\\gset
${contractSql('coc', 'coc', '2040-01-01', '2040-12-31', 3000000, 'CHO_KY')}
\\gset
${contractSql('truoc', 'gia_han', '2040-01-01', '2040-12-31', 3000000, 'HIEU_LUC')}
\\gset
${contractSql('gia_han', 'gia_han', '2041-01-01', '2041-12-31', 3500000, 'CHO_KY', ':h_truoc', 3000000)}
\\gset
INSERT INTO giao_dich_coc(hop_dong_id,loai,so_tien,ngay,nguoi_thu_id) VALUES (:h_truoc,'THU_COC',3000000,'2040-01-01',${staff});
${invoiceSql('thang', period, 41000)}
\\gset
${invoiceSql('quyet_toan', 'NULL', 52000)}
\\gset
${rows.map(requestSql).join('\n')}
COMMIT;
SELECT :i_thang,:i_quyet_toan,:h_coc,:h_truoc,:h_gia_han,${rows.map(r => ':o_' + r.key).join(',')};`).split('|')
  configured = true
  for (const id of [monthly, settlement, deposit, prior, renewal, ...orders]) assert.match(id ?? '', /^\d+$/)
  console.log(`Fixture ${tag}: hoá đơn ${monthly}/${settlement}, hợp đồng ${deposit}/${prior}→${renewal}`)
  for (const [i, r] of rows.entries()) {
    const data = { amount: r.amount, code: '00', orderCode: Number(orders[i]), paymentLinkId: `${tag}-${r.key}`, reference: `${tag}-${r.key}`, transactionDateTime: '2040-01-02 12:00:00' }
    const signature = createHmac('sha256', checksum).update(Object.keys(data).sort().map(k => `${k}=${data[k]}`).join('&')).digest('hex')
    const statuses = []
    for (let twice = 0; twice < 2; twice++) {
      const res = await fetch(`http://127.0.0.1:5173/api/payos/webhook/${hook}`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ data, signature }), signal: AbortSignal.timeout(10000),
      })
      statuses.push(res.status)
      assert.equal(res.status, 200, `${r.key}: ${await res.text()}`)
    }
    const txn = psql(`SELECT y.trang_thai,p.ket_qua,p.nguon,p.so_tien FROM yeu_cau_thanh_toan_payos y JOIN payos_giao_dich p ON p.yeu_cau_id=y.id WHERE y.order_code=${orders[i]}`)
    assert.equal(txn, `DA_NHAN|DA_GHI|WEBHOOK|${r.amount}.00`)
    const ledger = r.invoice ? psql(`SELECT h.trang_thai,h.da_thu,count(t.id),COALESCE(sum(t.so_tien),0) FROM hoa_don h LEFT JOIN thanh_toan t ON t.hoa_don_id=h.id AND t.nguoi_thu_id IS NULL WHERE h.id=${i === 0 ? monthly : settlement} GROUP BY h.id`)
      : psql(`SELECT h.trang_thai,count(g.id),COALESCE(sum(g.so_tien),0) FROM hop_dong h LEFT JOIN giao_dich_coc g ON g.hop_dong_id=h.id AND g.nguoi_thu_id IS NULL AND g.loai='THU_COC' WHERE h.id=${i === 2 ? deposit : renewal} GROUP BY h.id`)
    assert.equal(ledger, r.invoice ? `DA_THANH_TOAN|${r.amount}.00|1|${r.amount}.00` : `DA_COC|1|${r.amount}.00`)
    console.log(`${r.key} order=${orders[i]} HTTP=${statuses.join('/')} payos=${txn} ledger=${ledger}`)
  }
  const old = psql(`SELECT COALESCE(sum(so_tien),0) FROM giao_dich_coc WHERE hop_dong_id=${prior} AND loai='THU_COC'`)
  assert.equal(old, '3000000.00')
  console.log(`Cọc hợp đồng trước giữ nguyên: ${old}; hợp đồng gia hạn ghi thêm 500000.00`)
} finally {
  try {
    if (configured) assert.equal(psql(`DELETE FROM cau_hinh_payos WHERE to_chuc_id=${org} AND ma_webhook='${hook}' RETURNING to_chuc_id`), org)
  } finally {
    docker([...compose, 'up', '-d', '--no-deps', '--force-recreate', 'backend'])
    await waitReady()
    console.log('Đã phục hồi cấu hình backend local; giữ nguyên các giao dịch fixture làm bằng chứng.')
  }
}
