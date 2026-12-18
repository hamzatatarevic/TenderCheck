import {db,get,put,tables} from '../lib/national.mjs'
import {setTimeout as pause} from 'node:timers/promises'
let errors=0
while(true){
 const states=db.prepare('SELECT * FROM progress').all()
 const active=Object.keys(tables).filter(t=>!states.some(x=>x.name===t&&x.done))
 if(!active.length)break
 const t=active.slice(0,3).some(t=>t.endsWith('SuppliersBase')||t==='ContractingAuthoritiesBase')?active[0]:active.sort((a,b)=>(states.find(x=>x.name===a)?.loaded||0)-(states.find(x=>x.name===b)?.loaded||0))[0]
 const prev=states.find(x=>x.name===t)
 try{
 const x=await get(t,'Id gt '+(prev?.cursor||0),!prev)
 const rows=x.value,total=prev?.total??x['@odata.count'],n=(prev?.loaded||0)+rows.length
 put(t,rows,()=>db.prepare('INSERT OR REPLACE INTO progress VALUES(?,?,?,?,?)').run(t,rows.at(-1)?.Id||prev?.cursor||0,n,total,Number(!rows.length||n>=total)))
 if(!prev||n>=total||n%50000===0)console.log(t,n,total)
 errors=0;await pause(1200)
 }catch(e){console.log(new Date(),e.message);if(++errors>=12||[400,404].includes(e.status))break;await pause(1000*Math.max(e.wait||0,e.status===429?90:Math.min(120,5*errors)))}
}
