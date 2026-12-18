// Zamijeni ovu funkciju glavnom logikom izazova.
export function pitch([audience,problem,solution]:string[]){
 return [audience,problem,solution].every(s=>s.trim())
  ? audience.trim()+' — '+problem.trim()+'. Naše rješenje je '+solution.trim()+'.'
  : ''
}
