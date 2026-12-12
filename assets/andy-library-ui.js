/* Library UI: no network, telemetry or persistent storage. */
(() => {
  'use strict';
  const root = document.documentElement;
  let english = root.lang.toLowerCase().startsWith('en');
  const t = (zh,en) => english ? en : zh;
  const setLang = () => {
    root.lang = english ? 'en' : 'zh-CN';
    document.querySelectorAll('[data-zh][data-en]').forEach(el => {el.textContent = t(el.dataset.zh,el.dataset.en);});
    document.querySelectorAll('[data-placeholder-zh][data-placeholder-en]').forEach(el => {el.placeholder = t(el.dataset.placeholderZh,el.dataset.placeholderEn);});
    document.querySelectorAll('[data-language]').forEach(el => {el.textContent = english ? '中文' : 'English';el.setAttribute('aria-label',english?'切换到中文':'Switch to English');});
    document.dispatchEvent(new Event('andy:language'));
  };
  window.AndyLibrary = {t};
  document.querySelectorAll('[data-language]').forEach(el => el.addEventListener('click',() => {english=!english;setLang();}));
  async function copy(button,value){
    const parent=button.closest('.andy-contact-links,.andy-article-tools,.andy-share-row')||button.parentElement;
    let status=parent.querySelector('.andy-copy-status');
    if(!status){status=document.createElement('p');status.className='andy-copy-status';status.setAttribute('role','status');parent.append(status);}
    parent.querySelector('.andy-manual')?.remove();
    try{if(!navigator.clipboard?.writeText)throw Error('Clipboard unavailable');await navigator.clipboard.writeText(value);status.textContent=t('已复制','Copied');}
    catch{const input=document.createElement('input');input.className='andy-manual';input.readOnly=true;input.value=value;input.setAttribute('aria-label',t('请手动复制','Copy this text manually'));parent.append(input);input.focus();input.select();status.textContent=t('请复制选中的文本。','Copy the selected text.');}
  }
  document.querySelectorAll('[data-copy],[data-copy-anchor]').forEach(button=>button.addEventListener('click',()=>{
    const canonical=document.querySelector('link[rel="canonical"]')?.href||location.href.split('#')[0];
    const value=button.hasAttribute('data-copy-anchor')?canonical+'#'+button.dataset.copyAnchor:button.dataset.copy;
    copy(button,value);
  }));
  const articleSearch=document.getElementById('article-search');
  if(articleSearch){
    const rows=[...document.querySelectorAll('.toc > li')].map(node=>{
      const id=node.querySelector('a').getAttribute('href').slice(1);
      return {node,hay:(node.textContent+' '+(document.getElementById(id)?.textContent||'')).toLocaleLowerCase()};
    });
    const update=()=>{
      const terms=articleSearch.value.trim().toLocaleLowerCase().split(/\s+/).filter(Boolean);
      const matches=rows.filter(x=>{const yes=terms.every(term=>x.hay.includes(term));x.node.hidden=!yes;return yes;});
      document.getElementById('article-count').textContent=t('显示 '+matches.length+' / '+rows.length+' 篇',matches.length+' / '+rows.length+' articles');
      document.getElementById('article-empty').hidden=matches.length!==0;
    };
    articleSearch.addEventListener('input',update);
    document.getElementById('article-reset').addEventListener('click',()=>{articleSearch.value='';update();articleSearch.focus();});
    document.addEventListener('andy:language',update);
  }
  setLang();
})();
