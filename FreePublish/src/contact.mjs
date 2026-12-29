const languageKey='FreePublish.lang';
const pageTitle=document.title, pageDesc=document.querySelector('meta[name="description"]').content;
const enTitle="FreePublish \u00b7 Plan and review social posts", enDesc="Prepare platform drafts, review media and disclosures, export files and log manual publishing links. All in your browser.";
const requested=new URL(location.href).searchParams.get('lang');
let preference;
try { preference=localStorage.getItem(languageKey); } catch {}
let en=(['en','zh'].includes(requested)?requested:preference) === 'en';
if(!['en','zh'].includes(requested)&&!['en','zh'].includes(preference)) en=!/^zh/i.test(navigator.language);
const t=(zh,eng)=>en?eng:zh;
const labels=[...document.querySelectorAll('[data-en]')].map(node=>[node,node.textContent]);
const attributes=[['label','aria-label'],['placeholder','placeholder']].flatMap(([key,attr])=>
  [...document.querySelectorAll('[data-'+key+']')].map(node=>[node,attr,node.getAttribute(attr),node.dataset[key]])
);
function translate(){
  document.documentElement.lang=en?'en':'zh-CN';
  document.title=en?enTitle:pageTitle;
  document.querySelector('meta[name="description"]').content=en?enDesc:pageDesc;
  for (const [node,zh] of labels) node.textContent=t(zh,node.dataset.en);
  const linkedData=document.querySelector('script[type="application/ld+json"]');
  if (linkedData && document.getElementById('example-title')) {
    const product=JSON.parse(linkedData.textContent);
    product.description=document.querySelector('meta[name="description"]').content;
    product.subjectOf.inLanguage=document.documentElement.lang;
    product.subjectOf.name=document.getElementById('example-title').textContent;
    product.subjectOf.acceptedAnswer.text=document.querySelector('#example p[data-en]').textContent;
    linkedData.textContent=JSON.stringify(product);
  }
  for (const [node,key,zh,eng] of attributes) node.setAttribute(key,t(zh,eng));
  const button=document.getElementById('language');
  button.textContent=t('English','中文');
  button.lang=t('en','zh-CN');
  button.setAttribute('aria-label',t('Switch to English','切换到中文'));
}
translate();
document.getElementById('language').addEventListener('click',()=>{
  en=!en;
  try { localStorage.setItem(languageKey,en?'en':'zh'); } catch {}
  const url=new URL(location.href);
  if(url.searchParams.has('lang')) {
    url.searchParams.set('lang',en?'en':'zh');
    history.replaceState(null,'',url);
  }
  translate();
  document.dispatchEvent(new Event('localechange'));
});
async function copyLink(feedback,hash=''){
  const url=document.querySelector('link[rel=canonical]').href+hash;
  try {
    await navigator.clipboard.writeText(url);
    feedback.textContent=t('链接已复制','Link copied');
  } catch {
    feedback.textContent=t('请手动复制 ','Copy manually ')+url;
  }
}

export {t,en};
const contact=document.getElementById('contact-feedback');
document.getElementById('share').onclick=()=>copyLink(contact);
document.getElementById('copy-wechat').onclick=async()=>{
  try{await navigator.clipboard.writeText('AIPMAndy');contact.textContent=t('微信号已复制。','WeChat ID copied.')}
  catch{
    const selection=getSelection(), range=document.createRange();
    range.selectNodeContents(document.getElementById('wechat'));
    selection.removeAllRanges();selection.addRange(range);
    contact.textContent=t('请手动复制微信号 AIPMAndy。','Copy the selected WeChat ID manually.');
  }
};
document.addEventListener('localechange',()=>contact.textContent='');
