'use strict';
const $=id=>document.getElementById(id);
const input=$('input'), output=$('output'), notice=$('status');
const limit=5*1024*1024, encoder=new TextEncoder();
let revision=0, issues=[], result=null, bytes=0;
let message=['粘贴数据或打开文件。','Paste data or open a file.'];
function tell(zh,english,tone=''){
  message=[zh,english,tone];
  notice.textContent=t(zh,english);
  notice.dataset.tone=tone;
}

// Only create line labels for the visible viewport, even with millions of short rows.
function paintGutter(field,gutter,last){
  const shift=field.scrollTop%26;
  const first=Math.floor(field.scrollTop/26)+1;
  const margin=parseInt(getComputedStyle(field).paddingTop);
  const numberBox=document.createElement('div');
  numberBox.style.transform='translateY(-'+shift+'px)';
  for(let i=first;i<=Math.min(last,first+Math.ceil(field.clientHeight/26));i++){
    const line=document.createElement('div');
    if(field===input && issues.some(row=>row.no===i)) {
      const hot=document.createElement('b');
      hot.textContent=i; line.append(hot);
    } else line.textContent=i;
    numberBox.append(line);
  }
  gutter.style.paddingTop=margin+'px';
  gutter.style.width=Math.max(4,String(last).length+2)+'ch';
  gutter.replaceChildren(numberBox);
}
let inputRows=1,outputRows=1;
function paint(){
  paintGutter(input,$('in-lines'),inputRows);
  paintGutter(output,$('out-lines'),outputRows);
  $('size').textContent= bytes<1024?bytes+' B':(bytes/1024).toFixed(1)+' KiB';
}
function setReading(active){
  $('open').setAttribute('aria-busy',String(active));
  $('open').querySelector('span').textContent=active?t('读取中…','Reading…'):t('打开文件','Open file');
}
function reset(){
  result=null;issues=[];
  setReading(false);
  $('first-issue').hidden=true;
  $('errors').replaceChildren();
  $('diagnostics').hidden=true;
  $('records').textContent='';
  $('records').classList.remove('invalid');
  $('download').disabled=$('copy').disabled=true;
  input.removeAttribute('aria-invalid');
  output.hidden=$('out-lines').hidden=false;
  output.value='';
  outputRows=inputRows=1;
  const raw=input.value;
  bytes=encoder.encode(raw).length;
  for(let i=raw.indexOf('\n');i>=0;i=raw.indexOf('\n',i+1)) inputRows++;
  paint();
}
function diagnose(row){
  if(row.reason==='empty')return t('空行不是有效的 JSON 值。','Blank line. Expected a JSON value.');
  if(row.reason==='bom')return t('删除文件开头的 UTF-8 BOM。','Remove the UTF-8 BOM.');
  if(row.reason==='comma')return t('删除末尾多余的逗号。','Remove the trailing comma.');
  const where=row.column?t('第 '+row.column+' 列附近','near column '+row.column):'';
  return t('JSON 语法错误'+(where?'，'+where:'')+'。检查引号和括号。','Invalid JSON '+where+'. Check quotes and brackets.');
}
function display(){
  const {valid,invalid}=result;
  $('first-issue').hidden=!invalid;
  const summary=t(valid+' 行正确 · '+invalid+' 行错误 · 共 '+(valid+invalid)+' 行',
    valid+' valid / '+invalid+' invalid / '+(valid+invalid)+' total');
  tell(summary+(invalid>100?t('（仅显示前 100 条）',' (first 100 shown)'):''),summary+(invalid>100?' (first 100 shown)':''),invalid?'error':'good');
  $('records').classList.toggle('invalid',invalid>0);
  $('records').textContent=invalid?t(invalid+' 项错误',invalid+(invalid===1?' issue':' issues')):t(valid+' 条记录',valid+(valid===1?' record':' records'));
  $('errors').replaceChildren();
  if(invalid){
    input.setAttribute('aria-invalid','true');
    output.hidden=$('out-lines').hidden=true;
    $('diagnostics').hidden=false;
    for(const row of issues){
      const b=document.createElement('button'), num=document.createElement('em');
      num.textContent=t('第 '+row.no+' 行','Line '+row.no);
      b.append(num,diagnose(row));
      b.onclick=()=>{
        input.focus();
        input.setSelectionRange(row.from,row.to);
        input.scrollTop=(row.no-1)*26-input.clientHeight/2+25;
        input.scrollLeft=0;
        input.scrollIntoView({block:'nearest'});
      };
      $('errors').append(b);
    }
  }
  paint();
}
function run(){
  revision++;
  reset();
  const raw=input.value;
  if(!raw){
    tell('请先粘贴 JSONL 或打开文件。','Paste JSONL or open a file first.');
    input.focus();
    return;
  }
  if(bytes>limit)return tell('输入超过 5 MiB，请拆分后重试。','Input exceeds 5 MiB. Split your file first.','error');
  let valid=0, invalid=0, from=0;
  const original=[];
  while(from<raw.length){
    let to=raw.indexOf('\n',from);
    if(to<0)to=raw.length;
    const line=raw.slice(from,to);
    let reason='', column;
    if(!from&&line.charCodeAt(0)===0xFEFF)reason='bom';
    else if(!line.trim())reason='empty';
    else {
      try { JSON.parse(line); }
      catch(error) {
        reason=/,\s*[}\]]?\s*$/.test(line)?'comma':'syntax';
        column=error.message.match(/column (\d+)/)?.[1];
      }
    }
    if(reason){
      invalid++;
      if(issues.length<100)issues.push({no:valid+invalid,from,to,reason,column});
    } else {
      valid++;
      // Parsing is for syntax only. Never serialize the parsed value back to JSON.
      if(!invalid)original.push(line.trim());
    }
    from=to+1;
  }
  result={valid,invalid};
  if(!invalid){
    output.value='[\n'+original.join(',\n')+'\n]\n';
    outputRows=valid+2;
    $('download').disabled=$('copy').disabled=false;
  }
  display();
}
async function load(file){
  if(!file)return;
  const generation=++revision;
  reset();
  if(file.size>limit)return tell('文件超过 5 MiB，请拆分后重试。','File exceeds 5 MiB. Split it first.','error');
  setReading(true);
  tell('正在本地读取…','Reading file…');
  try {
    const data=await file.arrayBuffer();
    if(generation!==revision)return;
    input.value=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(data);
    run();
  } catch {
    if(generation===revision){
      setReading(false);
      tell('文件读取失败，请检查 UTF-8 编码。','Unable to read file. Check the UTF-8 encoding.','error');
    }
  }
}
function updateLanguage(){
  if($('open').getAttribute('aria-busy')==='true')setReading(true);
  $('factory-wechat-status').textContent='';
  if(result)display();
  else tell(...message);
}
$('open').onclick=()=>$('file').click();
$('file').onchange=e=>{load(e.target.files[0]);e.target.value=''};
for(const event of ['dragover','drop','dragleave']) $('source').addEventListener(event,e=>{
  if(!e.dataTransfer.types.includes('Files'))return;
  e.preventDefault();
  $('source').classList.toggle('drag',event==='dragover');
  if(event==='drop')load(e.dataTransfer.files[0]);
});
input.addEventListener('input',()=>{
  revision++;reset();
  tell('内容已更改，请重新校验。','Input changed. Validate to refresh.');
});
input.addEventListener('keydown',e=>{
  if((e.ctrlKey||e.metaKey)&&e.key==='Enter'){e.preventDefault();run();}
});
for(const field of [input,output])field.addEventListener('scroll',paint,{passive:true});
window.addEventListener('resize',paint);
$('validate').onclick=run;
$('first-issue').onclick=()=>{
  const first=$('errors').firstElementChild;
  if(!first)return;
  first.focus({preventScroll:true});
  first.scrollIntoView({block:'center'});
};
$('sample').onclick=()=>{
  input.value='{"id":9007199254740993,"text":"Large integer"}\n{"id":2,"text":"Hello"}\nnull\n';
  run();
};
$('broken').onclick=()=>{
  input.value='{"id":1,"event":"open"}\n{"id":2,"event":"save",}\n{"id":3,"event":"close"}';
  run();
};
$('clear').onclick=()=>{
  revision++;input.value='';reset();input.focus();
  tell('粘贴数据或打开文件。','Paste data or open a file.');
};
$('download').onclick=()=>{
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([output.value],{type:'application/json'}));
  a.download='converted.json';a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),2000);
};
$('copy').onclick=async()=>{
  try{await navigator.clipboard.writeText(output.value);tell('已复制 JSON。','JSON copied.','good');}
  catch{output.focus();output.select();tell('请手动复制选中的 JSON。','Copy the selected JSON manually.');}
};
const contact=$('factory-wechat-status');
$('factory-wechat-copy').onclick=async()=>{
  const id=$('factory-wechat-id');
  try{await navigator.clipboard.writeText(id.value);contact.textContent=t('已复制微信号。','WeChat ID copied.');}
  catch{id.focus();id.select();contact.textContent=t('请手动复制微信号 AIPMAndy。','Copy the selected WeChat ID manually.');}
};
$('share').onclick=()=>copyLink(contact);
if(!navigator.platform.includes('Mac'))document.querySelector('kbd').textContent='Ctrl ↵';
reset();updateLanguage();
