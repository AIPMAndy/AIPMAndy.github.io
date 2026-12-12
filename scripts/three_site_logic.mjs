import fs from 'node:fs/promises';
async function verify(f){
const checks=[];
function ok(name,result){if(!result)throw Error(name);checks.push(name)}
const strip=s=>s.replace(/<[^>]*>/g," ").replace(/\s+/g," ").trim();
class Node{
 constructor(opts={}){Object.assign(this,{value:"",hidden:false,disabled:false,textContent:"",dataset:{},handlers:{},children:[],attributes:{},lang:"zh-CN",checked:false,width:1080,height:1440,defaultValue:"Sending warm Christmas wishes!"},opts)}
 addEventListener(ev,fn){(this.handlers[ev]??=[]).push(fn)}
 dispatchEvent(ev){for(const fn of this.handlers[ev.type]??[])fn(ev)}
 fire(type,event={}){this.dispatchEvent({type,...event})}
 click(){this.dispatchEvent({type:"click"})}
 focus(){this.focused=true} select(){this.selected=true}
 setAttribute(n,v){this.attributes[n]=v}
 getAttribute(n){return this.attributes[n]}
 append(...xs){this.children.push(...xs)}
 appendChild(x){this.children.push(x)}
 remove(){}
 getBoundingClientRect(){return {width:298}}
 setPointerCapture(){}
}
for(const p of ["assets/portal-catalog.js","assets/andy-library-ui.js","north-pole-post/postcard.js"]){new Function(f[p]);ok("syntax: "+p,true)}
const rows=[...f["index.html"].match(/<section id="sites">[\s\S]*?<\/section>/)[0].matchAll(/<li><a href="([^"]+)">([^<]+)<\/a>([\s\S]*?)<\/li>/g)].map(m=>{const link=new Node({href:m[1],textContent:m[2]});return new Node({textContent:strip(m[2]+" "+m[3]),querySelector:()=>link})});
const e=Object.fromEntries(["catalog-tools","sites","catalog-search","catalog-category","catalog-count","catalog-empty","catalog-reset","catalog-export"].map(id=>[id,new Node()]));
e.sites.querySelectorAll=()=>rows;e["catalog-category"].value="all";
let txt="",download="";
const d=new Node({getElementById:id=>e[id],body:new Node(),createElement:()=>new Node({click(){download=this.download;}})});
const w={AndyLibrary:{t:(zh,en)=>zh}};
new Function("document","window","URL","Blob","setTimeout",f["assets/portal-catalog.js"])(d,w,{createObjectURL:b=>{txt=b.value;return "blob:test"},revokeObjectURL(){}},function(parts){this.value=parts.join("")},fn=>fn());
const count=()=>rows.filter(n=>!n.hidden).length;
ok("portal startup renders entire current directory",count()===rows.length&&rows.length>=45);
e["catalog-search"].value="FreeGIF";e["catalog-search"].fire("input");ok("FreeGIF exact match",count()===1);
e["catalog-export"].click();ok("filtered TXT URL and brand",txt.includes("https://aipmandy.github.io/FreeGIF/")&&txt.includes("AIPMAndy")&&txt.includes("metaver.vip")&&txt.includes("a6no1.cn")&&download.endsWith(".txt"));
e["catalog-search"].value="FreeGIF no-match-13248";e["catalog-search"].fire("input");ok("multi-term empty state and disabled export",count()===0&&!e["catalog-empty"].hidden&&e["catalog-export"].disabled);
e["catalog-reset"].click();ok("reset and focus",count()===rows.length&&e["catalog-search"].focused);
e["catalog-category"].value="career";e["catalog-category"].fire("change");ok("career filter",count()>0&&count()<rows.length);
w.AndyLibrary.t=(zh,en)=>en;d.fire("andy:language");ok("English count",e["catalog-count"].textContent.endsWith(" resources"));
const articleMap=Object.fromEntries([...f["zha-gan/index.html"].matchAll(/<section class="article" id="(a[1-5])" lang="zh-CN">([\s\S]*?)<\/section>/g)].map(m=>[m[1],new Node({textContent:strip(m[2])})]));
const toc=[...f["zha-gan/index.html"].match(/<ol class="toc"[\s\S]*?<\/ol>/)[0].matchAll(/<li><a href="#(a[1-5])">([\s\S]*?)<\/a><\/li>/g)].map(m=>new Node({textContent:strip(m[2]),querySelector:()=>new Node({attributes:{href:"#"+m[1]}})}));
const ae=Object.assign(articleMap,Object.fromEntries(["article-search","article-count","article-empty","article-reset"].map(id=>[id,new Node()])));
const locale=new Node(),st=new Node(),parent=new Node({querySelector:s=>s===".andy-copy-status"?st:undefined});
const copy=new Node({dataset:{copyAnchor:"a1"},hasAttribute:n=>n==="data-copy-anchor",closest:()=>parent});
const langNode=new Node({dataset:{zh:"中文",en:"English"}});
let clip="";
const ad=new Node({documentElement:new Node({lang:"zh-CN"}),getElementById:id=>ae[id],querySelector:s=>s==='link[rel="canonical"]'?{href:"https://aipmandy.github.io/zha-gan/"}:undefined,querySelectorAll:s=>s===".toc > li"?toc:s==="[data-language]"?[locale]:s==="[data-zh][data-en]"?[langNode]:s==="[data-copy],[data-copy-anchor]"?[copy]:[]});
new Function("document","window","navigator","location","Event",f["assets/andy-library-ui.js"])(ad,{}, {clipboard:{writeText:async v=>{clip=v}}},{href:"https://aipmandy.github.io/zha-gan/"},class{constructor(type){this.type=type}});
ok("archive startup: five articles",toc.filter(x=>!x.hidden).length===5);
ae["article-search"].value="Obsidian";ae["article-search"].fire("input");ok("archive full text matching",toc.filter(x=>!x.hidden).length>0&&toc.filter(x=>!x.hidden).length<5);
ae["article-search"].value="unknown-test-term-19284948";ae["article-search"].fire("input");ok("archive empty state",toc.every(x=>x.hidden)&&!ae["article-empty"].hidden);
ae["article-reset"].click();ok("archive reset",toc.every(x=>!x.hidden));
locale.click();ok("locale switch",ad.documentElement.lang==="en"&&langNode.textContent==="English"&&ae["article-count"].textContent==="5 / 5 articles");
copy.click();await Promise.resolve();await Promise.resolve();ok("article canonical share link",clip==="https://aipmandy.github.io/zha-gan/#a1"&&st.textContent==="Copied");
const drawn=[];
const ctx=new Proxy({}, {get:(obj,k)=>k==="measureText"?(t=>({width:t.length*27})):k==="createLinearGradient"?(()=>({addColorStop(){}})):(obj[k]??((...args)=>{if(k==="fillText")drawn.push(args[0])})),set:(o,k,v)=>(o[k]=v,true)});
const ids=["postcard","greeting","status","download","reply-link","manual-copy","manual-link","photo-input","crop-panel","crop-preview","crop-zoom","crop-reset","faces","copy-reply","page-title"];
let downloaded="";
const n=Object.fromEntries(ids.map(x=>[x,new Node({getContext:()=>ctx,toBlob:cb=>cb({type:"image/png"})})]));
n.greeting.value=n.greeting.defaultValue;n.download.disabled=true;n["crop-panel"].hidden=true;
const help=new Node(),body=new Node();
const doc={querySelector:s=>s.startsWith("#")?n[s.slice(1)]:s===".reply-help"?help:s.includes("input[name")?n.faces.children.map(node=>node.children[0]).find(node=>node.checked):null,createElement:()=>new Node({getContext:()=>ctx,click(){if(this.download)downloaded=this.download;this.fire("click")}}),body,title:""};
const imgs=[];class ImageMock{constructor(){this.naturalWidth=640;this.naturalHeight=640;imgs.push(this)}set src(v){this._src=v;if(v.startsWith("fixture:"))this.onload?.()}}
const readers=[];class Reader{constructor(){readers.push(this)}readAsDataURL(file){this.file=file}}
class PathMock{moveTo(){}lineTo(){}quadraticCurveTo(){}closePath(){}}
class MockURL{
 constructor(v){const s=String(v);this.protocol=s.split(":")[0]+":";this.base=s.split(/[?#]/)[0];this.hash=s.includes("#")?"#"+s.split("#")[1]:"";this.data={};const q=s.split("?")[1]?.split("#")[0]||"";for(const pair of q.split("&").filter(Boolean)){const [k,v]=pair.split("=");this.data[k]=v}this.searchParams={get:k=>this.data[k]??null,set:(k,v)=>this.data[k]=v}}
 set search(v){this.data={}}get search(){const p=Object.entries(this.data).map(([k,v])=>k+"="+v).join("&");return p?"?"+p:""}
 get href(){return this.base+this.search+this.hash}toString(){return this.href}
 static createObjectURL(){return "blob:fixture"}static revokeObjectURL(){}
}
const win={location:{href:"https://aipmandy.github.io/north-pole-post/?template=snow-post&round=2&private=do-not-forward#private"},setTimeout:fn=>fn(),AndyLibrary:{t:(zh,en)=>en}};
const probe=new Function("document","window","navigator","URL","Path2D","Image","FileReader","postcardImages",f["north-pole-post/postcard.js"]+"\nreturn {getChosen:()=>chosen.id,getCrop:()=>cropState,loadCustomPhoto,round};")(doc,win,{clipboard:{writeText:async t=>{clip=t}}},MockURL,PathMock,ImageMock,Reader,{scene:"fixture:scene",portraits:"fixture:portraits"});
for(let i=0;i<6;i++)await Promise.resolve();
ok("postcard success path mounts four portraits",!n.download.disabled&&n.faces.children.length===4);
ok("recipient round increments and private query discarded",probe.round===2&&n["reply-link"].href==="https://aipmandy.github.io/north-pole-post/?template=snow-post&round=3");
n.faces.children[1].children[0].fire("change");ok("Robin preset redraw",probe.getChosen()==="robin"&&drawn.includes("Robin"));
n.greeting.value="Test wish";n.greeting.fire("input");ok("greeting redraw",drawn.includes("Test wish"));
n.download.click();ok("PNG export callback and name",downloaded==="snow-post-robin.png"&&n.status.textContent==="PNG download started.");
n["copy-reply"].click();await Promise.resolve();await Promise.resolve();ok("reply link clipboard privacy",clip==="https://aipmandy.github.io/north-pole-post/?template=snow-post&round=3");
probe.loadCustomPhoto({type:"image/png",id:1});probe.loadCustomPhoto({type:"image/png",id:2});const before=imgs.length;readers[0].result="fixture:old";readers[0].onload();ok("stale photo callback ignored",imgs.length===before);
readers[1].result="fixture:new";readers[1].onload();ok("latest photo and crop shown",probe.getChosen()==="custom"&&!n["crop-panel"].hidden);
n["crop-zoom"].value="2";n["crop-zoom"].fire("input");const oldX=probe.getCrop().offsetX;n["crop-preview"].fire("keydown",{key:"ArrowRight",preventDefault(){}});ok("keyboard crop",probe.getCrop().offsetX>oldX);
n["crop-reset"].click();ok("crop reset",probe.getCrop().zoom===1&&probe.getCrop().offsetX===0);
return checks;
}

const paths=["index.html","zha-gan/index.html","assets/portal-catalog.js","assets/andy-library-ui.js","north-pole-post/postcard.js"];
const source=Object.fromEntries(await Promise.all(paths.map(async p=>[p,await fs.readFile(p,'utf8')])));
const checks=await verify(source);
console.log(JSON.stringify({environment:'SIMULATED DOM/CANVAS; not a real browser',passed:checks.length,checks},null,2));
