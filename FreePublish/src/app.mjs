import { t,en } from './contact.mjs';
import {
  PLATFORMS, DEFAULT_PLATFORMS, createPost, ensureVariants, generateVariant,
  emptyState, review, canApprove, approve, isApproved, confirmPublished,
  variantStatus, importState, exportState, auditEvent,
  validPublishUrl, charLength, readyForManualPublish
} from './core.mjs';
import { buildZip, safeFileName } from './zip.mjs';
import { inspectMedia, summarizeMedia } from './media.mjs';
import { exportCalendar } from './calendar.mjs';

const STORE_KEY = 'freepublish.v1';
const workspace = document.getElementById('workspace');
const toastNode = document.getElementById('toast');
const importInput = document.getElementById('import-file');
const views = new Set(['dashboard', 'library', 'review', 'calendar', 'logs', 'about']);
let state = readLocal();
let currentView = 'dashboard';
let selectedId = state.posts[0] ? state.posts[0].id : '';
let selectedPlatform = 'xiaohongshu';
let toastTimer;
let viewAnimation;
const prefersReducedMotion = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches: true };
const mediaFiles = new Map(); // File objects exist only in memory, never saved to localStorage.
const mediaPreviews = new Map(); // Blob URLs revoked on replacement or import.
const mediaChecks = new WeakMap(); // The latest selection belongs to this draft only.
function releasePreview(postId) {
  const url = mediaPreviews.get(postId);
  if (url) URL.revokeObjectURL(url);
  mediaPreviews.delete(postId); mediaFiles.delete(postId);
}

function readLocal() {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (!raw) return emptyState();
    const parsed = JSON.parse(raw);
    return parsed && parsed.version === 1 && Array.isArray(parsed.posts) && Array.isArray(parsed.audit)
      ? parsed : emptyState();
  } catch { return emptyState(); }
}
function persist() {
  try { localStorage.setItem(STORE_KEY, exportState(state)); return true; }
  catch { showToast(t('本地存储空间不足或被浏览器阻止，请先导出备份。','Storage is full or blocked. Export a backup now.')); return false; }
}
function e(value) {
  return String(value == null ? '' : value).replace(/[&<>"']/g, function(c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
  });
}
function showToast(message) {
  toastNode.textContent = message;
  toastNode.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(function() { toastNode.classList.remove('show'); }, 3300);
}
function selectedPost() {
  const post = state.posts.find(function(x) { return x.id === selectedId; });
  return post || state.posts[0] || null;
}
function setView(view) {
  if (!views.has(view)) return;
  const changed = currentView !== view;
  currentView = view;
  document.querySelectorAll('[data-view]').forEach(function(btn) {
    const active = btn.dataset.view === currentView;
    btn.classList.toggle('active', active);
    if (active) btn.setAttribute('aria-current', 'page');
    else btn.removeAttribute('aria-current');
  });
  render(!changed);
  if(changed){
    toastNode.classList.remove('show');
    workspace.focus({preventScroll:true});
    window.scrollTo(0,0);
  }
  // Only navigation receives an entrance cue. Editing and repeated choices do not animate.
  if (changed && !prefersReducedMotion.matches && typeof workspace.animate === 'function') {
    viewAnimation?.cancel();
    viewAnimation = workspace.animate(
      [{ opacity: .76, transform: 'translateY(5px)' }, { opacity: 1, transform: 'translateY(0)' }],
      { duration: 170, easing: 'cubic-bezier(.2, 0, 0, 1)' }
    );
  } else if (changed) {
    viewAnimation?.cancel();
  }
}

