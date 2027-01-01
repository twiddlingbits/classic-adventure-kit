import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { runServer } from 'universal-adventure-interface/server'

export async function playFromPicker(t,factories) {
  const opened = new Set()
  const games = Object.entries(factories).map(([id,createSession])=>({
    id,title:id==='json' ? 'The Orchard (JSON)' : 'The Orchard (TypeScript)',
    updated:'2026-12-31',
    createSession:()=>{opened.add(id);return createSession()}
  }))
  const server = await runServer({games})
  t.after(()=>server.close())
  const browser = await chromium.launch(process.env.CHROME_PATH ? {executablePath:process.env.CHROME_PATH} : {channel:'chrome'})
  t.after(()=>browser.close())
  const page = await browser.newPage()
  page.setDefaultTimeout(10000)
  const line = async text=>{
    const field = page.getByRole('textbox')
    await field.fill(text)
    await field.press('Enter')
  }
  const errors = []
  page.on('pageerror',error=>errors.push(error.message))
  await page.route('**/*',route=>new URL(route.request().url()).origin===server.url ? route.continue() : route.abort())
  for (const {id,title} of games) {
    opened.clear()
    await page.goto(server.url)
    await page.getByRole('searchbox').fill(id)
    const card = page.getByRole('article')
    await card.getByText(title,{exact:true}).waitFor()
    assert.equal(await card.count(),1)
    await card.getByRole('link').click()
    const begin = page.getByRole('button',{name:'Begin'})
    await begin.waitFor()
    assert.equal(opened.size,0)
    await begin.click()
    await page.getByRole('textbox',{name:/Press Enter/}).press('Enter')
    await page.getByText('The courtyard',{exact:true}).waitFor()
    await line('open gate')
    await page.getByRole('button',{name:'East through the gate'}).click()
    await page.getByText(/Under a pear tree/).waitFor()
    await line('examine hive')
    await page.getByText('Which hive?',{exact:true}).waitFor()
    await page.reload()
    await page.getByRole('textbox',{name:'Which hive?'}).waitFor()
    await line('white')
    await page.getByText(/steady humming/).waitFor()
    assert.deepEqual([...opened],[id])
  }
  assert.deepEqual(errors,[])
}
