import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
const base=process.env.SITE_BASE||'http://127.0.0.1:8123';
const browser=await chromium.launch({headless:true});
const out=process.env.SCREENSHOT_DIR||'/tmp/andy-three-sites';
await fs.mkdir(out,{recursive:true});
try{
 for(const width of [360,390,768,1440]){
  const context=await browser.newContext({viewport:{width,height:900},acceptDownloads:true,permissions:['clipboard-read','clipboard-write']});
  const page=await context.newPage();const errors=[];page.on('pageerror',e=>errors.push(String(e)));
  for(const route of ['/','/north-pole-post/','/zha-gan/']){
   await page.goto(base+route,{waitUntil:'domcontentloaded'});
   if(route==='/'){
    const rows=page.locator('#sites > ul > li');
    assert.ok(await rows.count()>=44);
    assert.ok((await page.locator('#catalog-search').boundingBox()).y<650,'search must be near first fold');
    await page.locator('#catalog-search').fill('FreeGIF');
    assert.equal(await rows.filter({visible:true}).count(),1);
    await page.locator('#catalog-search').fill('no-match-13248');
    assert.equal(await page.locator('#catalog-empty').isVisible(),true);
    await page.locator('#catalog-reset').click();
    await page.locator('[data-language]').click();
    assert.equal(await page.locator('html').getAttribute('lang'),'en');
    await page.locator('[data-language]').click();
   }else if(route.includes('north-pole')){
    await page.locator('#faces input').first().waitFor();assert.equal(await page.locator('#download').isEnabled(),true);
    await page.locator('#faces input').nth(1).check();
    await page.locator('#greeting').fill('Hello from the North Pole!');
    const download=page.waitForEvent('download');await page.locator('#download').click();
    const png=await fs.readFile(await (await download).path());assert.equal(png.subarray(1,4).toString(),'PNG');assert.equal(png.readUInt32BE(16),1080);assert.equal(png.readUInt32BE(20),1440);
    const link=await page.locator('#reply-link').getAttribute('href');
    const url=new URL(link);assert.equal(url.searchParams.get('round'),'2');assert.equal(url.searchParams.size,2);
    await page.locator('#copy-reply').click();assert.equal(await page.evaluate(()=>navigator.clipboard.readText()),link);
    await page.goto(link,{waitUntil:'domcontentloaded'});assert.equal(await page.locator('#page-title').textContent(),'Make one to send back');
    assert.equal(new URL(await page.locator('#reply-link').getAttribute('href')).searchParams.get('round'),'3');
    await page.locator('[data-language]').click();assert.equal(await page.locator('html').getAttribute('lang'),'zh-CN');
    await page.locator('[data-language]').click();
   }else{
    assert.equal(await page.locator('.article').count(),5);
    await page.locator('#article-search').fill('unmatchable-13248');
    assert.equal(await page.locator('#article-empty').isVisible(),true);
    await page.locator('#article-reset').click();assert.equal(await page.locator('.toc li:visible').count(),5);
    await page.locator('[data-copy-anchor="a1"]').click();
    const expected='https://aipmandy.github.io/zha-gan/#a1';assert.equal(await page.evaluate(()=>navigator.clipboard.readText()),expected);
    await page.locator('#archive-top').scrollIntoViewIfNeeded();
   }
   for(const href of ['https://metaver.vip/','https://www.a6no1.cn/']){
    assert.equal(await page.locator('.andy-contact a[href="'+href+'"]').count(),1);
   }
   await page.locator('.andy-contact [data-copy="AIPMAndy"]').click();
   assert.equal(await page.evaluate(()=>navigator.clipboard.readText()),'AIPMAndy');
   await page.evaluate(()=>scrollTo(0,0));
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth<=2),route+' overflow '+width);
   await page.screenshot({path:out+'/'+(route==='/'?'portal':route.split('/')[1])+'-'+width+'.png'});
   assert.deepEqual(errors,[]);
  }
  await context.close();
 }
 console.log('PASS: three routes, four widths, discovery, export, brand and share controls.');
}finally{await browser.close();}