function pName(key) {
  return t(PLATFORMS[key]?.name||key,({xiaohongshu:'RedNote',douyin:'Douyin',channels:'WeChat Channels',bilibili:'Bilibili'})[key]||PLATFORMS[key]?.name||key);
}
function titleOf(post){return post.title.trim()||t('未命名内容','Untitled post')}
function prettyTime(s){
  if(!s)return t('未设置','Not set');
  const d=new Date(s);
  return Number.isNaN(d.getTime())?t('时间无效','Invalid date'):d.toLocaleString(t('zh-CN','en-GB'),{hour12:false,month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit'});
}
function header(title,sub,actions=''){
  return `<div class="page-head"><div><h1 class="page-title">${title}</h1>
    <p class="page-desc">${sub}</p></div>${actions?'<div class="page-action">'+actions+'</div>':''}</div>`;
}
function btn(action,label,primary=false,disabled=false){
  return `<button type="button" class="btn${primary?' btn-primary':''}" data-action="${action}"${disabled?' disabled':''}>${label}</button>`;
}
function panel(title,content,extra='',css=''){
  return `<section class="panel ${css}"><div class="panel-head"><h2 class="panel-title">${title}</h2>${extra}</div>${content}</section>`;
}
function empty(title,description,action=''){
  return `<div class="empty"><h3>${title}</h3><p>${description}</p>${action}</div>`;
}
function statusLabel(post,key){
  const status=variantStatus(post,key);
  return t(status,({
    '未准备':'No draft','已发布·人工登记':'Published · manually logged','已发布·有新修改':'Published · edited since',
    '已核对·待手动发布':'Ready to publish manually','已审核·待最终核对':'Approved · final checks due',
    '修改后待复审':'Review changes','待审核':'Awaiting review'
  })[status]||status);
}
function labelForStatus(post,key){
  const style=variantStatus(post,key).includes('修改')?'chip-warn':isApproved(post,key)?'chip-positive':'';
  return `<span class="chip ${style}">${statusLabel(post,key)}</span>`;
}
function allQueues(){
  return state.posts.flatMap(post=>Object.keys(post.variants).filter(key=>Object.hasOwn(PLATFORMS,key)).map(platform=>({post,platform})));
}
function itemButton(post,key,selected=false){
  const main=key?pName(key):prettyTime(post.updatedAt);
  const count=Object.keys(post.variants).length;
  const sub=key?statusLabel(post,key):count+t(' 个平台版本',count===1?' platform draft':' platform drafts');
  return `<button class="${key?'queue-item':'content-card'} ${selected?'selected':''}" data-action="${key?'select-queue':'select-post'}" data-id="${e(post.id)}" data-platform="${key||''}" type="button" ${selected?'aria-current="true"':''}>
    <span class="content-title">${e(titleOf(post))}</span><span class="content-meta">${e(main)} · ${sub}</span></button>`;
}
let startKind='video';
const types=()=>({video:t('视频','Video'),image:t('图文','Images'),text:t('纯文本','Text')});
function renderDashboard(){
  const intro=header(t('从内容到发布','Publishing desk'),t('主稿保存在本机，由你在各平台手动发布。','Keep drafts on this device. Publish each version yourself on the official site.'));
  const queue=allQueues();
  const approved=queue.filter(x=>isApproved(x.post,x.platform));
  const published=queue.filter(x=>x.post.variants[x.platform].publishedUrl);
  const waiting=queue.filter(x=>!isApproved(x.post,x.platform)&&variantStatus(x.post,x.platform)!=='已发布·人工登记');
  const totals=[[t('主稿',state.posts.length===1?'Post':'Posts'),state.posts.length],[t('平台版本',queue.length===1?'Version':'Versions'),queue.length],[t('审核通过','Approved'),approved.length],[t('发布登记',published.length===1?'Link logged':'Links logged'),published.length]];
  const stats=`<div class="totals">${totals.map(([key,n])=>`<div><strong>${n}</strong> ${key}</div>`).join('')}</div>`;
  if(state.posts.length){
    return intro+stats+`<div class="two-panels">${panel(t('待审核','To review'),waiting.slice(0,5).map(x=>itemButton(x.post,x.platform)).join('')||empty(t('没有待审版本','No pending reviews'),t('生成平台版本后，就能在这里逐个检查。','Create platform drafts to check them here.')),btn('go-review',t('审核队列','Review queue')))}
    ${panel(t('最近编辑','Recent drafts'),[...state.posts].sort((a,b)=>new Date(b.updatedAt)-new Date(a.updatedAt)).slice(0,6).map(p=>itemButton(p)).join(''),btn('go-library',t('全部内容','Library')))}</div>`;
  }
  const icons={video:'M2 5H15V19H2ZM15 10L22 6V18L15 14Z',image:'M3 3H21V21H3ZM3 17L9 11L14 16L17 13L21 17M16 7V8',text:'M3 8V4H21V8M12 4V20M7 20H17'};
  return intro+`<section class="starter">
    <div class="start-copy"><h2>${t('创建第一份主稿','Start your first post')}</h2>
    <p>${t('选好类型，填写标题和正文。','Choose a format, then add a title and your draft.')}</p>
    <div class="type-buttons" role="group" aria-label="${t('素材类型','Post format')}">
      ${Object.entries(types()).map(([key,label])=>`<button data-format="${key}" aria-pressed="${key===startKind}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${icons[key]}"/></svg>${label}</button>`).join('')}
    </div>
    <div class="btn-group">${btn('new',t('开始写主稿 →','Open editor →'),true)}${btn('demo',t('载入示例到内容库','Load example into library'))}<a class="btn" href="#example">${t('只看预检示例','Preview sample checks')}</a></div></div>
    <img src="./sheet.svg" width="410" height="310" alt="">
  </section>
  <section class="journey">
    ${[
      [t('生成平台版本','Create versions'),t('为小红书、抖音、视频号和 B 站生成初稿，也可单独添加 Threads 和 X。','Start with RedNote, Douyin, WeChat Channels and Bilibili. Add Threads or X individually.')],
      [t('逐条审核','Review each draft'),t('检查素材授权、AI 标识和推广声明，修改后重新审核。','Check rights, AI labels and ad disclosures. Review again after edits.')],
      [t('人工发布与登记','Publish and log'),t('下载发布包，去官方页面上传。发布成功后，回来填写链接。','Download a package, upload it yourself and log the published link here.')]
    ].map(([title,desc],i)=>`<div><span>0${i+1}</span><h3>${title}</h3><p>${desc}</p></div>`).join('')}
  </section>`+stats;
}
function field(scope,id,key,label,value,kind='text',hint='',placeholder=''){
  const attrs=`id="${id}" data-scope="${scope}" data-field="${key}" placeholder="${placeholder}"`;
  const input=kind==='textarea'?`<textarea class="long" ${attrs}>${e(value)}</textarea>`:`<input type="${kind}" ${attrs} value="${e(value)}">`;
  return `<div class="field"><label for="${id}">${label}</label>${input}${hint?'<span class="field-hint">'+hint+'</span>':''}</div>`;
}
function choice(key,label,post,choices){
  return `<div class="field"><label for="post-${key}">${label}</label><select id="post-${key}" data-scope="post" data-field="${key}">${Object.entries(choices).map(([value,text])=>`<option value="${value}" ${post[key]===value?'selected':''}>${text}</option>`).join('')}</select></div>`;
}
function check(scope,field,source,text){
  return `<label class="checkbox-line"><input type="checkbox" data-scope="${scope}" data-field="${field}" ${source[field]?'checked':''}>${text}</label>`;
}
function updateMediaStatus(post){
  const input = document.getElementById('media-files');
  if (!input || selectedPost() !== post) return;
  const status = document.getElementById('media-status');
  const check = mediaChecks.get(post);
  const busy = !!check && !check.error;
  input.setAttribute('aria-busy', String(busy));
  input.setAttribute('aria-invalid', String(!!check?.error));
  const hint = post.mediaNames.length ? t('。已保留原素材，请重新选择。','. Previous media kept. Choose another file.') :
    t('。请重新选择文件。','. Choose another file.');
  status.textContent = busy ? t('正在本地检查素材…','Checking media on this device…') :
    check?.error ? localizedError(check.error) + hint : '';
  status.classList.toggle('invalid', !!check?.error);
}
function renderMainEditor(p){
  const media=(p.mediaInfo?.length?p.mediaInfo.map(item=>{
    const summary=en?[item.name,(item.bytes/1048576).toFixed(1)+' MB',item.width?item.width+'×'+item.height:'Check dimensions',item.ratio?.split(' ')[0].replace('比例未知','Unknown ratio'),item.duration?item.duration+' s':''].filter(Boolean).join(' · '):summarizeMedia(item);
    return '<div class="media-item">'+e(summary)+'</div>';
  }).join(''):e(p.mediaNames.join(' · ')));
  const rights={unknown:t('尚未确认','Not confirmed'),owned:t('本人原创 / 自有素材','My own work'),licensed:t('已获得授权','Licensed for use')};
  return panel(t('01 · 主稿','01 · Original post'),`<div class="panel-body">
    ${field('post','post-title','title',t('内容标题','Working title'),p.title,'text','',t('给这条内容起个名字','Give this post a name'))}
    ${field('post','post-source','source',t('正文或脚本','Copy or script'),p.source,'textarea','',t('在这里写，或粘贴已有主稿…','Write here or paste an existing draft…'))}
    <div class="form-grid">${choice('kind',t('素材类型','Format'),p,types())}${choice('rights',t('素材权属','Usage rights'),p,rights)}</div>
    ${check('post','aiUsed',p,t('含需声明的 AI 生成或合成内容','Includes AI-generated content that requires disclosure'))}
    ${check('post','commercial',p,t('包含广告、带货或商业推广','Includes ads, sponsored content or sales promotions'))}
    <div class="field media"><strong>${t('本地媒体素材 · 检查画幅与时长','Media · check dimensions and duration')}</strong>
    <label class="media-picker">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 15v5h16v-5M12 15V4M7 9l5-5 5 5"/></svg>
      ${t('选择图片或视频','Choose images or videos')}
      <input id="media-files" type="file" aria-describedby="media-status media-help" accept="image/*,video/*,.mp4,.mov,.webm,.png,.jpg,.jpeg,.webp" multiple>
    </label>
    <span id="media-status" role="status"></span>
    <span class="field-hint" id="media-help">${t('只保存文件名和规格。重新打开页面后，打包前请重新选择原文件。','Only filenames and metadata are saved. Select the files again after reloading to include them in a ZIP.')}</span>
    <div class="media-meta">${media}</div>
    ${p.mediaNames.length&&!mediaFiles.has(p.id)?'<div class="callout warn">'+t('需要重新选择原文件。','Please reselect the original files.')+'</div>':''}
    </div>
    <div class="btn-group">${btn('generate-all',t('生成四个平台初稿','Create 4 drafts'),true)}${btn('save',t('保存修改','Save'))}<button class="btn btn-danger" data-action="delete">${t('删除内容','Delete post')}</button></div>
  </div>`,`<span class="panel-subtitle">${t('本地编辑','Local editor')}</span>`);
}
function titleLabel(v){
  const limit=PLATFORMS[selectedPlatform].titleLimit;
  return t('平台标题','Post title')+(limit?' · '+charLength(v.title)+' / '+limit:'');
}
function renderVariantEditor(p){
  const v=p.variants[selectedPlatform];
  const tabs=`<div class="platform-tabs">${Object.keys(PLATFORMS).map(key=>`<button type="button" class="platform-tab ${key===selectedPlatform?'selected':''}" data-action="choose-platform" data-platform="${key}" aria-pressed="${key===selectedPlatform}">${pName(key)}${p.variants[key]?'':' ＋'}</button>`).join('')}</div>`;
  if(!v)return panel(t('02 · 平台版本','02 · Versions'),`<div class="panel-body">${tabs}${empty(t('还没有这个平台的初稿','No draft for this platform'),t('先填写主稿，也可以只为一个平台创建版本。','Fill in your original post, then create just this version if you like.'),btn('add-platform',t('创建','Create ')+pName(selectedPlatform)+t('版本',' draft'),true))}</div>`);
  const url=mediaPreviews.get(p.id);
  const preview=url?(p.mediaInfo?.[0]?.type==='video'?`<video controls preload="metadata" playsinline src="${e(url)}"></video>`:`<img alt="${t('本地图片预览','Local image preview')}" src="${e(url)}">`):p.mediaNames.length?e(p.mediaNames.join(' · '))+t('（需重新选择文件）',' (select files again)'):t('媒体需在官方页面手动上传','Attach media on the official site');
  return panel(t('02 · 平台版本','02 · Versions'),`<div class="panel-body">
    ${tabs}<hr>
    ${field('variant','variant-title','title',titleLabel(v),v.title,'text',t('字数为本地预检值，实际限制请查看平台。','Character limits are local estimates. Check the official editor.'))}
    ${field('variant','variant-body','body',t('平台正文','Post body'),v.body,'textarea')}
    ${field('variant','variant-tags','tags',t('话题标签','Hashtags'),v.tags)}
    ${field('variant','variant-account','accountLabel',t('目标账号昵称','Target account nickname'),v.accountLabel,'text',t('请勿填写密码。修改账号后需要重新审核。','Never enter a password. Account changes require another review.'))}
    ${field('variant','variant-plan','plannedAt',t('计划发布时间','Planned time'),v.plannedAt,'datetime-local',t('仅作本地提醒。定时发布请到平台设置。','Local reminder only. Schedule the post on the platform itself.'))}
    ${check('variant','aiLabel',v,t('已核实该平台的 AI 标注要求','I checked the AI labeling requirements for this platform.'))}
    ${check('variant','commercialLabel',v,t('已核实该平台的广告声明要求','I checked advertising disclosure requirements.'))}
    <hr><div class="preview-wrap"><div class="preview-phone">
      <div class="preview-top">${pName(selectedPlatform)} · ${t('模拟预览','Approximate preview')}</div>
      <div class="preview-media">${preview}</div><div class="preview-copy"><b>${e(v.title)}</b><p>${e(v.body)}</p><span>${e(v.tags)}</span></div>
    </div></div>
    <div class="btn-group">${btn('go-review',t('进入审核 →','Review draft →'),true)}${btn('save',t('保存版本','Save version'))}</div>
    <p class="fine-print">${t('修改内容会使原审批失效。标注仍需在平台上设置。','Edits invalidate prior approval. Apply labels on the platform itself.')}</p>
    </div>`,labelForStatus(p,selectedPlatform));
}
function renderLibrary(){
  const p=selectedPost();
  if(p)selectedId=p.id;
  return header(t('内容库','Library'),t('先写主稿，再为各平台单独修改。生成初稿时，已有版本保持原样。','Write once and edit each version separately. Creating drafts leaves existing versions intact.'))+
    `<div class="editor-layout">${panel(t('所有内容','All posts'),state.posts.map(post=>itemButton(post,null,post===p)).join(''),btn('new',t('＋ 新建','+ New')),'list-panel')}
    <div class="stack">${p?renderMainEditor(p)+renderVariantEditor(p):empty(t('还没有内容','No posts yet'),t('写一篇图文或准备视频脚本。','Start with copy or a video script.'),btn('new',t('开始创作','Start writing'),true))}</div></div>`;
}
function issueText(issue,platform){
  if(!en)return issue.message;
  const messages={
    'not-ready':'Create a draft for this platform.',
    'title-missing':'Enter a platform title.',
    'body-missing':'Enter a post body.',
    rights:'Confirm that you own the material or have permission to use it.',
    'ai-label':'Check the platform’s AI disclosure rules for this content.',
    'commercial-label':'Confirm the advertising disclosure for this promotion.',
    'title-too-long':'The title exceeds the local '+PLATFORMS[platform].titleLimit+' character limit for '+pName(platform)+'. Check the official editor.',
    'off-platform':'Review possible off-platform contact or transaction requests against promotion rules.',
    'absolute-claim':'Check absolute claims or guarantees in context.',
    'regulated-claim':'Verify evidence, qualifications and rules for health, financial or employment claims.',
    'media-missing':'No video file recorded. Check your media before publishing.',
    'low-resolution':issue.message.slice(3).split(' 的短边')[0]+': the shorter side is below 640 px. Check resolution requirements.',
    'long-video':issue.message.slice(3).split(' 超过')[0]+': longer than 15 minutes. Check duration limits.',
    'invalid-date':'Invalid planned time.',
    'past-date':'The planned time has passed. Plans are local reminders only.',
    'same-content':'The same text appears on multiple platforms. Consider adapting the opening for each audience.',
    'duplicate-post':'This text already exists in the library. Check for a duplicate post.',
    'external-link':'External links may be restricted by the platform.'
  };
  return messages[issue.code]||issue.message;
}
function renderReviewDetail(post,key){
  const v=post.variants[key],approved=isApproved(post,key),ready=readyForManualPublish(post,key);
  const issues=review(post,key,state.posts),blockers=issues.filter(i=>i.severity==='block').length;
  const warnings=issues.length-blockers;
  const receipt=v.publishedUrl&&validPublishUrl(key,v.publishedUrl)?`<a href="${e(v.publishedUrl)}" target="_blank" rel="noopener noreferrer" class="text-link">${t('查看已登记链接 ↗','View logged link ↗')}</a>`:'';
  const report=issues.map(i=>`<div class="issue ${i.severity}"><b>${i.severity==='block'?'×':'!'}</b><span>${e(issueText(i,key))}</span></div>`).join('')||
    `<div class="issue good">✓ ${t('本地规则未发现问题，仍需人工核实事实、授权与平台要求。','Local checks passed. Verify facts, rights and platform rules yourself.')}</div>`;
  const reviewPanel=panel(t('发布前审查 · ','Review · ')+pName(key),`<div class="panel-body">
    <strong>${e(v.title||titleOf(post))}</strong>
    <div class="summary-tags"><span class="chip">${blockers+t(' 个阻断项',' blocking')}</span>
      <span class="chip">${warnings+t(' 个需人工判断项',' to check')}</span><span class="chip">${types()[post.kind]}</span></div>
    <details class="proof"><summary>${t('核对正文和话题','Check copy and hashtags')}</summary><p>${e(v.body)}</p><p>${e(v.tags)}</p></details>
    <div class="issue-list">${report}</div>
    ${warnings?check('variant','warningAcknowledged',v,t('已核实上述提示的语境、事实、素材与平台规则，接受剩余风险。','I checked the context, facts, assets and platform rules for each warning and accept the remaining risks.')):''}
    <div class="btn-group">${btn('approve',t('人工审核通过','Approve draft'),true,!canApprove(post,key,state.posts))}${btn('edit-selected',t('返回编辑','Edit draft'))}</div>
    <p class="fine-print">${t('审批只记录你的判断。标题、正文、素材声明或计划变更后，必须重新审批。','Approval records your decision locally. Changes to titles, copy, disclosures or timing require a new review.')}</p>
    </div>`,labelForStatus(post,key));
  const checks=[
    ['account',t('已在官方页面核对账号','I verified the signed-in account')+(v.accountLabel?' ('+e(v.accountLabel)+')':'')],
    ['media',t('已核对素材、封面、字幕、音频与授权','I checked media, cover, captions, audio and rights.')],
    ['disclosures',t('已核对 AI、广告、原创等必要标识','I checked AI, ad and original work disclosures.')],
    ['visibility',t('已核对可见范围、定时与最终预览','I checked visibility, timing and the final preview.')]
  ];
  const handoff=panel(t('人工发布','Manual publishing'),`<div class="panel-body">
    <div class="callout ${approved?'':'warn'}">${approved?t('审核已通过。逐项核对后，可打开官方页面，亲自上传并提交。','Approved. Finish the checks, then upload and publish on the official site.'):t('请先完成审核。每次修改后都需要重新确认。','Review this draft before proceeding. Changes require fresh approval.')}</div>
    ${approved?`<div class="final-checks"><strong id="check-progress">${checkProgress(v)}</strong>${checks.map(([k,text])=>check('publish-check',k,v.publishChecks||{},text)).join('')}</div>`:''}
    <div class="review-actions">
      ${btn('copy-title',t('复制标题','Copy title'),false,!approved)}
      ${btn('copy-body',t('复制正文和话题','Copy body and tags'),false,!approved)}
      ${btn('download-package',t('下载发布说明','Save instructions'),false,!approved)}
      ${btn('download-package-zip',t('打包 ZIP（含已选素材）','ZIP with selected files'),false,!approved)}
      ${btn('open-platform',t('打开官方创作中心 ↗','Open creator site ↗'),true,!ready)}
    </div>
    <div id="manual-copy" hidden><div class="field">
      <label for="copy-value">${t('自动复制失败，请手动复制选中的文字。','Copy failed. Copy the selected text manually.')}</label>
      <textarea id="copy-value" rows="4" readonly></textarea>
    </div></div>
    <div class="receipt"><div class="field">
      <label for="receipt-url">${t('发布后回填作品链接','Add the published link')}</label>
      <input type="url" id="receipt-url" placeholder="https://…" aria-describedby="receipt-hint">
      <span class="field-hint" id="receipt-hint">${t('只检查域名。请自行核实作品是否已公开。','Only the domain is checked. Verify that your post is public.')}</span>
    </div><div class="btn-group">${btn('confirm-published',t('我已发布，登记链接','I published this. Log link'),true,!ready)}${receipt}</div></div>
  </div>`);
  return '<div class="stack">'+reviewPanel+handoff+'</div>';
}
function checkProgress(v){return t('最终核对','Final checks')+' · '+Object.values(v.publishChecks||{}).filter(Boolean).length+' / 4'}
function renderReview(){
  const queues=allQueues(),p=selectedPost();
  const active=queues.find(x=>x.post===p&&x.platform===selectedPlatform)||queues[0];
  const top=header(t('审核与发布','Review and publish'),t('逐个平台检查。预检仅提供线索，发布由你在官方页面完成。','Check each version. Local checks are advisory. Publish manually on the official site.'));
  if(!active)return top+empty(t('还没有平台版本','No versions to review'),t('先到内容库生成平台初稿。','Create platform drafts in your library.'),btn('go-library',t('前往内容库','Go to library'),true));
  selectedId=active.post.id;selectedPlatform=active.platform;
  return top+`<div class="review-grid">
    ${panel(t('发布队列','Review queue'),queues.map(x=>itemButton(x.post,x.platform,x===active)).join(''),'<span>'+queues.length+'</span>','list-panel')}
    ${renderReviewDetail(active.post,active.platform)}</div>`;
}
function renderCalendar(){
  const planned=allQueues().filter(x=>x.post.variants[x.platform].plannedAt)
    .sort((a,b)=>new Date(a.post.variants[a.platform].plannedAt)-new Date(b.post.variants[b.platform].plannedAt));
  return header(t('发布计划','Calendar'),t('这里只保存本地提醒。请在官方页面亲自设置定时发布。','Plans are local reminders. Set up scheduled publishing on each platform.'),btn('export-ics',t('导出提醒 .ics','Export reminders .ics'),true))+
    (planned.length?panel(t('计划中的发布','Planned posts'),planned.map(({post,platform})=>`<button class="schedule" data-action="select-queue" data-id="${e(post.id)}" data-platform="${platform}"><time>${prettyTime(post.variants[platform].plannedAt)}</time><b>${e(titleOf(post))}</b><span>${pName(platform)}</span>${labelForStatus(post,platform)}</button>`).join('')):
      empty(t('暂无排期','Nothing planned'),t('在平台版本中填写计划发布时间。','Add a planned time to a platform draft.'),btn('go-library',t('前往内容库','Go to library'))));
}
function renderLogs(){
  const rows=state.audit.slice(0,100).map(x=>`<div class="event"><time>${e(prettyTime(x.at))}</time><b>${e(x.type)}</b><span>${e(x.label)}<small>${e(x.detail||'')}</small></span></div>`).join('');
  return header(t('操作记录','Activity'),t('显示最近 100 次操作，本地最多保留 3000 条。记录可以被清理或修改。','Latest 100 events, with up to 3,000 kept locally. These records can be altered or cleared.'))+
    (rows?panel(t('最近操作','Recent activity'),rows):empty(t('还没有操作记录','No activity yet'),t('新建、审核和登记结果后，会在这里留下记录。','Creating drafts, approving versions and logging links appear here.')));
}
function renderAbout(){
  const notes=[
    [t('人工发布','You publish'),t('FreePublish 不接管账号、不读取 Cookie，不自动提交、点赞或私信。排期只作提醒。请亲自登录官方页面，设置可见性和定时，再决定是否发布。','FreePublish never controls accounts, reads cookies, posts, likes or sends messages. Plans are reminders. Sign in on the official site and check visibility and timing yourself.')],
    [t('预检范围','Local checks'),t('初稿按本地规则提取标题、正文与话题。检查项目包括权属、AI 与广告标识、长度、部分中文风险词和重复内容。请自行核实事实与授权，平台保留最终审核权。','Local rules derive titles, copy and tags. Checks cover rights, AI and ad labels, length, selected Chinese phrases and duplicate copy. Verify claims and permissions. Platforms make their own decisions.')],
    [t('浏览器存储','Browser storage'),t('主稿、平台版本、文件名、规格和记录保存在此浏览器。真实媒体文件只在本次页面停留期间可用，关闭后需重新选择。请定期导出 JSON 备份。','This browser stores posts, versions, file names, metadata and activity. Reselect media after reloading. Export JSON backups regularly.')],
    [t('备份与恢复','Restoring backups'),t('导入会替换当前内容库，旧审批、发布标记和历史操作记录不会恢复。请先导出旧库。恢复后需重新审核，发布链接只校验域名。','Import replaces this library. Prior approvals, publication markers and audit history are not restored. Back up first and review again. Only the domain of a link is validated.')]
  ];
  return header(t('安全原则与使用说明','Safety and usage'),t('内容在本机整理，每一步都由你确认。','Prepare content on this device and make each decision yourself.'))+
    '<div class="two-panels">'+notes.map(([title,copy])=>panel(title,'<div class="panel-body">'+copy+'</div>')).join('')+'</div>';
}


function render(preserveFocus = true) {
  // Native checkbox/select focus survives an update even when the parent view is rebuilt.
  // Do not interrupt a user editing a field by unexpectedly moving focus or scroll.
  const active = preserveFocus && workspace.contains(document.activeElement) ? document.activeElement : null;
  const fieldScope = active?.dataset?.scope;
  const fieldName = active?.dataset?.field;
  const focusSelector = fieldScope && fieldName ? '[data-scope="' + fieldScope + '"][data-field="' + fieldName + '"]' : null;
  const renderers = { dashboard: renderDashboard, library: renderLibrary, review: renderReview, calendar: renderCalendar, logs: renderLogs, about: renderAbout };
  const receipt = document.getElementById('receipt-url');
  const retain = receipt && workspace.dataset.post === selectedId && workspace.dataset.platform === selectedPlatform;
  workspace.innerHTML = renderers[currentView]();
  workspace.dataset.post = selectedId;
  workspace.dataset.platform = selectedPlatform;
  if (currentView === 'library') updateMediaStatus(selectedPost());
  const next = document.getElementById('receipt-url');
  if(retain && next) next.value=receipt.value;
  document.getElementById('where').textContent = document.querySelector('[data-view="'+currentView+'"] span').textContent;
  if (focusSelector) workspace.querySelector(focusSelector)?.focus({ preventScroll: true });
  if (active?.id === 'media-files') document.getElementById('media-files')?.focus({ preventScroll: true });
}
function touch(post, contentChanged = true) {
  if (contentChanged) post.revision = (post.revision || 0) + 1;
  post.updatedAt = new Date().toISOString();
  return persist();
}
function requirePost() {
  const post = selectedPost();
  if (!post) throw new Error(t('请先创建内容。','Create a post first.'));
  return post;
}
function requireApproved(post, platform) {
  if (!isApproved(post, platform)) throw new Error(t('版本尚未获有效的人工审核，请先审核。','Review and approve this draft first.'));
}
function download(name, text, type) {
  return downloadBlob(name, new Blob([text], { type: type || 'text/plain;charset=utf-8' }));
}
function downloadBlob(name, blob) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = name;
  anchor.rel = 'noopener';
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(function() { URL.revokeObjectURL(url); }, 2000);
}
async function copyText(value) {
  const trigger = document.activeElement;
  const fallback = document.getElementById('manual-copy');
  const field = document.getElementById('copy-value');
  function selectCopy() {
    field.value = value;
    fallback.hidden = false;
    field.focus();
    field.select();
  }
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(value);
    } else {
      selectCopy();
      if (!document.execCommand('copy')) throw new Error(t('复制失败','Copy failed'));
      trigger.focus();
    }
    if (!fallback.isConnected) return;
    fallback.hidden = true;
    field.value = '';
    showToast(t('已复制到剪贴板。请在官方平台亲自检查并粘贴。','Copied. Check the post before pasting it on the official site.'));
  } catch {
    if (!fallback.isConnected) return;
    toastNode.classList.remove('show');
    selectCopy();
    fallback.scrollIntoView({ block: 'center' });
  }
}
function packageText(post, platform) {
  const v = post.variants[platform];
  return [
    t('FreePublish · 人工发布说明（不是平台上传结果）','FreePublish · Manual publishing instructions'),
    t('内容：','Post · ') + titleOf(post),
    t('平台：','Platform · ') + pName(platform),
    t('审核时间：','Approved · ') + v.approvedAt,
    t('计划时间：','Planned · ') + (v.plannedAt || t('未设置，平台定时需手动设置','Not set. Schedule it yourself on the platform.')),
    t('目标账号备注：','Account · ') + (v.accountLabel || t('未填写','Not entered')),
    t('本地素材文件名：','Local files · ') + (post.mediaNames.join(', ') || t('未登记','None')),
    t('平台标题：','Post title'), v.title, t('平台正文：','Post body'), v.body,
    t('话题：','Tags'), v.tags, '',
    t('发布前人工核对：','Manual checklist'),
    t('□ 当前登录的真实平台账号','□ Signed-in account'),
    t('□ 视频/图片与封面、字幕、音频均正确','□ Media, cover, captions and audio'),
    t('□ 素材权利和授权证明','□ Rights and licenses'),
    t('□ AI 生成内容及商业推广声明','□ AI and commercial disclosures'),
    t('□ 可见范围、原创声明及计划发布时间','□ Visibility, originality and timing'),
    t('□ 点击官方平台的发布按钮后，回填作品链接','□ Publish on the official site and record the link'),
    '',
    t('官方入口：','Official site · ') + PLATFORMS[platform].url,
    t('注意：此文件不构成自动发布、平台许可或平台审核结果。','Publish manually. This file does not indicate platform approval.')
  ].join('\n');
}
function demo() {
  const post = createPost();
  post.title = t('如何用开源工具做好内容生产','Creating content with open tools');
  post.source = t('这是一条演示文案，用来体验 FreePublish 的安全发布工作流。\n\n先准备内容，再针对不同平台重写开头、封面与表达，完成预检后由本人在官方创作中心发布。','Try the FreePublish workflow with this sample.\n\nStart with a draft. Tailor the opening, cover and wording to each audience. Review the results and publish manually on official sites.');
  post.kind = 'text';
  post.rights = 'unknown'; // example must not be pre-approved
  ensureVariants(post);
  state.posts.unshift(post);
  selectedId = post.id;
  auditEvent(state, t('创建示例','Sample created'), post.title, t('演示数据；不是实际已发布作品。','Local example only.'));
  persist(); setView('library'); showToast(t('已创建示例。请核对权属，并自行编辑平台版本。','Sample created. Check usage rights and edit each version.'));
}
function checkOriginal(post) {
  if (post.title.trim() && post.source.trim()) return true;
  const titleMissing = !post.title.trim();
  const selector = titleMissing ? '#post-title' : '#post-source';
  const field = workspace.querySelector(selector);
  if (!field.hasAttribute('aria-invalid')) {
    const error = document.createElement('span');
    error.id = field.id + '-error';
    error.className = 'invalid';
    error.textContent = titleMissing ? t('请先填写内容标题。','Enter a working title first.') :
      t('请填写正文或脚本。','Add your copy or script.');
    field.after(error);
    field.setAttribute('aria-invalid', 'true');
    field.setAttribute('aria-describedby', error.id);
  }
  focusEditor(selector);
  return false;
}
async function action(name, dataset) {
  const post = selectedPost();
  if (name === 'new') {
    const item = createPost();
    item.kind = startKind;
    state.posts.unshift(item); selectedId = item.id; selectedPlatform = 'xiaohongshu';
    auditEvent(state, t('新建内容','New post'), t('新增空白素材卡','Empty draft created'));
    persist(); setView('library'); focusEditor('#post-title'); return;
  }
  if (name === 'demo') { demo(); return; }
  if (name === 'backup') {
    download('FreePublish-backup-' + new Date().toISOString().slice(0, 10) + '.json', exportState(state), 'application/json;charset=utf-8');
    auditEvent(state, t('导出备份','Exported backup'), t('JSON 内容库备份','JSON library backup')); persist();
    showToast(t('已下载本地 JSON 备份。','Local JSON backup downloaded.')); return;
  }
  if (name === 'import') { importInput.click(); return; }
  if (name === 'go-library') { setView('library'); return; }
  if (name === 'go-review') { setView('review'); focusEditor('.review-grid .stack h2'); return; }
  if (name === 'select-post') {
    selectedId = dataset.id; selectedPlatform = 'xiaohongshu'; setView('library'); focusEditor('#post-title'); return;
  }
  if (name === 'choose-platform') {
    selectedPlatform = dataset.platform; render();
    workspace.querySelector('.platform-tab.selected')?.focus({preventScroll:true}); return;
  }
  if (name === 'select-queue') {
    selectedId = dataset.id; selectedPlatform = dataset.platform; setView('review'); focusEditor('.review-grid .stack h2'); return;
  }
  if (name === 'edit-selected') { setView('library'); focusEditor('#variant-title'); return; }
  if (name === 'delete') {
    const item = requirePost();
    if (!confirm(t('确定删除「','Delete “') + titleOf(item) + t('」及所有平台版本？此操作不能撤销，请先导出备份。','” and all versions? This cannot be undone. Export a backup first.'))) return;
    releasePreview(item.id);
    state.posts = state.posts.filter(function(x) { return x.id !== item.id; });
    auditEvent(state, t('删除内容','Deleted post'), titleOf(item));
    selectedId = state.posts[0] ? state.posts[0].id : '';
    persist(); render(); showToast(t('内容已从本机库中删除。','Post removed from this browser.')); return;
  }
  if (name === 'generate-all') {
    const item = requirePost();
    if (!checkOriginal(item)) return;
    const count = ensureVariants(item, DEFAULT_PLATFORMS);
    auditEvent(state, t('生成平台版本','Created versions'), titleOf(item), t('创建 ','Created ') + count + t(' 个新版本；现有版本不会被覆盖。',' new drafts. Existing versions were preserved.'));
    if(!item.variants[selectedPlatform])selectedPlatform=DEFAULT_PLATFORMS[0];
    if (count) touch(item); else persist();
    render(); focusEditor('#variant-title'); showToast(count ? t('已创建 ','Created ') + count + t(' 个平台初稿，请分别审核修改。',' drafts. Review each version.') : t('四大平台版本已存在，没有覆盖手工修改。','All four drafts already exist. Your edits were kept.')); return;
  }
  if (name === 'add-platform') {
    const item = requirePost();
    if (!checkOriginal(item)) return;
    if (!item.variants[selectedPlatform]) item.variants[selectedPlatform] = generateVariant(item, selectedPlatform);
    auditEvent(state, t('新增平台版本','Added version'), titleOf(item), pName(selectedPlatform));
    touch(item); render(); focusEditor('#variant-title'); return;
  }
  if (name === 'save') {
    const item = requirePost();
    auditEvent(state, t('人工保存','Manual save'), titleOf(item), t('保存当前内容与平台版本。','Saved original and platform drafts.'));
    if (touch(item, false)) showToast(t('已保存在当前浏览器。','Saved in this browser.'));
    return;
  }
  if (name === 'approve') {
    const item = requirePost();
    approve(item, selectedPlatform, state.posts,t('人工审核','Manual review'));
    auditEvent(state, t('人工审核通过','Approved'), titleOf(item), pName(selectedPlatform));
    persist(); render(); focusEditor('input[data-scope="publish-check"]'); showToast(t('审核完成。后续任何内容修改都会让审核失效。','Approved. Further changes will require a new review.')); return;
  }
  if (name === 'copy-title' || name === 'copy-body') {
    const item = requirePost();
    requireApproved(item, selectedPlatform);
    const v = item.variants[selectedPlatform];
    await copyText(name === 'copy-title' ? v.title : v.body + (v.tags && !v.body.includes(v.tags) ? '\n\n' + v.tags : ''));
    return;
  }
  if (name === 'download-package') {
    const item = requirePost(); requireApproved(item, selectedPlatform);
    download('FreePublish-' + selectedPlatform + '-' + item.id.slice(0, 8) + '.txt', packageText(item, selectedPlatform));
    showToast(t('发布说明已下载，媒体文件仍需手动选择。','Instructions downloaded. Select media manually.')); return;
  }
  if (name === 'export-ics') {
    const result = exportCalendar(state.posts, PLATFORMS, en);
    if (!result.count) throw new Error(t('请先在内容库为平台版本设置计划发布时间。','Set a planned time on a platform draft first.'));
    download(t('FreePublish-发布提醒.ics','FreePublish-reminders.ics'), result.contents, 'text/calendar;charset=utf-8');
    showToast(t('已导出 ','Exported ') + result.count + t(' 个日历提醒；日历不会替你发帖。',result.count===1?' calendar reminder. Publish manually.':' calendar reminders. Publish manually.')); return;
  }
  if (name === 'download-package-zip') {
    const item = requirePost(); requireApproved(item, selectedPlatform);
    const files = mediaFiles.get(item.id) || [];
    if (item.mediaNames.length && !files.length) throw new Error(t('请先在内容库重新选择本地素材，才能打包真实媒体文件。','Reselect your media in the library before creating a ZIP.'));
    const entries = [
      { name: t('发布说明.txt','instructions.txt'), data: packageText(item, selectedPlatform) },
      { name: t('标题.txt','title.txt'), data: item.variants[selectedPlatform].title },
      { name: t('正文.txt','body.txt'), data: item.variants[selectedPlatform].body }
    ];
    for (let i = 0; i < files.length; i++) entries.push({ name: t('素材-','media-') + (i + 1) + '-' + safeFileName(files[i].name), data: files[i] });
    const zipBlob = await buildZip(entries);
    downloadBlob('FreePublish-' + selectedPlatform + '-' + item.id.slice(0,8) + '.zip', zipBlob);
    auditEvent(state, t('导出本地发布包','Exported package'), titleOf(item), pName(selectedPlatform) + ' · ' + files.length + t(' 个媒体文件（未上传）',' local media files'));
    persist(); showToast(t('已在本地生成 ZIP。仍须人工在平台上传和发布。','ZIP created locally. Upload and publish it yourself.')); return;
  }
  if (name === 'open-platform') {
    const item = requirePost();
    if (!readyForManualPublish(item, selectedPlatform)) throw new Error(t('请先完成四项最终发布前核对。','Complete the four final checks first.'));
    window.open(PLATFORMS[selectedPlatform].url, '_blank', 'noopener,noreferrer');
    auditEvent(state, t('打开官方入口','Opened creator site'), titleOf(item), pName(selectedPlatform) + t(' · 不自动提交',' · manual submission'));
    persist(); showToast(t('已请求打开官方创作页面，最终发布需本人完成。','Creator site requested. Publish there yourself.')); return;
  }
  if (name === 'confirm-published') {
    const item = requirePost();
    const receipt = document.getElementById('receipt-url');
    confirmPublished(item, selectedPlatform, receipt ? receipt.value : '');
    auditEvent(state, t('人工登记发布','Logged link'), titleOf(item), pName(selectedPlatform) + t(' · 用户填写作品链接，平台状态未经独立验证',' · user-provided link, unverified'));
    persist(); render(); showToast(t('已记录用户提供的作品链接（未向平台验证）。','Link saved. Publication has not been independently verified.')); return;
  }
}
document.addEventListener('click', function(event) {
  const format=event.target.closest('[data-format]');
  if(format){
    startKind=format.dataset.format;
    workspace.querySelectorAll('[data-format]').forEach(b=>b.setAttribute('aria-pressed',b===format));
    return;
  }
  const viewButton = event.target.closest('[data-view]');
  if (viewButton) { setView(viewButton.dataset.view); return; }
  const button = event.target.closest('[data-action]');
  if (!button || button.disabled) return;
  // Call synchronously inside the user gesture: window.open would otherwise be popup-blocked.
  action(button.dataset.action, button.dataset)
    .catch(function(error) { showToast(error && error.message ? localizedError(error.message) : t('操作失败，请检查内容。','Action failed. Check your draft.')); });
});
document.addEventListener('input', function(event) {
  const input = event.target;
  if (!input.dataset || !input.dataset.field || !input.dataset.scope || input.type === 'checkbox') return;
  const post = selectedPost();
  if (!post) return;
  const obj = input.dataset.scope === 'post' ? post : post.variants[selectedPlatform];
  if (!obj) return;
  obj[input.dataset.field] = input.value;
  if (input.getAttribute('aria-invalid') === 'true' && input.value.trim()) {
    document.getElementById(input.id + '-error')?.remove();
    input.removeAttribute('aria-invalid');
    input.removeAttribute('aria-describedby');
  }
  touch(post);
  if(input.dataset.scope==='variant'){
    const preview={'variant-title':'b','variant-body':'p','variant-tags':'span'}[input.id];
    if(preview)workspace.querySelector('.preview-copy '+preview).textContent=input.value;
    if(input.id==='variant-title')input.closest('.field').querySelector('label').textContent=titleLabel(obj);
  }
  if(input.id==='post-title')workspace.querySelector('.content-card.selected .content-title').textContent=titleOf(post);
  const badge=workspace.querySelector('.stack .panel-head .chip');
  if(badge)badge.outerHTML=labelForStatus(post,selectedPlatform);
});
document.addEventListener('change', function(event) {
  const input = event.target;
  if (!input.dataset || !input.dataset.field || !input.dataset.scope) {
    if (input.id === 'media-files') {
      const post = selectedPost();
      if (!post) return;
      const files = Array.from(input.files || []).slice(0, 30);
      if (!files.length) return;
      input.value = '';
      toastNode.classList.remove('show');
      const check = {};
      mediaChecks.set(post, check);
      updateMediaStatus(post);
      const current = () => mediaChecks.get(post) === check && state.posts.includes(post);
      Promise.all(files.map(inspectMedia)).then(function(infos) {
        if (!current()) return;
        releasePreview(post.id);
        mediaFiles.set(post.id, files);
        mediaPreviews.set(post.id, URL.createObjectURL(files[0]));
        post.mediaNames = files.map(function(file) { return file.name; });
        post.mediaInfo = infos;
        auditEvent(state, t('本地素材检测','Checked local media'), titleOf(post), infos.length + t(' 个文件，未上传服务器',' files read locally'));
        const saved = touch(post);
        mediaChecks.delete(post);
        if (selectedPost() !== post) return;
        render();
        if (saved) showToast(t('素材规格已在本地读取。刷新页面后需重新选择原文件。','Media checked. Select the files again after a reload.'));
      }).catch(function(error) {
        if (!current()) return;
        check.error = error.message || t('读取素材失败','Media could not be read');
        updateMediaStatus(post);
        if (selectedPost() === post && currentView !== 'library') showToast(localizedError(check.error));
      });
    }
    return;
  }
  // Text fields were already saved by the input event. A blur/change event must
  // not re-render the editor: replacing a focused textarea can discard typed text.
  if (input.type !== 'checkbox' && input.tagName !== 'SELECT' && input.type !== 'datetime-local') return;
  const post = selectedPost();
  if (!post) return;
  if (input.dataset.scope === 'publish-check') {
    if (!isApproved(post, selectedPlatform)) return;
    const v = post.variants[selectedPlatform];
    v.publishChecks ||= { account:false, media:false, disclosures:false, visibility:false };
    if (['account','media','disclosures','visibility'].includes(input.dataset.field)) v.publishChecks[input.dataset.field] = input.checked;
    persist();
    // Do not rebuild the whole review form on every checkbox: preserve focus,
    // scroll position, and the user's partially entered published URL.
    document.getElementById('check-progress').textContent=checkProgress(v);
    const ready = readyForManualPublish(post, selectedPlatform);
    workspace.querySelectorAll('[data-action="open-platform"], [data-action="confirm-published"]').forEach(function(button) {
      button.disabled = !ready;
    });
    return;
  }
  const obj = input.dataset.scope === 'post' ? post : post.variants[selectedPlatform];
  if (!obj) return;
  obj[input.dataset.field] = input.type === 'checkbox' ? input.checked : input.value;
  touch(post); render();
});
importInput.addEventListener('change', async function() {
  const file = importInput.files && importInput.files[0];
  importInput.value = '';
  if (!file) return;
  if (file.size > 2 * 1024 * 1024) { showToast(t('备份超过 2 MiB，请拆分后导入。','Backup exceeds 2 MiB. Split the file before importing.')); return; }
  try {
    const incoming = importState(JSON.parse(await file.text()));
    if (!confirm(t('导入将替换此浏览器中的整个内容库，同时清空导入数据的审批/发布状态。确定吗？请先导出旧库备份。','Replace this library? Prior approvals, publication markers and activity will be cleared. Back up first.'))) return;
    for (const id of mediaPreviews.keys()) releasePreview(id);
    state = incoming;
    selectedId = state.posts[0] ? state.posts[0].id : '';
    selectedPlatform = 'xiaohongshu';
    auditEvent(state, t('导入备份','Imported backup'), t('已导入 ','Imported ') + state.posts.length + t(' 条内容',' posts'), t('为安全起见，导入版本需重新审批','Imported versions need a new review.'));
    persist(); setView('library'); showToast(t('导入完成。请重新检查内容并完成审核。','Imported. Review the restored versions before publishing.'));
  } catch (error) { showToast(localizedError(error.message) || t('导入失败，备份格式不正确。','Invalid backup format.')); }
});
document.addEventListener('keydown', function(event) {
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 's') {
    event.preventDefault();
    const post = selectedPost();
    if (post && touch(post, false)) showToast(t('本地已保存。','Saved locally.'));
  }
});
function focusEditor(selector){
  const element=workspace.querySelector(selector);
  if(!element)return;
  if(element.tagName==='H2')element.tabIndex=-1;
  element.focus({preventScroll:true});
  element.scrollIntoView({block:'center'});
}
document.addEventListener('localechange',()=>{
  toastNode.classList.remove('show');
  render(false);
});
// An isolated example uses the editor's rules without touching the active library.
const sampleButton = document.getElementById('check-sample');
const sampleResult = document.getElementById('sample-result');
function checkSample() {
  const sample = createPost('sample-walk');
  sample.title = t('周末散步', 'Weekend walk');
  sample.source = t('沿河走一圈。', 'A walk along the river.');
  const count = ensureVariants(sample);
  const blocked = Object.keys(sample.variants).filter(platform =>
    review(sample, platform).some(issue => issue.code === 'rights' && issue.severity === 'block')
  );
  sampleResult.textContent = t(
    '生成 ' + count + ' 份初稿，' + blocked.length + ' 份因权属待确认而无法通过审核。内容库没有新增稿件。',
    count + ' drafts generated. ' + blocked.length + ' blocked by unconfirmed rights. Your library has no new posts.'
  );
}
if (sampleButton && sampleResult) {
  sampleButton.hidden = false;
  sampleButton.addEventListener('click', checkSample);
  document.addEventListener('localechange', () => {
    if (sampleResult.textContent) checkSample();
  });
}

setView('dashboard');
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
  navigator.serviceWorker.register('./sw.js').catch(function() { /* offline support is optional */ });
}

function localizedError(message){
  if(!en || !message)return message;
  const errors={
    '请填写该平台真实的 HTTPS 作品链接。':'Enter an HTTPS link on the selected platform.',
    '请先完成有效人工审核和全部发布前核对项。':'Approve the draft and complete the final checks first.',
    '审核未通过或尚未确认提示项。':'Resolve issues and acknowledge warnings first.',
    '不是兼容的 FreePublish V1 数据。':'Choose a FreePublish V1 backup.',
    '备份记录超过本地安全上限。':'This backup has too many entries.',
    '内容 ID 缺失或重复。':'A post ID is missing or repeated.',
    '无效的素材文件。':'Invalid media file.',
    '不接受空文件':'Empty file',
    '单个素材超过 180 MiB 当前浏览器处理上限':'A media file exceeds the 180 MiB limit',
    '暂不支持此素材类型':'Unsupported media type'
  };
  return errors[message]||errors[message.split('：')[0]]||message;
}
