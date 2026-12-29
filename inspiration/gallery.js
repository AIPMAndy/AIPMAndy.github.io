'use strict';
const $=id=>document.getElementById(id);
const items=JSON.parse($('catalog').textContent);
const description={
 '01-1':'Visual consistency across a brand project','01-2':'Interface details and composition','01-3':'References by palette and style','01-4':'Research boards across media',
 '02-1':'Experimental websites and interactions','02-2':'Websites by style and industry','02-3':'Landing pages and individual sections','02-4':'Marketing layouts and conversion','02-5':'Storytelling on a single page',
 '03-1':'Real product screens and user journeys','03-2':'Product pages and components','03-3':'Complete user flows','03-4':'Design files and UI kits',
 '04-1':'Identity design and rebrands','04-2':'Graphic design and illustration','04-3':'Visual identities and packaging','04-4':'Packaging and product imagery',
 '05-1':'Type in real projects','05-2':'Font pairings and trends','05-3':'Typefaces by style','05-4':'Preview and pair typefaces',
 '06-1':'Compare palettes quickly','06-2':'Experiment with color harmonies','06-3':'Test colors on real UI','06-4':'Contrast between type and background',
 '07-1':'Motion graphics and advertising','07-2':'Opening credits and visual storytelling','07-3':'Curated shorts and cinematography','07-4':'Lightweight animations for interfaces',
 '08-1':'Concept art and 3D design','08-2':'Interactive 3D models','08-3':'Textures, lighting and environments','08-4':'3D scenes on the web',
 '09-1':'Open-source prototyping and collaboration','09-2':'Shared components and prototypes','09-3':'Composable UI components','09-4':'Microinteractions and components'
};
// Translations of the dated access notes and source links in the embedded catalog.
const access={
 '01-4':'Guest accounts can save up to 200 blocks. Each channel counts separately. Saving and organizing require an account. Public, collaborator-only and private channels support collaboration. Premium ($7/month or $70/year) adds unlimited blocks, search filters, tables and presentations. Check third-party rights separately.',
 '02-3':'Some examples are public. Basic accounts have limited filters for categories, sections, motion, titles, social cards and search, with up to 3 boards and 3 sites on a profile. Boards need a login. Pro adds full filters, unlimited boards, screenshot downloads and ad-free browsing. Downloads do not convey commercial rights.',
 '02-4':'The public gallery is open. Unlimited boards and advanced features require Pro.',
 '03-1':'Free accounts have limited access. Full flows, search and MCP are paid.',
 '03-2':'Full access and MCP require Pro. MCP also requires account authorization.',
 '03-3':'Browse the home page freely. A subscription unlocks walkthroughs, screens, emails, enhanced search and unlimited saves. Individual plans offer a three-day trial after signup, then $39 quarterly or $99 annually. Cancel before the trial ends to avoid charges.',
 '03-4':'Browse the public community without signing in. Duplicating a Design or FigJam file requires a login. Free CC BY 4.0 files allow commercial use, changes and sharing with credit. Paid files need a purchase and their own license. Check plugin, widget and third-party terms separately.',
 '04-1':'The home page and featured images are public. Reviews, archives, voting, comments, RSS, podcasts and newsletters require a subscription. There is no trial. Readers who cannot afford a subscription can apply by email. Check third-party rights separately.',
 '05-2':'Examples and rankings are public. The typography cheat sheet and usage data are free. The complete Free Fonts PDF costs $39 and the course $399. Check type licenses with their owners. Third-party ads are independent of this index.',
 '05-3':'Free for personal and commercial projects. Check whether the font uses OFL or the proprietary ITF FFL. FFL restricts modification, redistribution and use in third-party design tools or SaaS without permission.',
 '05-4':'Open licenses allow personal and commercial projects. Check the terms for each font before changing or redistributing it.',
 '06-1':'The free plan includes up to 5 colors per palette, 10 saved palettes, one project and one collection. Saving requires an account. Pro adds up to 10 colors, unlimited saves, AI and advanced exports.',
 '06-4':'Free public contrast checker. Enable JavaScript. Tests WCAG AA/AAA text and non-text UI contrast. AA requires at least 4.5:1 for normal text or 3:1 for large text. Contrast alone cannot establish accessibility. Paid evaluations are available.',
 '07-4':'Starter workspaces have a lifetime limit of five public animation downloads. Free animations under the Lottie Simple License can be used commercially but cannot form a competing library. Premium assets need a license. Commercial editing services usually require Team or above. Lottie AI has separate commercial terms for all tiers. Check third-party rights.',
 '08-3':'Public HDRIs, textures and models are CC0. No signup is needed. Sponsors get early access to some Vault assets.',
 '08-4':'Free accounts include limited files, unlimited viewers and 20 MCP tool calls daily. Editing needs signup. Web exports carry a watermark. No AI credits are included. Removing branding requires Hobby, video exports require Pro, and code downloads or self-hosting require Enterprise. Check third-party rights.',
 '09-1':'Cloud Professional requires signup. The free plan allows 8 members, 10 GB and 7 days of file recovery and history per team. Self-hosted Professional is open source with no user, team or file limits. Supply your own Linux/Docker infrastructure. Advanced governance and extra capacity are paid.',
 '09-3':'Official library code is MIT-licensed. Keep the copyright and license notices when modifying, distributing or using it commercially. Public docs need no login. Check third-party registries, templates and dependencies separately.',
 '09-4':'The base animation library is free and open source. Pro marketing components and templates require a commercial license that excludes code resale. Check the terms for each component.'
};
const extraLabels={'03-4':['Login and duplication'],'05-2':['PDF pricing'],'06-4':['WCAG contrast'],'07-4':['Free limits','Plans','AI terms'],'08-4':['MCP terms'],'09-1':['Self-hosting','Setup'],'09-3':['Third-party resources'],'09-4':['Pro license']};
const storageKey='freedesign-inspiration-v1';
let saved=new Set(),localIssue=false,only=false,category='',selected;
try{
  const stored=JSON.parse(localStorage.getItem(storageKey)||'[]');
  saved=new Set(stored.filter(id=>items.some(x=>x.id===id)));
}catch{localIssue=true}
const names=new Map(items.map(x=>[x.cat,x.en]));
function node(tag,css,text){
  const el=document.createElement(tag);
  if(css)el.className=css;
  if(text!==undefined)el.textContent=text;
  return el;
}
function external(url,label,css){
  const a=node('a',css,label);
  a.href=url;a.target='_blank';a.rel='noopener noreferrer';return a;
}
function categoryName(cat){return cat?t(cat,names.get(cat)):t('全部','All')}
function tabs(){
  $('tabs').replaceChildren();
  for(const c of ['',...names.keys()]){
    const b=node('button','',categoryName(c));
    b.dataset.jump=c;
    b.onclick=()=>{category=c;render();b.focus()};
    $('tabs').append(b);
  }
}
const heart='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21 4 13C-3 6 7 -1 12 6C17 -1 27 6 20 13Z"/></svg>';
function favoriteButton(b,x){
  const active=saved.has(x.id);
  b.setAttribute('aria-pressed',active);
  b.setAttribute('aria-label',(active?t('取消收藏 ','Unsave '):t('收藏 ','Save '))+x.name);
  $('savedCount').textContent=saved.size;
  $('storageStatus').textContent=localIssue?t('浏览器存储不可用，刷新后收藏可能丢失。','Storage unavailable. Favorites may not survive a reload.'):'';
}
function card(x){
  const el=node('article','card');
  el.id='ref-'+x.id;
  const art=node('button','art');
  art.setAttribute('aria-haspopup','dialog');
  art.innerHTML=poster(x);
  art.onclick=()=>show(x);
  const fav=node('button','heart');
  fav.innerHTML=heart;favoriteButton(fav,x);
  fav.onclick=()=>{
    if(saved.has(x.id))saved.delete(x.id);else saved.add(x.id);
    try { localStorage.setItem(storageKey,JSON.stringify([...saved]));localIssue=false }catch{localIssue=true}
    favoriteButton(fav,x);
    if(only){
      const index=[...$('grid').children].indexOf(el);
      render();
      const cards=$('grid').children;
      (cards[Math.min(index,cards.length-1)]?.querySelector('.heart')||$('saved')).focus();
    }
  };
  const line=node('div','line');
  const name=node('button','name',x.name);
  name.id='resource-'+x.id;
  name.setAttribute('aria-haspopup','dialog');
  name.onclick=()=>show(x);
  const visit=external(x.url,'↗','visit');
  visit.setAttribute('aria-label',t('访问来源 ','Visit ')+x.name);
  line.append(name,visit);
  const desc=node('div','sub',t(x.desc,description[x.id]));
  const group=node('span','idx',categoryName(x.cat)+' / '+x.id);
  group.id='category-'+x.id;
  const sample=art.querySelector('svg text');
  if(sample){
    sample.id='specimen-'+x.id;
    art.append(' ');
  }
  art.setAttribute('aria-labelledby',[sample?.id,group.id,name.id].filter(Boolean).join(' '));
  art.append(group);
  el.append(art,fav,line,desc);
  return el;
}
function render(){
  const tokens=$('q').value.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const list=items.filter(x=>{
    if(only&&!saved.has(x.id)||category&&x.cat!==category)return false;
    const search=[x.name,x.desc,x.cat,x.en,x.url,x.access,description[x.id],access[x.id]].join(' ').toLowerCase();
    return tokens.every(word=>search.includes(word));
  });
  if($('sort').value==='name')list.sort((a,b)=>a.name.localeCompare(b.name));
  $('saved').setAttribute('aria-pressed',only);
  $('savedCount').textContent=saved.size;
  for(const b of $('tabs').children)b.setAttribute('aria-pressed',b.dataset.jump===category);
  $('grid').replaceChildren(...list.map(card));
  $('count').textContent=list.length+' / '+items.length+t(' 个资源',' resources');
  $('empty').hidden=list.length>0;
  $('emptyMessage').textContent=only&&!saved.size?t('还没有收藏。点封面上的爱心保存参考。','Tap the heart on any cover to save it here.'):t('没有匹配的资源，换个词或分类试试。','No matches. Try a different search or category.');
}
function promptText(){
  const x=selected;
  const topic=$('brief').value.trim()||t('一个 AI 产品','an AI product');
  $('prompt').textContent=t('我正在设计'+topic+'。请从 '+x.name+'（'+x.url+'）合法公开的案例里研究'+x.desc+'。分析信息层级、构图、留白、配色和字体，给出三种原创方案。为每种方案写明色值、间距、字号、组件状态、交互方式和手机布局。不要复制原图、标志或受保护的素材。',
    'I’m designing '+topic+'. Study '+description[x.id].toLowerCase()+' in public examples on '+x.name+' ('+x.url+'). Explain hierarchy, composition, spacing, color and type. Propose three original directions with color values, spacing, type sizes, component states, interactions and mobile layouts. Avoid copying artwork, logos or protected assets.');
  $('status').textContent='';
}
function show(x){
  selected=x;
  $('link-status').textContent='';
  $('dcat').textContent=categoryName(x.cat)+' / '+x.id;
  $('dname').textContent=x.name;
  $('ddesc').textContent=t(x.desc,description[x.id]);
  $('original').href=x.url;
  const info=$('daccess');
  info.hidden=!x.access;
  info.replaceChildren();
  if(x.access){
    info.append(t(x.access,access[x.id]),' ',external(x.accessSource,t('来源 · 核验于 ','Source · checked ')+x.verifiedOn+' ↗'));
    (x.accessSources||[]).forEach((extra,i)=>info.append(' · ',external(extra.url,t(extra.label,extraLabels[x.id][i])+' ↗')));
  }
  promptText();
  if(!$('detail').open)$('detail').showModal();
  $('detail').scrollTop=0;
}
$('q').oninput=render;
$('sort').onchange=render;
$('saved').onclick=()=>{only=!only;category='';render()};
$('resetFilters').onclick=()=>{
  only=false;category='';$('q').value='';$('sort').value='default';render();$('q').focus();
};
$('brief').oninput=promptText;
$('close').onclick=()=>$('detail').close();
$('detail').onclose=()=>{
  if($('detail').open||!location.hash.startsWith('#ref-'))return;
  history.replaceState(null,'',location.pathname+location.search);
  // A shared URL can open the dialog before the visitor has focused any control.
  if(document.activeElement===document.body){
    const cover=document.getElementById('category-'+selected.id)?.closest('button');
    (cover||$('q')).focus();
  }
};
$('copy').onclick=async()=>{
  const value=$('prompt').textContent;
  try{
    await navigator.clipboard.writeText(value);
    if($('prompt').textContent===value)$('status').textContent=t('已复制提示词。','Prompt copied.');
  }catch{
    if(!$('detail').open||$('prompt').textContent!==value)return;
    selectText($('prompt'));
    $('status').textContent=t('已选中提示词，请手动复制。','Copy the selected prompt manually.');
  }
};
function selectText(el){
  const r=document.createRange();r.selectNodeContents(el);
  const sel=getSelection();sel.removeAllRanges();sel.addRange(r);
}
$('copy-wechat').onclick=async()=>{
  try{await navigator.clipboard.writeText('AIPMAndy');$('wechat-status').textContent=t('已复制微信号。','WeChat ID copied.')}
  catch{selectText($('wechat'));$('wechat-status').textContent=t('请手动复制 AIPMAndy。','Copy AIPMAndy manually.')}
};
$('permalink').onclick=()=>copyLink($('link-status'),'#ref-'+selected.id);
function linkedItem(){
  const item=items.find(x=>'#ref-'+x.id===location.hash);
  if(item)show(item);
}
document.querySelectorAll('#example a[href^="#ref-"]').forEach(link => {
  link.addEventListener('click',event => {
    if(event.button!==0||event.ctrlKey||event.metaKey||event.altKey||event.shiftKey)return;
    const item=items.find(x=>'#ref-'+x.id===link.hash);
    if(item){
      event.preventDefault();
      show(item);
    }
  });
});
window.addEventListener('hashchange',linkedItem);
document.addEventListener('keydown',e=>{
  if(e.key==='/'&&!e.metaKey&&!e.ctrlKey&&!e.altKey&&!$('detail').open&&document.activeElement!==$('q')){
    e.preventDefault();$('q').focus();
  }
});
function updateLanguage(){
  tabs();render();
  $('wechat-status').textContent='';
  if($('detail').open)show(selected);
}

