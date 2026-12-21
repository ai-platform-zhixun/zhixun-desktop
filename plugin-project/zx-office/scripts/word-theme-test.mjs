import assert from 'node:assert/strict'

// The synthetic documents use the default white paper with no custom fill.
// Check the actual page, not just the ribbon (the editor tracks them separately).
export async function checkWordPaper(frame,scheme){
  const page=frame.locator('.doc-page').first()
  await frame.locator(scheme==='dark'?'.workspace.page-dark':'.workspace:not(.page-dark)').first()
    .waitFor({state:'attached',timeout:4000})
  const state=await page.evaluate(el=>({
    scheme:matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light',
    paper:getComputedStyle(el).backgroundColor,
    dark:el.closest('.workspace').classList.contains('page-dark')
  }))
  assert.deepEqual(state,{
    scheme,
    paper:scheme==='dark'?'rgb(30, 30, 30)':'rgb(255, 255, 255)',
    dark:scheme==='dark'
  },'Word paper must follow the active colour scheme in the default profile')
  console.log('PASS Word paper',scheme,state.paper)
}
