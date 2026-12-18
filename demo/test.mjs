import {PDFDocument} from 'pdf-lib'
import {writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {verify,analyze} from '../lib/analysis.mjs'
const base='http://127.0.0.1:3210/api/'
async function pdf(name,lines){
 const doc=await PDFDocument.create()
 for(const s of lines)doc.addPage().drawText(s,{x:35,y:700,size:11,lineHeight:25})
 const bytes=await doc.save()
 await writeFile('demo/'+name+'.pdf',bytes)
 return new File([bytes],name+'.pdf')
}
const call=await pdf('SampleCall',['1.1 The bidder must submit a tax clearance certificate.\n1.2 The bidder must submit a bank guarantee.','2.1 The applicant should show sufficient experience.\n2.2 Deadline: 2027-02-12 at 12:00 CET.\n2.3 Late offers will be rejected.'])
const proof=await pdf('SampleProof',['Tax clearance certificate\nSynthetic sample only'])
async function api(path,data,method=data?'POST':'GET',expected=data?.file?201:200){
 const form=new FormData()
 if(data?.file)for(const [k,v] of Object.entries(data))form.set(k,v)
 const res=await fetch(base+path,{method,headers:data?.file?{}:{'Content-Type':'application/json'},body:data?.file?form:JSON.stringify(data)})
 const raw=await res.text()
 assert.equal(res.status,expected,raw.slice(0,300))
 return JSON.parse(raw)
}
const t=await api('analyze',{file:call})
const tenderId=t.id
console.log('Demo',base+'tenders/'+tenderId)
assert.equal(t.missing,2)
assert.equal(t.requirements[2].page,2)
assert.equal(t.requirements[2].manual_review,true)
assert.equal(t.requirements[4].risk_candidate,true)
assert.ok((await api('deadlines')).some(x=>x.tenderId===tenderId&&x.date==='2027-02-12'))
await api('documents',{file:proof,tenderId})
const m=await api('match',{tenderId})
assert.equal(m.complete,0)
assert.equal(m.requirements[0].candidates.length,1)
assert.equal(m.requirements[1].candidates.length,0)
const path='requirements/'+m.requirements[0].id
const review={tenderId,status:'complete',note:'Synthetic test review'}
await api(path,review,'PATCH',422)
await api(path,{...review,documentId:m.documents[0].id},'PATCH')
assert.equal((await api('tenders/'+tenderId)).readiness,20)
assert.throws(()=>verify('[{"line":0,"quote":"fake","unclear":false}]',[{evidence:'actual'}]))
assert.equal((await analyze(['Deadline: 2027-02-30'])).requirements[0].date,null)
assert.equal((await analyze(['Deadline: TBA'])).requirements[0].date,null)
assert.equal((await analyze(['Deadline: 2027-01-01\nDeadline: 2027-02-01'])).warnings.length,1)
await api('analyze',{file:new File(['oops'],'bad.pdf')},'POST',422)
console.log('PASS')