// Original geometric covers, generated locally without third-party screenshots.
const palettes=[
 ['#ff593a','#1c1918','#ffe9bd'],['#cdc3fa','#4a31d8','#faefe6'],['#f4ca56','#215340','#fff4dd'],
 ['#36362f','#fdbbac','#fdf8d1'],['#a1cdeb','#142d48','#e64426'],['#c3d6a8','#26483c','#edf5d5'],
 ['#e6dcd2','#db3c28','#29272a'],['#fab8ce','#7b1d47','#feeb70'],['#253ec2','#fff7df','#a9cef2'],
 ['#dad8d0','#191b20','#a1b4fb'],['#512d53','#fbb57e','#fc95ac'],['#ffc083','#583627','#fff7ed']
];
function poster(x){
  const i=items.indexOf(x);
  const [bg,ink,alt]=palettes[(i+Math.floor(i/12)*3)%palettes.length];
  const repeat=(n,fn)=>Array.from({length:n},(_,j)=>fn(j)).join('');
  const circle=(cx,cy,r,fill)=>'<circle cx="'+cx+'" cy="'+cy+'" r="'+r+'" fill="'+fill+'"/>';
  const ellipse=(rx,ry,fill,angle,cx=210,cy=114)=>'<ellipse cx="'+cx+'" cy="'+cy+'" rx="'+rx+'" ry="'+ry+'" fill="'+fill+'" transform="rotate('+angle+' 210 114)"/>';
  const group=(body,attrs)=>'<g '+attrs+'>'+body+'</g>';
  const rect=(x,y,w,h,fill,r=0)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" fill="'+fill+'" rx="'+r+'"/>';
  let drawing;
  switch(i%13){
    case 0:
      drawing=group(repeat(16,j=>ellipse(72,97,'none',j*3,121+j*11,114)), 'stroke="'+ink+'" stroke-width="3.6"');
      break;
    case 1:
      drawing=repeat(14,j=>ellipse(24,79,j%2?ink:alt,j*360/14,210,74))+circle(210,114,38,ink)+circle(210,114,17,alt);
      break;
    case 2:
      drawing=circle(210,114,98,ink)+group(repeat(13,j=>'<path d="M56 '+(48+j*11)+'q76 -64 154 0t154 0"/>'),'fill="none" stroke="'+alt+'" stroke-width="5.5"');
      break;
    case 3:
      drawing=repeat(20,j=>group(rect(120+j*3,24+j*3,180-j*6,180-j*6,j%2?bg:ink,10),'transform="rotate('+j*5+' 210 114)"'));
      break;
    case 4:
      drawing=repeat(10,j=>ellipse(39,84,j%2?alt:ink,50,144+j*15,90));
      break;
    case 5:
      drawing=repeat(12,j=>circle(82+j*23,110+Math.sin(j*.65)*48,28,j%3===1?alt:ink));
      break;
    case 6:
      drawing=repeat(8,j=>'<path d="M'+(76+j*33)+' 203v-102q0 -90 44 -90v104q0 81 -44 88" fill="'+(j%2?ink:alt)+'"/>');
      break;
    case 7:
      drawing=group(repeat(17,j=>ellipse(42+j*4,110-j*4,'none',j*9)), 'stroke="'+ink+'" stroke-width="3"')+circle(210,114,24,alt);
      break;
    case 8:
      drawing=repeat(15,j=>rect(50+22*j,56+Math.sin(j*.8)*40,17,120,j%3===0?alt:ink,9));
      break;
    case 9:
      drawing=repeat(4,j=>repeat(6,k=>circle(99+k*44,49+j*44,22-Math.abs(k-2)*3,(j+k)%3===0?alt:ink)));
      break;
    case 10:
      drawing=repeat(28,j=>ellipse(7,60,j%3===0?alt:ink,j*360/28,210,59));
      break;
    case 11:
      drawing=repeat(7,j=>rect(63+j*30,29,108,170,j%2?ink:alt,54));
      break;
    default:
      drawing=group(repeat(14,j=>'<path d="M50 '+(78+j*7)+'Q110 -44 210 '+(78+j*7)+'T370 '+(78+j*7)+'"/>'),'stroke="'+ink+'" fill="none" stroke-width="4"');
  }
  if(x.num==='05')drawing='<text x="210" y="177" text-anchor="middle" fill="'+ink+'" font-family="Georgia,serif" font-style="'+(i%2?'italic':'normal')+'" font-size="195">'+['Aa','Gg','Rr','&amp;'][Number(x.id.slice(-1))-1]+'</text>';
  else if(x.num==='06')drawing=repeat(5,j=>rect(65+j*58,30,58,170,[ink,alt,palettes[(i+2)%12][0],palettes[(i+4)%12][1],palettes[(i+5)%12][0]][j]));
  else if(i>=13)drawing=group(drawing,'transform="rotate('+(i>=26?-21:24)+' 210 114)"');
  return '<svg class="poster" viewBox="0 0 420 228" preserveAspectRatio="xMidYMid slice" aria-hidden="true">'+rect(0,0,420,228,bg)+drawing+'</svg>';
}
updateLanguage();
linkedItem();
