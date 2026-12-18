import {db,tables} from '../lib/national.mjs'
import {setTimeout as pause} from 'node:timers/promises'
function active(pid){
 if(!pid)return false
 try{process.kill(pid,0);return true}catch(e){return e.code==='EPERM'}
}
const previous=Number(process.argv[2])
db.exec('BEGIN IMMEDIATE')
const pid=db.prepare("select stamp from checked where key='worker'").get()?.stamp
if(pid!==process.pid&&active(pid)){db.exec('ROLLBACK');process.exit(0)}
db.prepare("insert or replace into checked values('worker',?)").run(process.pid)
db.exec('COMMIT')
try{
 while(active(previous))await pause(15000)
 if(db.prepare('select count(*) n from progress where done=1').get().n<Object.keys(tables).length)await import('./national.mjs')
}finally{db.prepare("delete from checked where key='worker' and stamp=?").run(process.pid)}
