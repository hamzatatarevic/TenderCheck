import {writeFile} from 'node:fs/promises'
const root='https://open.ejn.gov.ba/'
const filter='ContractingAuthorityId eq 46872 and ContractDate ge 2021-12-18T00:00:00Z and ContractDate lt 2026-12-19T00:00:00Z'
const rows=[]
let total
do{
 const url=root+'Awards?$filter='+encodeURIComponent(filter)+'&$select=Id,ProcedureId,ProcedureNumber,ProcedureName,LotName,HasLots,ContractDate,Value,NumberOfReceivedOffers,ProcedureType,IsMasterAgreement&$orderby=Id&$count=true&$top=500&$skip='+rows.length
 const res=await fetch(url)
 if(!res.ok)throw Error(String(res.status))
 const out=await res.json()
 total=out['@odata.count']
 if(!out.value.length)throw Error('incomplete')
 rows.push(...out.value)
}while(rows.length<total)
if(new Set(rows.map(x=>x.Id)).size!==total)throw Error('Duplicate or incomplete')
console.log(total,rows.at(-1),rows.filter(x=>x.HasLots===false).length)
await writeFile('public/awards.json',JSON.stringify({filter,rows}))

