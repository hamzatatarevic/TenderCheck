'use client'
import {useEffect,useState} from 'react'
import {Orbit,Download,Trash2,Plus,Check} from 'lucide-react'
import {pitch} from './feature'
const initial={name:'Moj projekt',idea:['','',''],tasks:['Definiraj problem','Izradi prototip','Testiraj glavni scenarij','Uvježbaj prezentaciju'].map(text=>({text,done:false}))}
export default function Home(){
 const [data,set]=useState(initial),[task,edit]=useState(''),[status,msg]=useState('Učitavanje…')
 useEffect(()=>{try{set(JSON.parse(localStorage.getItem('orbit1')||'null')||initial);msg('Lokalni rad')}catch{msg('Spremanje nije dostupno')}},[])
 function save(d:typeof initial){set(d);try{localStorage.setItem('orbit1',JSON.stringify(d));msg('Spremljeno lokalno')}catch{msg('Nije spremljeno! Preuzmi plan.')}}
 const {tasks,idea,name}=data,done=tasks.filter(t=>t.done).length
 const plan=[name,pitch(idea)||idea.join('\n'),...tasks.map(t=>(t.done?'[x] ':'[ ] ')+t.text)].join('\n\n')
 return <main>
 <header><Orbit size={30}/> Orbit <small>{status}</small><a download="plan.txt" href={'data:text/plain;charset=utf-8,'+encodeURIComponent(plan)}><Download size={16}/> Preuzmi plan</a></header>
 <section><strong>HACKATHON / 01</strong>
 <input aria-label="Naziv projekta" value={name} placeholder="Naziv projekta" onChange={e=>save({...data,name:e.target.value})}/>
 <span>{done} od {tasks.length} zadataka dovršeno</span>
 <progress value={done} max={tasks.length||1}/></section>
 <article><div><h2>Ideja u 30 sekundi</h2>
 {['Kome pomažete?','Koji problem imaju?','Što nudite?'].map((q,i)=><label key={q}>{q}<input value={idea[i]} placeholder={['Studenti','Teško pronalaze mjesto za učenje','Karta slobodnih mjesta u knjižnicama'][i]} onChange={e=>save({...data,idea:idea.map((x,j)=>j===i?e.target.value:x)})}/></label>)}
 <aside><strong>PITCH</strong><p>{pitch(idea)||'Ispuni sva tri polja za kratki opis projekta.'}</p></aside></div>
 <div><h2>Zadaci <small>{tasks.length-done} otvoreno</small></h2>
 {tasks.map((t,i)=><div className="row" key={i}><button aria-pressed={t.done} onClick={()=>save({...data,tasks:tasks.map((x,j)=>i===j?{...x,done:!x.done}:x)})}><b>{t.done&&<Check size={16}/>}</b>{t.text}</button><button aria-label={'Ukloni '+t.text} onClick={()=>save({...data,tasks:tasks.filter((_,j)=>i!==j)})}><Trash2 size={16}/></button></div>)}
 <form onSubmit={e=>{e.preventDefault();if(task.trim()){save({...data,tasks:[...tasks,{text:task.trim(),done:false}]});edit('')}}}><input aria-label="Novi zadatak" placeholder="Novi zadatak" value={task} onChange={e=>edit(e.target.value)}/><button aria-label="Dodaj zadatak"><Plus/></button></form></div></article>
 </main>
}
