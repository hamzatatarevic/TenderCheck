import {analyze} from '../lib/analysis.mjs'
import assert from 'node:assert/strict'
const text='Applicants must submit a bank guarantee.'
process.env.GROQ_API_KEY='fake'
let quote=text
global.fetch=async()=>Response.json({choices:[{message:{content:JSON.stringify({items:[{line:0,quote,unclear:true}]})}}]})
const result=await analyze([text],true,'groq')
assert.equal(result.requirements[0].source,'groq')
assert.equal(result.requirements[0].status,'manual_review')
quote='invented'
await assert.rejects(analyze([text],true,'groq'),/Unverified evidence/)
console.log('Groq mock PASS')

