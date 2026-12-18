const $=id=>document.getElementById(id)
function add(p,tag,text){const n=document.createElement(tag);n.textContent=text;p.append(n);return n}
const fmt=x=>x==null?'Nepoznato':x.toLocaleString('bs-BA',{maximumFractionDigits:2})+' KM'
const norm=s=>String(s||'').toLowerCase().replace(/[^\p{L}\d]+/gu,' ').trim()
function store(key){try{return JSON.parse(localStorage.getItem('bih-'+key)||'null')}catch{return null}}
const save=(k,v)=>localStorage.setItem('bih-'+k,JSON.stringify(v))
const watch=new Set(store('watch')||[])
function register(rows,sup){
$("year").length=1; $("notice")?.remove()
const byFirm=new Map(),byName=new Map()
const offers=r=>r.NumberOfReceivedOffers>0?r.NumberOfReceivedOffers:null
const date=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Sarajevo'})
for(const r of rows){
 r.day=date.format(new Date(r.ContractDate));r.year=r.day.slice(0,4)
 r.title=r.LotName||r.ProcedureName||r.ProcedureNumber
 r.firms=[...new Map((sup[r.Id]||[]).map(s=>[s.Id,s])).values()]
 for(const s of r.firms){if(!byFirm.has(s.Id))byFirm.set(s.Id,[]);byFirm.get(s.Id).push(r)}
 r.key=norm(r.ProcedureName)?r.ContractingAuthorityName+norm(r.ProcedureName):''
 if(!byName.has(r.key))byName.set(r.key,[])
 byName.get(r.key).push(r)
 r.search=norm([r.title,r.ContractingAuthorityName,r.ProcedureName,r.ProcedureNumber,r.Id,...r.firms.map(s=>s.Name)].join(' '))
}
for(const r of rows){
 r.near=r.key?byName.get(r.key).filter(x=>x.ProcedureId!==r.ProcedureId&&Math.abs(Date.parse(r.day)-Date.parse(x.day))<=30*86400000):[]
 r.repeat=r.firms.filter(s=>new Set(byFirm.get(s.Id).filter(x=>x.ContractingAuthorityName===r.ContractingAuthorityName).map(x=>x.year)).size>=3)
}
const flagged=rows.filter(r=>offers(r)===1||r.repeat.length||r.near.length)
const seen=store('seen-'+city)
const fresh=seen?flagged.filter(r=>!seen.includes(r.Id)):[]
const notice=add($('registar'),'p',seen?'Novi signali od zadnje provjere: '+fresh.length+' · ':'Obavijesti pri učitavanju novog skupa · ')
notice.id='notice'
const ack=add(notice,'button',seen?'Označi pregledano':'Uključi praćenje novih signala')
ack.onclick=()=>{save('seen-'+city,flagged.map(r=>r.Id));notice.textContent='Praćenje aktivno. Promjene se provjeravaju nakon ažuriranja podataka i osvježavanja stranice.'}
for(const r of fresh.slice(0,10))add(notice,'button',r.ProcedureNumber).onclick=()=>openRow(r)
for(const y of [...new Set(rows.map(r=>r.year))].sort().reverse())$('year').add(new Option(y,y))
let page=0,firm=null
function draw(){
 const a=rows.filter(r=>(!firm||r.firms.some(s=>s.Id===firm))&&(!$('year').value||r.year===$('year').value)&&r.search.includes(norm($('q').value))&&({'':true,one:offers(r)===1,unknown:!offers(r),repeat:r.repeat.length,cluster:r.near.length,watch:watch.has(r.Id)})[$('mode').value])
 a.sort((x,y)=>$('sort').selectedIndex?y.Value-x.Value:y.day.localeCompare(x.day))
 $('metrics').replaceChildren()
 for(const [label,v] of [['Dodjele',a.length],['Jedna ponuda',a.filter(r=>offers(r)===1).length],['Poznat dobavljač',a.filter(r=>r.firms.length).length],['Bez broja ponuda',a.filter(r=>!offers(r)).length]]){
 const d=add($('metrics'),'div','');add(d,'b',v);d.append(label)}
 $('count').textContent=a.length?'Prikaz '+(page*10+1)+'–'+Math.min(a.length,page*10+10)+' od '+a.length:'Nema rezultata'
 $('list').replaceChildren()
 for(const r of a.slice(page*10,page*10+10)){
 const b=add($('list'),'button','');b.className='row';b.onclick=()=>openRow(r)
 const title=add(b,'span',r.title);add(title,'small',r.day+' · '+(r.ContractingAuthorityName||'Općina Stari Grad Sarajevo')+' · '+(r.firms.map(s=>s.Name).join(', ')||'Dobavljač nije povezan'))
 if(offers(r)===1)add(b,'i','Jedna ponuda')
 if(r.near.length)add(b,'i','Sličan postupak')
 if(r.repeat.length)add(b,'i','3+ godine')
 add(b,'b',fmt(r.Value)+' →')
 }
 $('prev').disabled=!page;$('next').disabled=(page+1)*10>=a.length
 $('rank').replaceChildren()
 const counts=new Map()
 for(const r of a)for(const s of r.firms)counts.set(s.Id,{s,n:1+(counts.get(s.Id)?.n||0)})
 const top=[...counts.values()].sort((a,b)=>b.n-a.n).slice(0,10)
 for(const {s,n} of top){
 const b=add($('rank'),'button',s.Name+' · '+n);b.className='row';b.style.setProperty('--w',n/top[0].n*100+'%')
 b.onclick=()=>filterFirm(s)}
}
function filterFirm(s){
 $('detail').close();$('mode').value=$('year').value='';$('q').value=s.Name;firm=s.Id;page=0;draw();$('registar').scrollIntoView()
}
for(const id of ['q','mode','year','sort'])$(id).oninput=()=>{if(id==='q')firm=null;page=0;draw()}
$('next').onclick=()=>{page++;draw();$('registar').scrollIntoView()}
$('prev').onclick=()=>{page--;draw();$('registar').scrollIntoView()}
$('close').onclick=()=>$('detail').close()
draw()
function source(p,path,label){
 const a=add(p,'a',label);a.href='https://open.ejn.gov.ba/'+path;a.target='_blank';a.rel='noopener';p.append(' · ')
}
function openRow(r){
 const p=$('body');p.replaceChildren()
 const watchLabel=()=>{$('watch').textContent=watch.has(r.Id)?'Ukloni iz praćenja':'Prati dodjelu'}
 watchLabel()
 $('watch').onclick=()=>{if(watch.has(r.Id))watch.delete(r.Id);else watch.add(r.Id);save('watch',[...watch]);watchLabel();draw()}
 add(p,'h2',r.title);add(p,'p',r.ContractingAuthorityName||'Općina Stari Grad Sarajevo');add(p,'p',r.ProcedureNumber+' · '+r.day+' · '+r.ProcedureType)
 source(p,'Awards?$filter=Id eq '+r.Id,'Dodjela #'+r.Id)
 source(p,'Lots?$filter=Id eq '+r.Id,'Lot')
 source(p,'SupplierGroups?$filter=LotId eq '+r.Id,'Grupe')
 add(p,'article','Vrijednost dodjele: '+fmt(r.Value)+' · Zaprimljene ponude: '+(offers(r)||'nepoznato')+(r.IsMasterAgreement?' · Okvirni sporazum':''))
 if(offers(r)===1)add(p,'p','Za provjeru: evidentirana je jedna ponuda. Provjeriti vrstu postupka i uslove iz objave.')
 for(const s of r.firms){
 const records=byFirm.get(s.Id),years=[...new Set(records.map(x=>x.year))].sort()
 add(p,'button',s.Name+' → '+records.length+' dodjela · '+years.join(', ')).onclick=()=>filterFirm(s)
 const d=add(p,'p','Veza: ');source(d,'SupplierGroupSupplierLinks?$filter=SupplierGroupId eq '+s.group,'Grupa '+s.group);source(d,'Suppliers?$filter=Id eq '+s.Id,'Dobavljač '+s.Id)
 }
 if(!r.firms.length)add(p,'p','Dobavljač nije povezan u ovom skupu.')
 if(r.near.length){add(p,'h3','Isti naziv u roku od 30 dana · provjeri obuhvat');for(const x of r.near)add(p,'button',x.ProcedureNumber+' · '+x.day).onclick=()=>openRow(x)}
 add(p,'h3','Tok novca · privatna provjera')
 const data=store(r.Id)||{}
 add(p,'p','Tender '+r.ProcedureNumber+' → Dodjela '+fmt(r.Value)+'. Ostala polja unosi istraživač. Bilješke i fotografija ostaju u ovom pregledniku.')
 const fields={budget:'Odobreni budžet',plan:'Plan nabavke',extra:'Ugovoreno povećanje',bill:'Fakturisano',paid:'Isplaćeno',market:'Uporedivi tržišni iznos',work:'Zapisnik o radovima',invoice:'Broj fakture',link:'Dokaz / izvor',note:'Bilješka o uslovima ili vezama'}
 for(const [k,label] of Object.entries(fields))add(p,'div',label+' · '+(data[k]==null?'Nepoznato':typeof data[k]==='number'?fmt(data[k]):data[k]))
 if(data.extra>0)add(p,'article','Provjeri izmjenu ugovora i osnov za dodatnih '+fmt(data.extra))
 if(data.paid!=null&&data.market!=null)add(p,'article','Isplaćeno minus uneseni tržišni iznos: '+fmt(data.paid-data.market)+'. Provjeriti količinu, kvalitet, period i PDV.')
 if(data.paid!=null&&data.budget!=null&&data.paid>data.budget)add(p,'article','Isplata prelazi uneseni budžet. Provjeriti izmjene.')
 if(data.invoice&&r.firms.length===1){
 const other=byFirm.get(r.firms[0].Id).filter(x=>x.Id!==r.Id&&x.firms.length===1&&store(x.Id)?.invoice===data.invoice)
 if(other.length)add(p,'article','Isti broj fakture kod istog dobavljača: '+other.map(x=>x.ProcedureNumber).join(', ')+'. Provjeriti radi li se o istoj isplati.')}
 if(data.photo)add(p,'img','').src=data.photo
 const form=add(p,'form','')
 for(const [k,label] of Object.entries(fields)){
 const num=['budget','plan','extra','bill','paid','market'].includes(k)
 const i=add(add(form,'label',label+(num?' (KM)':'')),'input','');i.name=k;i.value=data[k]??''
 if(num){i.type='number';i.min=0;i.step='0.01'}
 if(k==='link'){i.required=true;i.pattern='.*\\S.*'}
 }
 const photo=add(add(form,'label','Fotografija · JPG ili PNG do 1 MB'),'input','');photo.type='file';photo.accept='image/png,image/jpeg'
 add(form,'button','Spremi uz izvor')
 const clear=add(form,'button','Obriši privatni unos');clear.type='button';clear.onclick=()=>{if(confirm('Obrisati privatni unos?')){localStorage.removeItem('bih-'+r.Id);openRow(r)}}
 form.onsubmit=async e=>{
 e.preventDefault()
 const obj={photo:data.photo}
 for(const i of form.querySelectorAll('[name]'))if(i.value.trim())obj[i.name]=i.type==='number'?i.valueAsNumber:i.value.trim()
 const file=photo.files[0]
 if(file){
 if(file.size>1000000||!['image/png','image/jpeg'].includes(file.type))return alert('Odaberi JPG ili PNG do 1 MB.')
 obj.photo=await new Promise(resolve=>{const f=new FileReader();f.onload=()=>resolve(f.result);f.readAsDataURL(file)})}
 try{save(r.Id,obj);openRow(r)}catch{alert('Nema prostora za spremanje.')}
 }
 $('detail').showModal();$('detail').scrollTop=0
}


}
const num=n=>n.toLocaleString('de-DE')
function tab(id){
 history.replaceState(null,'','#'+id)
 $('analysis').hidden=id!=='ai';$('explore').hidden=id==='ai'||id==='firms';$('firmPage').hidden=id!=='firms'
 document.querySelectorAll('[data-tab]').forEach(n=>n.classList.toggle('on',n.dataset.tab===id))
 if(id==='register')$('registar').scrollIntoView();else window.scrollTo(0,0)
}
document.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>tab(b.dataset.tab))
tab(location.hash==='#firms'?'firms':location.hash==='#ai'?'ai':'map')
async function local(name){
 const r=await fetch('/'+name+'.json')
 if(!r.ok)throw Error('Podaci nisu dostupni')
 return r.json()
}
let kind='awards',city,all=[],companies={},request=0,search='',retryOffset=0
function renderCalls(){
 $('records').replaceChildren()
 for(const x of all){
 const a=add($('records'),'article','')
 add(a,'b',x.Name);add(a,'p',x.ContractingAuthorityName+' · '+x.Number+' · '+String(x.Announced).slice(0,10)+' · '+x.Status)
 const link=add(a,'a','Izvor #'+x.Id);link.href='https://open.ejn.gov.ba/Procedures?$filter=Id eq '+x.Id;link.target='_blank';link.rel='noopener'
 }
}
async function load(next='awards',offset=0){
 const token=++request;kind=next;retryOffset=offset
 const calls=kind==='calls',pilot=kind==='pilot'
 $('heading').textContent=pilot?'Općina Stari Grad · lokalni uzorak':city+' · '+(calls?'Postupci':kind==='one'?'Jedna ponuda':'Dodjele')
 for(const id of ['calls','one','awards'])$(id).classList.toggle('selected',id===kind)
 $('state').textContent='Učitavam podatke…';$('retry').hidden=$('more').hidden=$('source').hidden=true
 if(!offset){
 all=[];companies={};$('awardView').hidden=$('ranking').hidden=true;$('records').replaceChildren()
 $('q').value=$('mode').value='';$('sort').selectedIndex=0
 }
 try{
 const params=new URLSearchParams({city,kind,skip:String(offset),q:search})
 const data=pilot?{...await local('awards'),sup:await local('suppliers')}:await (await fetch('/api/bih?'+params,{signal:AbortSignal.timeout(55000)})).json()
 if(token!==request)return
 if(data.error)throw Error(data.error)
 if(!Array.isArray(data.rows))throw Error('Neispravan odgovor izvora.')
 all=[...new Map([...all,...data.rows].map(x=>[x.Id,x])).values()]
 Object.assign(companies,data.sup)
 if(calls)renderCalls();else{register(all,companies);$('awardView').hidden=$('ranking').hidden=false}
 $('state').textContent='Učitano '+num(all.length)+' od '+num(data.count??all.length)+(data.incomplete?' · Veze firmi trenutno nisu dostupne.':'')
 $('more').hidden=pilot||offset+data.rows.length>=data.count||!data.rows.length
 $('more').onclick=()=>load(kind,offset+data.rows.length)
 $('retry').hidden=!data.incomplete
 if(data.source){$('source').href=data.source;$('source').hidden=false}
 }catch(e){
 if(token!==request)return
 $('state').textContent=e.message+' Dostupan je sačuvani uzorak Stari Grad.'
 $('retry').hidden=false
 }
}
$('retry').onclick=()=>load(kind,retryOffset)
function openList(k){
 $('term').value=search='';load(k);tab('register')
}
for(const k of ['awards','calls','one','pilot'])$(k).onclick=()=>openList(k)
$('find').onsubmit=e=>{e.preventDefault();search=$('term').value.trim();load(kind==='pilot'?'awards':kind)}
async function init(){
 const [paths,...datasets]=await Promise.all(['map','ProceduresCounts','AwardsCounts','AwardsOneCounts'].map(local))
 const counts=datasets.map(d=>new Map(d.map(x=>[x.ContractingAuthorityCityName,x.N])))
 const cities=[...counts[0].keys()].sort((a,b)=>a.localeCompare(b,'bs'))
 const labels=['Postupci','Dodjele','Jedna ponuda']
 for(const [i,v] of [cities.length,...datasets.map(d=>d.reduce((s,r)=>s+r.N,0))].entries()){
 add(add($('numbers'),'div',['Područja',...labels][i]),'b',num(v))
 }
 const svg=$('geo')
 let zoom=1,cx=292,cy=300
 function view(){const w=585/zoom,h=600/zoom;svg.setAttribute('viewBox',[Math.max(0,Math.min(585-w,cx-w/2)),Math.max(0,Math.min(600-h,cy-h/2)),w,h].join(' '))}
 $('plus').onclick=()=>{zoom=Math.min(7,zoom*1.6);view()}
 $('minus').onclick=()=>{zoom=Math.max(1,zoom/1.6);view()}
 $('reset').onclick=()=>{zoom=1;view()}
 function choose(c){
 city=c;$('city').value=c;$('summary').replaceChildren()
 svg.querySelectorAll('[data-city]').forEach(n=>{n.classList.toggle('active',n.dataset.city===c);if(n.dataset.city===c){const box=n.getBBox();cx=box.x+box.width/2;cy=box.y+box.height/2}})
 view()
 $('tip').textContent=c+' · '+num(counts[1].get(c))+' dodjela'
 labels.forEach((label,i)=>{
 const b=add($('summary'),'button',label);add(b,'b',num(counts[i].get(c))+' →')
 b.onclick=()=>openList(['calls','awards','one'][i])})
 search=$('term').value='';load()
 }
 function shape(type,attrs){
 const n=document.createElementNS('http://www.w3.org/2000/svg',type)
 for(const k in attrs)n.setAttribute(k,attrs[k])
 svg.append(n);return n
 }
 for(const c of cities)$('city').add(new Option(c,c))
 for(const c of [...Object.keys(paths),'STANARI']){
 const v=counts[1].get(c)
 const n=paths[c]?shape('path',{d:paths[c],'fill-rule':'evenodd'}):shape('circle',{cx:319,cy:121,r:6})
 n.dataset.city=c;n.setAttribute('fill',c==='STANARI'?'#103049':['#dceee9','#b3ddcf','#77bda8','#3f9880','#14644f'][[500,1500,4000,10000].filter(x=>v>x).length])
 n.onpointerenter=()=>{$('tip').textContent=c+' · '+num(v)+' dodjela'}
 n.onclick=()=>choose(c);n.setAttribute('aria-label',c)
 }
 for(const [name,x,y] of [['Bihać',30,107],['Banja Luka',179,115],['Tuzla',440,166],['Sarajevo',403,304],['Mostar',318,402],['Trebinje',390,540]])shape('text',{x,y}).textContent=name
 $('city').onchange=e=>choose(e.target.value)
 choose('STARI GRAD SARAJEVO')
}
init().catch(()=>{$('tip').textContent='Karta se nije učitala. Osvježi stranicu ili otvori sačuvani uzorak.'})

