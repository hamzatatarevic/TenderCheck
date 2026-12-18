import fs from 'node:fs'
const data=JSON.parse(fs.readFileSync('public/awards.json'))
async function get(path,key,ids,fields,extra=''){
 const all=[]
 const unique=[...new Set(ids)]
 for(let i=0;i<unique.length;i+=100){
  const filter=key+' in ('+unique.slice(i,i+100).join(',')+')'+extra
  let offset=0; while(true){const res=await fetch('https://open.ejn.gov.ba/'+path+'?$select='+fields+'&$filter='+encodeURIComponent(filter)+'&$count=true&$orderby=Id&$top=500&$skip='+offset)
  if(!res.ok)throw Error(res.status+' '+(await res.text()).slice(0,130))
  const page=await res.json(),batch=page.value
  if(batch.length>=500)throw Error('truncated')
  all.push(...batch); offset+=batch.length; if(offset===page['@odata.count'])break; if(!batch.length)throw Error('incomplete')}
 }
 console.log(path,all.length)
 return all
}
const lots=await get('Lots','Id',data.rows.map(x=>x.Id),'Id,ProcedureId'); const groups=await get('SupplierGroups','LotId',lots.filter(l=>data.rows.some(r=>r.Id===l.Id&&r.ProcedureId===l.ProcedureId)).map(l=>l.Id),'LotId,Id',' and IsAwarded eq true')
const links=await get('SupplierGroupSupplierLinks','SupplierGroupId',groups.map(g=>g.Id),'SupplierGroupId,SupplierId')
const suppliers=await get('Suppliers','Id',links.map(l=>l.SupplierId),'Id,Name')
const out={}
for(const g of groups){
 for(const l of links.filter(x=>x.SupplierGroupId===g.Id)){
 const s=suppliers.find(x=>x.Id===l.SupplierId)
 if(s)(out[g.LotId]??=[]).push({...s,group:g.Id})
 }
}
fs.writeFileSync('public/suppliers.json',JSON.stringify(out))


