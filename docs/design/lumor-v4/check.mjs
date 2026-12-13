import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
const {Browser,sleep}=await import(pathToFileURL(process.env.TASTE_CDP));
process.env.TASTE_SKILL_TMP=process.cwd();
const browser=await Browser.launch({extraArgs:['--hide-scrollbars']}), p=await browser.newPage();
const base=new URL('prototype/index.html',import.meta.url).href;
const routes=["chu/hom-nay", "chu/bao-cao", "chu/bao-cao/tieu-thu", "ql/hom-nay", "ql/thu-tien", "tho/viec-tho", "khach/can-tra", "qtht/nen-tang"];
const errors=p.consoleErrors;
browser.on(p.sessionId,'Runtime.consoleAPICalled',e=>{if(e.type==='error')errors.push(e.args[0].value)});
await p.send('Log.enable');browser.on(p.sessionId,'Log.entryAdded',e=>{if(e.entry.level==='error')errors.push(e.entry.text)});
const seen=new Set(),todo=new Set(routes),bad=[];let count=0,min=99;
async function check(route,width,theme,shot){
 await p.setViewport({width,height:width<860?844:1000});
 await p.goto(base+'?theme='+theme+'&i='+(++count)+'#/'+route,{settleMs:40,timeoutMs:1500});
 const a=await p.eval(async()=>{await document.fonts.ready;
 const fails=[],visible=all('body *').filter(e=>e.getClientRects().length);let ratio=99;
 const lum=s=>s.match(/[0-9]+/g).slice(0,3).reduce((a,v,i)=>{let c=v/255;return a+[.2126,.7152,.0722][i]*(c<=.04045?c/12.92:((c+.055)/1.055)**2.4)},.05);
 for(const e of visible){const s=getComputedStyle(e);if(e.scrollWidth>e.clientWidth+2&&e.clientWidth&&e.tagName!=='SELECT')fails.push([e.tagName,e.className,e.scrollWidth-e.clientWidth]);
 if(![...e.childNodes].some(n=>n.nodeType===3&&n.textContent.trim()))continue;
 let b=e;while(b&&getComputedStyle(b).backgroundColor==='rgba(0, 0, 0, 0)')b=b.parentElement;
 if(!b)continue;const r=lum(e.tagName==='text'?s.fill:s.color)/lum(getComputedStyle(b).backgroundColor),c=Math.max(r,1/r);ratio=Math.min(c,ratio);if(c<4.5)fails.push(['contrast',e.textContent.slice(0,20),c]);if(+s.fontWeight>600)fails.push(['weight',s.fontWeight]);}
 return {links:all('a[href^="#/"]').map(a=>a.hash.slice(2)),fails,ratio,h:all('h1').length,font:[...document.fonts].filter(f=>f.status==='loaded'&&f.family==='Inter').length,w:document.documentElement.scrollWidth,images:all('img').every(x=>x.naturalWidth),height:document.body.scrollHeight};});
 min=Math.min(min,a.ratio);if(a.fails.length||a.h!==1||a.font!==2||a.w>width||!a.images)bad.push([route,width,theme,a.h,a.font,a.w,a.fails.slice(0,3)]);
 seen.add(route);a.links.forEach(l=>todo.add(l));
 if(shot){if(a.height> (width<860?844:1000))await p.setViewport({width,height:a.height});await sleep(50);await p.screenshot({path:`shots/${route.replaceAll('/','-')}-${width}-${theme}.png`,format:'png'})}
}
try{
for(const route of routes)for(const width of [1440,390,768,1280])for(const theme of ['light','dark'])await check(route,width,theme,width===1440||width===390&&(theme==='light'||/^(tho|khach)/.test(route)));
for(const route of todo)if(!seen.has(route))await check(route,390,'light',false);
async function test(path,fn){await p.goto(base+path,{settleMs:50,timeoutMs:1500});assert.ok(await p.eval(fn),path)}
await test('?theme=light#/ql/thu-tien',()=>{receive(D.no.filter(within)[0].id,true);return !!$('dialog[open]')});
await test('?theme=dark#/ql/thu-tien',()=>{const x=D.no.filter(within)[0];receive(x.id);$('.pick').click();if(updateQR()!==x.tong-x.hd[0].con)return false;receive(x.id,false,0,true);const s=$('dialog select');s.value=1;s.onchange();if($('form').checkValidity())return false;dlg.close();tab=3;render();$('#results tbody button').click();return !!$('dialog[open] form')});
await test('?payos=off#/khach/can-tra',()=>document.body.innerText.includes('trả trực tiếp cho quản lý')&&!$('.pri'));
await test('?theme=light#/khach/can-tra',()=>{$('.pri').click();if(!$('.qr'))return false;finish(7580000,true,0);dlg.close();return document.body.innerText.includes('đã trả đủ')});
await test('?theme=dark#/chu/bao-cao',()=>{const g=$('.plot g:last-of-type');g.focus();return $('output').textContent.includes('15.367.000 ₫')&&bills().every(x=>x.tong===x.con+x.daThu)});
await test('?theme=light#/tho/viec-tho',()=>{$('.pri').click();return pending.size===1&&document.body.innerText.includes('Hoàn tác')});
await test('?theme=light#/qtht/nen-tang',()=>{lockOrg(0);const input=$('dialog input');input.value='   ';if(input.checkValidity())return false;input.value='Tạm ngừng';$('form').requestSubmit();return orgs[0][6]==='Tạm ngừng'});
for(const state of ['empty','error'])await test('?state='+state+'#/tho/viec-tho',()=>!!$('.empty .pri'));
console.log({count,hashes:seen.size,min,errors:errors.slice(0,4),bad:bad.length},JSON.stringify(bad.slice(0,6)));assert.equal(errors.length+bad.length,0);
}finally{await browser.close()}
