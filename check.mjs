import {chromium,expect} from '@playwright/test'
const browser=await chromium.launch({channel:'msedge'})
try{
const p=await browser.newPage()
await p.goto('http://127.0.0.1:3210',{timeout:90000})
await p.getByText('Lokalni rad').waitFor()
for(const [i,v] of ['Tim','Kasni','Plan'].entries())await p.locator('label input').nth(i).fill(v)
await p.getByLabel('Novi zadatak').fill('Test')
await p.getByLabel('Dodaj zadatak').click()
await p.getByText('Test',{exact:true}).click()
await p.reload()
await expect(p.locator('aside')).toContainText('Tim — Kasni')
await expect(p.getByText('Test',{exact:true})).toHaveAttribute('aria-pressed','true')
const file=p.waitForEvent('download')
await p.getByRole('link').click()
expect((await file).suggestedFilename()).toBe('plan.txt')
await p.getByLabel('Ukloni Test',{exact:true}).click()
for(const width of [390,1280]){
 await p.setViewportSize({width,height:850})
 expect(await p.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
}
console.log('OK')
}finally{await browser.close()}
