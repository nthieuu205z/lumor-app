const P = {
  home: 'M4 11l8-7 8 7v8a1 1 0 01-1 1h-4v-6h-6v6H5a1 1 0 01-1-1z',
  receipt: 'M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6',
  lock: 'M7 11V8a5 5 0 0110 0v3M6 11h12v9H6z',
  users: 'M9 11a3.5 3.5 0 100-7 3.5 3.5 0 000 7zM2.5 20a6.5 6.5 0 0113 0M16 4.5a3.5 3.5 0 010 6.5M18 14.5a6.5 6.5 0 013.5 5.5',
  undo: 'M4 9h10a5 5 0 010 10H8M4 9l4-4M4 9l4 4',
  card: 'M3 6h18v12H3zM3 10h18M7 15h3',
  scan: 'M14 3H6v18h12V7zM14 3v4h4M11 16.5a2.5 2.5 0 100-5 2.5 2.5 0 000 5zM13 16l2 2',
  layout: 'M4 4h16v16H4zM4 9h16M9 9v11',
  film: 'M4 5h16v14H4zM8 5v14M16 5v14M4 9.5h4M4 14.5h4M16 9.5h4M16 14.5h4',
  tag: 'M3 12V4h8l10 10-8 8zM7.5 8.5h.01',
  cap: 'M2 9l10-5 10 5-10 5zM6 11.5V16c2 2 10 2 12 0v-4.5',
  gift: 'M4 11h16v9H4zM3 7h18v4H3zM12 7v13M12 7c-1-3.5-6-3-5 0M12 7c1-3.5 6-3 5 0',
  page: 'M6 3h9l4 4v14H6zM14 3v5h5M9 13h7M9 17h5',
  link: 'M10 14a4 4 0 005.7 0l3-3a4 4 0 00-5.7-5.7l-1 1M14 10a4 4 0 00-5.7 0l-3 3a4 4 0 005.7 5.7l1-1',
  scroll: 'M8 4h10v13a3 3 0 01-3 3H7a2 2 0 01-2-2v-1h9v1M8 4a2 2 0 00-2 2v10M10.5 9h4.5M10.5 12.5h4.5',
  shield: 'M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6zM9 12l2 2 4-4',
  usercog: 'M10 11a3.5 3.5 0 100-7 3.5 3.5 0 000 7zM3 20a7 7 0 0110-6.3M17.5 19a2 2 0 100-4 2 2 0 000 4zM17.5 13v1.5M17.5 19.5V21M21 17h-1.5M15.5 17H14',
  list: 'M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01',
  plus: 'M12 5v14M5 12h14',
  down: 'M12 4v11M7.5 10.5L12 15l4.5-4.5M5 19h14',
  search: 'M11 18a7 7 0 100-14 7 7 0 000 14zM20 20l-4-4',
  left: 'M15 6l-6 6 6 6', right: 'M9 6l6 6-6 6', chev: 'M6 9l6 6 6-6',
  more: 'M5 12h.01M12 12h.01M19 12h.01',
  copy: 'M9 9h11v11H9zM5 15V5h10',
  ext: 'M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 01-1 1H5a1 1 0 01-1-1V7a1 1 0 011-1h5',
  moon: 'M20 14.5A8 8 0 019.5 4 8 8 0 1020 14.5z',
  out: 'M15 4h3a1 1 0 011 1v14a1 1 0 01-1 1h-3M10 8l-4 4 4 4M6 12h10',
  menu: 'M5 8h14M5 12h14M5 16h14', x: 'M6 6l12 12M18 6L6 18', check: 'M5 12.5l4.5 4.5L19 7.5',
  alert: 'M12 4l9 16H3zM12 10v4M12 17h.01', info: 'M12 21a9 9 0 100-18 9 9 0 000 18zM12 8h.01M11 12h1v5h1',
  upload: 'M12 16V5M7.5 9.5L12 5l4.5 4.5M5 19h14',
  zip: 'M6 3h9l4 4v14H6zM14 3v5h5M11 5v2M11 9v2M11 13v4',
  image: 'M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4M15.5 9.5h.01',
  play: 'M8 5v14l11-7z', up: 'M12 19V5M6 11l6-6 6 6', dn: 'M12 5v14M6 13l6 6 6-6',
  phone: 'M5 4h4l2 5-2.5 1.5a11 11 0 005 5L15 13l5 2v4a1 1 0 01-1 1A16 16 0 014 5a1 1 0 011-1z',
  mail: 'M3 6h18v12H3zM3 7l9 6 9-6', trash: 'M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13',
  clock: 'M12 21a9 9 0 100-18 9 9 0 000 18zM12 7v5l3 2', send: 'M4 12l16-8-6 16-3-7z', box: 'M4 8l8-4 8 4v8l-8 4-8-4zM4 8l8 4 8-4M12 12v8',
  coin: 'M12 21a9 9 0 100-18 9 9 0 000 18zM9.5 14.5c.5 1 4.5 1.3 4.5-.8 0-2.4-4.4-1.2-4.4-3.4 0-1.9 3.6-1.9 4.3-.6M12 7v1.5M12 15.5V17',
  eye: 'M2.5 12s3.5-6.5 9.5-6.5 9.5 6.5 9.5 6.5-3.5 6.5-9.5 6.5S2.5 12 2.5 12zM12 14.5a2.5 2.5 0 100-5 2.5 2.5 0 000 5z',
}
const ic = (n, s = 16) => `<svg class="i" viewBox="0 0 24 24" width="${s}" height="${s}" fill="none" stroke="currentColor" stroke-width="${n === 'more' ? 2.8 : 1.7}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${P[n]}"/></svg>`
const $=s=>document.querySelector(s), all=s=>[...document.querySelectorAll(s)], dlg=$('dialog');
const money=n=>n.toLocaleString('vi-VN')+' ₫', sum=(a,k)=>a.reduce((v,x)=>v+x[k],0),date=s=>s.slice(0,10).split('-').reverse().join('/');
const roles={chu:'Chủ nhà',ql:'Quản lý',tho:'Thợ',khach:'Người thuê',qtht:'QTHT'};
const daily=['hom-nay Hôm nay','lich-hen Lịch hẹn','su-co Sự cố','thong-bao Thông báo'];
const finance=['thu-tien Thu tiền','chu-ky Chu kỳ tháng','hoa-don Hoá đơn'];
const house=['toa-nha Toà nhà','nguoi-thue Người thuê','hop-dong Hợp đồng','hop-dong/moi Tạo hợp đồng','cu-tru Cư trú','dich-vu Dịch vụ','an-toan An toàn'];
const logs='nhat-ky-thao-tac Nhật ký thao tác';
const menus={chu:{'Hằng ngày':daily,'Tiền':finance,'Nhà & người':house,'Báo cáo':['bao-cao Báo cáo','tong-quan Tổng quan','bao-cao/tieu-thu Điện và nước','bao-cao/chi-phi-bao-tri Chi phí bảo trì'],'Cài đặt':['thanh-vien Thành viên','thanh-toan-tu-dong Thanh toán tự động',logs]},
ql:{'Hằng ngày':daily,'Tiền':finance,'Nhà & người':[house[0],'phong Phòng',...house.slice(1)]},
tho:{'Công việc':['viec-tho Việc của tôi','tho/chi-phi Tiền công',daily[3]]},
khach:{'Tiền nhà':['can-tra Cần trả','lich-su Lịch sử hoá đơn','tieu-thu Điện và nước'],'Phòng của tôi':['bao-hong Báo hỏng','hop-dong Hợp đồng',daily[3]]},
qtht:{'Hệ thống':['nen-tang Nền tảng',logs],'Danh mục':[house[0],finance[2]]}};
Object.assign(P,{chart:'M4 20V10m6 10V4m6 16v-7m5 7H2',wrench:'M14 5a5 5 0 0 0-4 7l-7 7 2 2 7-7a5 5 0 0 0 7-6l-3 3-3-3 3-3Z',bell:'M5 16v-6a7 7 0 0 1 14 0v6l2 2H3zM10 21h4',building:'M5 21V3h14v18ZM9 7h1m4 0h1M9 11h1m4 0h1M10 21v-5h4v5',cal:'M4 6h16v15H4zM8 3v5m8-5v5M4 11h16',water:'M12 3Q5 11 5 14a7 7 0 0 0 14 0q0-3-7-11Z'});
const glyph={'hom-nay':'home','lich-hen':'cal','su-co':'wrench','thong-bao':'bell','thu-tien':'coin','chu-ky':'clock','hoa-don':'receipt','toa-nha':'building','nguoi-thue':'users','hop-dong':'page','hop-dong/moi':'plus','cu-tru':'scan','dich-vu':'list','an-toan':'shield','bao-cao':'chart','tong-quan':'layout','bao-cao/tieu-thu':'water','bao-cao/chi-phi-bao-tri':'wrench','thanh-vien':'usercog','thanh-toan-tu-dong':'card','nhat-ky-thao-tac':'scroll',phong:'box','viec-tho':'wrench','tho/chi-phi':'coin','can-tra':'receipt','lich-su':'clock','bao-hong':'wrench','tieu-thu':'water','nen-tang':'layout'};
let role,page,building=0,tab=0,state=params.get('state'),paid=false;
const link=(p,text,c='lnk')=>`<a class="${c}" href="#/${role}/${p}">${text}</a>`,btn=(t,act,c='')=>`<button type="button" class="btn ${c}" onclick="${act}">${t}</button>`,badge=(t,c='')=>`<span class="bdg t-${c}">${t}</span>`;
const select=(label,options,act,val)=>`<select class="sel" aria-label="${label}" onchange="${act}">${options.map(([v,t])=>`<option value="${v}" ${v==val?'selected':''}>${t}</option>`).join('')}</select>`;
const scope=()=>role==='ql'?D.toa.slice(0,1):D.toa.filter(t=>!building||t.id===building),within=x=>scope().some(t=>t.id===x.toaId),tower=id=>D.toa.find(t=>t.id===id).ten;
const towers=()=>role==='ql'?'':select('Toà nhà',[[0,'Tất cả toà'],...D.toa.map(t=>[t.id,t.ten])],'building=+this.value;render()',building);
const head=(t,s='',a='')=>`<header class="ph"><div><h1>${t}</h1><p class="sub">${s}</p></div>${a?`<div class="acts">${a}</div>`:''}</header>`,title=(t,a='')=>`<div class="sectionHead"><h2>${t}</h2>${a}</div>`;
const entry=(t,s,a)=>`<div class="entry"><div><b>${t}</b><small>${s}</small></div>${a}</div>`,stats=rows=>`<div class="stats big">${rows.map(([t,v,s='',p])=>{const text=`<span>${t}</span><b>${v}</b><small>${s}</small>`;return p?link(p,text,'stat'):`<div class="stat">${text}</div>`}).join('')}</div>`;
const tabs=labels=>`<div class="tabs">${labels.map((x,i)=>`<button class="tab" ${i===tab?'aria-current="true"':''} onclick="tab=${i};render()">${x}</button>`).join('')}</div>`;
function table(labels,rows){return `<table class="tbl st"><thead><tr>${labels.map((l,i)=>`<th class="${l.startsWith('$')?'r':''}">${l?`<button onclick="sortRows(this,${i})" title="Sắp xếp">${l.replace('$','')}</button>`:''}</th>`).join('')}</tr></thead><tbody>${rows.map(row=>`<tr>${row.map((cell,i)=>`<td class="${labels[i].startsWith('$')?'r':''}" data-l="${labels[i].replace('$','')}"><div>${cell}</div></td>`).join('')}</tr>`).join('')}</tbody></table>`}
function sortRows(b,i){const body=b.closest('table').tBodies[0],val=r=>r.cells[i].innerText.split('\n')[0].replaceAll('.','').replace(/(\d+)\/(\d+)\/(\d{4})/,'$3$2$1');b.dataset.dir=-(+b.dataset.dir||-1);body.append(...[...body.rows].sort((a,c)=>b.dataset.dir*val(a).localeCompare(val(c),'vi',{numeric:true})));if($('#results'))filterRows()}
const filters=content=>`<div class="tools"><input class="inp" type="search" aria-label="Tìm trong danh sách" placeholder="Tìm trong danh sách" oninput="filterRows()">${content?btn('Bộ lọc',"this.parentNode.classList.toggle('expanded')",'toggle')+`<div class="filters">${content}</div>`:''}</div>`;
let which=0;function filterRows(start=0){which=start;const text=$('.tools input[type=search]').value.toLowerCase();let n=0;all('#results tbody tr').forEach(r=>{r.hidden=!((r.textContent+' '+(r.dataset.extra||'')).toLowerCase().includes(text));if(!r.hidden){r.hidden=Math.floor(n/10)!==which;n++}});$('#none').hidden=n>0;$('#paging').innerHTML=n>10?`<div class="spread block">${which?btn('Trang trước','filterRows(which-1)'):''} Trang ${which+1} / ${Math.ceil(n/10)} ${n>(which+1)*10?btn('Trang sau','filterRows(which+1)'):''}</div>`:''}
const results=t=>`<div id="results">${t}<div id="paging"></div><p class="notice" id="none" hidden>Không có kết quả. ${btn('Bỏ lọc','render()')}</p></div>`;
function modal(t,html){dlg.innerHTML=`<div class="spread"><h2 id="dialogTitle">${t}</h2>${btn('Đóng','dlg.close()','gh')}</div>${html}`;dlg.showModal();dlg.scrollTop=0}
function switchTheme(){root.dataset.theme=root.dataset.theme==='dark'?'light':'dark';localStorage.setItem('lumor-v4',root.dataset.theme);all('img.logo').forEach(i=>i.src=logoPath())}
const logoPath=()=>`lumor-logo-nho${root.dataset.theme==='dark'?'-trang':''}.svg`;
function navigate(){dlg.close();root.dataset.nav='';const [,r,...parts]=location.hash.split('/');role=Object.hasOwn(roles,r)?r:'chu';page=parts.join('/')||Object.values(menus[role])[0][0].split(' ')[0];const [path,q]=page.split('?');page=path;tab=Number(new URLSearchParams(q).get('tab'))||0;building=0;render();scrollTo(0,0)}
function render(){const groups=menus[role],loose=['tho','khach'].includes(role),name=D.names[Object.keys(roles).indexOf(role)];document.body.className=loose?'loose':'';
const logo=`<img class="logo" alt="Lumor" src="${logoPath()}">`,pick=select('Chuyển vai',Object.entries(roles),"location.hash='/'+this.value+'/'+Object.values(menus[this.value])[0][0].split(' ')[0]",role);
let label='';function item(str,short){let [p,...a]=str.split(' ');if(p===page)label=a.join(' ');const count=p==='thu-tien'?D.no.filter(within).length:p==='viec-tho'&&state!=='empty'?jobs().length:p==='can-tra'&&!paid?D.kh.ds.filter(h=>h.con).length:0;return `<a href="#/${role}/${p}" ${p===page?'aria-current="page"':''}>${ic(glyph[p],short?21:17)}${short||a.join(' ')}${count&&!short?`<span class="nb">${count}</span>`:''}</a>`}
const nav=Object.entries(groups).map(([g,a])=>`<div class="gt">${g}</div>${a.map(x=>item(x)).join('')}`).join('<hr>');
const bottom=loose?`<nav class="bottom">${Object.values(groups).flat().map((s,i)=>item(s,(role==='tho'?['Công việc','Tiền công','Thông báo']:['Cần trả','Lịch sử','Điện nước','Báo hỏng','Hợp đồng','Tin'])[i])).join('')}</nav>`:'';
const pages={'hom-nay':today,'bao-cao':report,'tong-quan':report,'bao-cao/tieu-thu':usage,'bao-cao/chi-phi-bao-tri':costs,'thu-tien':collect,'viec-tho':worker,'can-tra':tenant,'nen-tang':platform};
const empty=(msg,action)=>head(label||'Lumor')+`<div class="empty">${ic('list',32)}<h2>${msg}</h2><div class="acts">${action}</div></div>`;
const content=state==='error'?empty('Không tải được dữ liệu.',btn('Thử lại',"state='';render()",'pri')):state==='empty'?empty('Không có việc cần làm.',btn('Tải lại',"state='';render()",'pri')):label&&pages[page]?pages[page]():empty('Vòng sau sẽ vẽ',btn('Quay lại','history.back()','pri'));
$('.app').innerHTML=`<div class="mbar">${logo}${pick}<button aria-label="Menu" onclick="root.dataset.nav=root.dataset.nav?'':'open'">${ic('menu',23)}</button></div><aside class="side"><div class="brand">${logo}${pick}</div><nav class="nav" onclick="root.dataset.nav=''">${nav}</nav><div class="sfoot"><div class="me"><span class="av">${name.split(' ').at(-1)[0]}</span><div><b>${name}</b><small>Bản mẫu offline</small></div></div><button class="btn gh ic" aria-label="Sáng / tối" onclick="switchTheme()">${ic('moon',19)}</button></div></aside><main class="main"><div class="canvas">${content}</div></main>${bottom}`;
document.title=$('h1').textContent+' · '+roles[role]+' · Lumor';draw();if($('#results'))filterRows()}
document.addEventListener('keydown',e=>{if(e.key==='Escape')root.dataset.nav=''});onhashchange=navigate;onresize=()=>draw()
