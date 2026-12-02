import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {Buffer} from 'node:buffer';
import process from 'node:process';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createHash} from 'node:crypto';

const origin = (process.env.DIDAKTIKA_PREVIEW_URL || 'http://127.0.0.1:8087').replace(/\/$/, '');
const debuggerURL = (process.env.DIDAKTIKA_CHROME_URL || 'http://127.0.0.1:9226').replace(/\/$/, '');
const artifacts = process.env.DIDAKTIKA_SCREENSHOT_DIR || join(tmpdir(), 'didaktika-educator-v2-final-assets');
const screenshots = [];
const englishRoutes = ['/english','/english/','/english?utm_source=ics','/english/?utm_source=ics','/english#waitlist','/english/#waitlist','/english?utm_source=ics#waitlist'];
const routingEvidence = [];
const staticPaths = ['/', '/styles.css', '/app.js', '/config.js', '/navigation.js', '/workspace.html', '/workspace.js', '/workspace.css', '/english/', '/english/styles.css', '/english/app.js', '/english/config.js', '/assets/didaktika-logo.png', '/assets/a2-daily.webp', '/assets/b1-daily.webp', '/assets/milena-tanasijevic.jpg', '/assets/miodrag-strak.jpg', '/assets/didaktika-lab-screenshot.png'];
for (const path of staticPaths) {
  const response = await fetch(origin + path, {redirect:'manual'});
  assert.equal(response.status, 200, `Static path ${path}`);
  assert((await response.arrayBuffer()).byteLength > 0, `Non-empty response for ${path}`);
}
const slash = await fetch(origin + '/english', {redirect:'manual'});
assert.equal(slash.status,200,'Fixture/Preview must serve /english directly, without a redirect');
assert.equal(slash.headers.get('location'),null);
assert.equal(await slash.text(),await (await fetch(origin+'/english/')).text(),'Both direct routes serve the same English HTML');
await fs.mkdir(artifacts, {recursive:true});
const tab = await (await fetch(`${debuggerURL}/json/new?about:blank`, {method:'PUT'})).json();
const ws = new WebSocket(tab.webSocketDebuggerUrl);
await new Promise((resolve,reject) => {
  ws.addEventListener('open', resolve, {once:true});
  ws.addEventListener('error', reject, {once:true});
});
let id = 0;
const pending = new Map(), browserErrors = [], externalRequests = [], resourceResponses = [];
const call = (method, params = {}) => new Promise((resolve,reject) => {
  const n = ++id;
  const timer = setTimeout(() => { pending.delete(n); reject(Error(`Protocol timeout: ${method}`)); },15000);
  pending.set(n,{resolve,reject,timer});
  ws.send(JSON.stringify({id:n,method,params}));
});
ws.addEventListener('message', event => {
  const message = JSON.parse(event.data);
  if (message.method === 'Fetch.requestPaused') {
    const {requestId,request} = message.params;
    const allowed = request.method === 'GET' && new URL(request.url).origin === origin;
    call(allowed?'Fetch.continueRequest':'Fetch.failRequest',allowed?{requestId}:{requestId,errorReason:'BlockedByClient'}).catch(error=>browserErrors.push(error.message));
    if (!allowed) externalRequests.push({method:request.method,host:new URL(request.url).hostname});
    return;
  }
  if (message.id) {
    const p = pending.get(message.id);
    if (p) { pending.delete(message.id); clearTimeout(p.timer); message.error ? p.reject(Error(message.error.message)) : p.resolve(message.result); }
  } else if (message.method === 'Network.responseReceived') resourceResponses.push(message.params);
  else if (message.method === 'Runtime.exceptionThrown') browserErrors.push(message.params.exceptionDetails.text);
  else if (message.method === 'Runtime.consoleAPICalled' && message.params.type === 'error') browserErrors.push('console.error');
  else if (message.method === 'Log.entryAdded' && message.params.entry.level === 'error') browserErrors.push(message.params.entry.text);
  else if (message.method === 'Network.requestWillBeSent' && /^https?:/.test(message.params.request.url) && !message.params.request.url.startsWith(origin+'/')) externalRequests.push(message.params.type);
});
async function evaluate(expression) {
  const r = await call('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});
  if (r.exceptionDetails) throw Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
  return r.result.value;
}
const pause = ms => new Promise(resolve => setTimeout(resolve,ms));
async function waitFor(expression, label) {
  for (let i=0;i<120;i++) { if (await evaluate(expression)) return; await pause(40); }
  throw Error(`Timed out: ${label}`);
}
async function navigate(path) {
  const previous = await evaluate('window.__landingTest?.navigationId');
  await call('Page.navigate',{url:origin+path});
  await waitFor("document.readyState==='complete' && !!window.__landingTest && window.__landingTest.navigationId!=="+JSON.stringify(previous ?? null), 'New page initialized');
}

const resize = width => call('Emulation.setDeviceMetricsOverride',{width,height:1000,deviceScaleFactor:1,mobile:false});
async function setValue(selector,value) {
  await evaluate(`(() => {const e=document.querySelector(${JSON.stringify(selector)});if(e.type==='checkbox')e.checked=${JSON.stringify(value)};else e.value=${JSON.stringify(value)};e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}));})()`);
}
const requestCount = () => evaluate('window.__landingTest.requests.length');
const submitEnglish = () => evaluate(`document.querySelector('#waitlist-form').requestSubmit()`);
async function fillEnglish() {
  await setValue('#name','  Review User  ');
  await setValue('#email','review@example.invalid');
  await setValue('#role','teacher');
  await setValue('#level','B1');
  await setValue('#level-source','external_test');
  await setValue('[name=consent]',true);
}
const settled = () => waitFor(`document.querySelector('#waitlist-form').getAttribute('aria-busy')==='false'`, 'Submission settled');
async function screenshot(name, full = false) {
  await evaluate('window.scrollTo(0,0)');
  await pause(80);
  const params = {format:'png',captureBeyondViewport:full};
  if (full) {
    const {cssContentSize} = await call('Page.getLayoutMetrics');
    params.clip = {x:0,y:0,width:cssContentSize.width,height:cssContentSize.height,scale:1};
  }
  const result = await call('Page.captureScreenshot',params);
  const path = join(artifacts,`${name}.png`);
  await fs.writeFile(path,Buffer.from(result.data,'base64'));
  screenshots.push(path);
}
async function sectionScreenshot(name, selector) {
  await evaluate('window.scrollTo(0,0)');
  await pause(100);
  const clip = await evaluate(`(() => {const r=document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect();return {x:r.x,y:r.y+scrollY,width:r.width,height:r.height,scale:1};})()`);
  const result = await call('Page.captureScreenshot',{format:'png',captureBeyondViewport:true,clip});
  const path = join(artifacts,`${name}.png`);
  await fs.writeFile(path,Buffer.from(result.data,'base64'));
  screenshots.push(path);
}
async function checkWorkspace() {
  await waitFor(`!!document.querySelector('didaktika-workspace .workspace-shell')`, 'Workspace rendered');
  assert.equal(await evaluate(`document.querySelectorAll('didaktika-workspace a,didaktika-workspace button,didaktika-workspace input,didaktika-workspace select,didaktika-workspace textarea,didaktika-workspace [tabindex],didaktika-workspace [contenteditable]').length`),0,'No interactive concept controls');
  assert.equal(await evaluate(`document.querySelector('didaktika-workspace .workspace-disclaimer').textContent`),'Concept preview — Platform in development');
  assert.equal(await evaluate(`document.querySelectorAll('didaktika-workspace .workspace-progress li').length`),7);
  assert.equal(await evaluate(`document.querySelector('didaktika-workspace [aria-current=page]').textContent`),'AI Mentor');
  assert.equal(await evaluate(`document.querySelector('didaktika-workspace .workspace-taxonomy > span').textContent`),"Proposed Bloom's taxonomy level");
  assert(await evaluate(`[...document.querySelectorAll('didaktika-workspace *')].filter(e=>e.childNodes.length&&[...e.childNodes].some(n=>n.nodeType===3&&n.textContent.trim())&&e.getBoundingClientRect().height>0).every(e=>parseFloat(getComputedStyle(e).fontSize)>=14)`),'Readable workspace type');
}
async function checkIntegratedAssets() {
  const photos = await evaluate(`[...document.querySelectorAll('#founders article')].map(article=>{const img=article.querySelector('img');const r=img.getBoundingClientRect();return {name:article.querySelector('h3').textContent,file:new URL(img.currentSrc).pathname.split('/').at(-1),alt:img.alt,natural:[img.naturalWidth,img.naturalHeight],rendered:[r.width,r.height],fit:getComputedStyle(img).objectFit,left:r.left,right:r.right};})`);
  assert.equal(photos.length,2);
  for (const [photo, name, file, dimensions] of [
    [photos[0],'Milena Tanasijević','milena-tanasijevic.jpg',[900,750]],
    [photos[1],'Miodrag Strak','miodrag-strak.jpg',[200,200]],
  ]) {
    assert.equal(photo.name,name); assert.equal(photo.file,file); assert(photo.alt.includes(name));
    assert.deepEqual(photo.natural,dimensions);
    assert.equal(photo.fit,'cover','Photographs retain natural proportions inside the frame');
    assert(Math.abs(photo.rendered[0]/photo.rendered[1]-4/5)<0.01,'Matching 4:5 portrait frames');
    assert(photo.rendered[0]<=200 && photo.rendered[1]<=200,'No enlargement of the low-resolution portrait');
    assert(photo.left>=0 && photo.right<=await evaluate('innerWidth'),'Portrait fits viewport');
  }
  assert.deepEqual(photos[0].rendered,photos[1].rendered,'Balanced portrait sizes');
  const shot = await evaluate(`(() => {const img=document.querySelector('.prototype-screenshot');const r=img.getBoundingClientRect();const css=getComputedStyle(img);const link=img.closest('a');return {width:r.width-parseFloat(css.borderLeftWidth)-parseFloat(css.borderRightWidth),height:r.height-parseFloat(css.borderTopWidth)-parseFloat(css.borderBottomWidth),natural:[img.naturalWidth,img.naturalHeight],left:r.left,right:r.right,link:link.href,src:img.currentSrc,target:link.target,rel:link.rel};})()`);
  assert.deepEqual(shot.natural,[1639,958]);
  assert(Math.abs(shot.width/shot.height-1639/958)<0.01,'Full screenshot aspect ratio, no crop');
  assert(shot.width>0 && shot.left>=0 && shot.right<=await evaluate('innerWidth'));
  assert.equal(shot.link,shot.src,'Full-resolution original available on mobile');
  assert.equal(shot.target,'_blank'); assert.equal(shot.rel,'noopener noreferrer');
}
async function checkNavigation(width, target) {
  await resize(width);
  await pause(70);
  assert(await evaluate(`document.documentElement.scrollWidth<=innerWidth+1`), `No page overflow at ${width}px`);
  if (width<=1000) {
    await waitFor(`!document.querySelector('[data-nav-toggle]').hidden && document.querySelector('[data-site-nav]').hidden`, 'Compact navigation');
    await evaluate(`document.querySelector('[data-nav-toggle]').focus();document.querySelector('[data-nav-toggle]').click()`);
    assert(await evaluate(`document.querySelector('[data-nav-toggle]').getAttribute('aria-expanded')==='true' && !document.querySelector('[data-site-nav]').hidden`));
    const linksFit = await evaluate(`[...document.querySelector('[data-site-nav]').querySelectorAll('a')].every(a=>{const r=a.getBoundingClientRect();return r.width>0 && r.left>=0 && r.right<=innerWidth+1;})`);
    assert(linksFit,`Navigation links fit at ${width}px`);
    await call('Input.dispatchKeyEvent',{type:'keyDown',key:'Escape',code:'Escape',windowsVirtualKeyCode:27});
    await call('Input.dispatchKeyEvent',{type:'keyUp',key:'Escape',code:'Escape',windowsVirtualKeyCode:27});
    assert(await evaluate(`document.querySelector('[data-site-nav]').hidden && document.activeElement===document.querySelector('[data-nav-toggle]')`),'Escape closes menu and restores focus');
    await evaluate(`document.querySelector('[data-nav-toggle]').click();document.querySelector('[data-site-nav] a[href="${target}"]').click()`);
    assert(await evaluate(`document.querySelector('[data-site-nav]').hidden`),'Following a menu link closes compact navigation');
  } else {
    await waitFor(`document.querySelector('[data-nav-toggle]').hidden && !document.querySelector('[data-site-nav]').hidden`, 'Desktop navigation');
  }
}
async function checkEnglishRoute(route) {
  const start = resourceResponses.length;
  const expected = new URL(route,origin);
  await navigate(route);
  assert.equal(await evaluate('location.pathname'),expected.pathname,'Direct route is not redirected');
  assert.equal(await evaluate('location.search'),expected.search);
  assert.equal(await evaluate('location.hash'),expected.hash);
  const loadedURL = await evaluate('location.href');
  await evaluate("document.querySelectorAll('img').forEach(img=>img.loading='eager')");
  await waitFor("[...document.images].every(img=>img.complete&&img.naturalWidth>0)", 'English route images');
  assert.equal(await evaluate("document.querySelector('link[rel=stylesheet]').href"),origin+'/english/styles.css');
  assert.equal(await evaluate("!!document.querySelector('link[rel=stylesheet]').sheet"),true,'English stylesheet is applied');
  assert.deepEqual(await evaluate("[...document.scripts].map(s=>new URL(s.src).pathname)"),['/navigation.js','/english/config.js','/english/app.js']);
  assert.equal(await evaluate('typeof window.DIDAKTIKA_EDUCATOR_CONFIG'),'undefined');
  const responses = resourceResponses.slice(start);
  assert(!responses.some(r=>['/config.js','/app.js'].includes(new URL(r.response.url).pathname)),'No educator application or configuration loaded');
  const resources = [];
  for (const pathname of ['/english/styles.css','/english/config.js','/english/app.js','/navigation.js']) {
    const resource = responses.find(r=>r.response.url===origin+pathname);
    assert(resource,'Browser loaded '+pathname+' on '+route);
    assert.equal(resource.response.status,200);
    const body = await call('Network.getResponseBody',{requestId:resource.requestId});
    const actual = Buffer.from(body.body,body.base64Encoded?'base64':'utf8');
    const local = await fs.readFile(new URL('../'+pathname.slice(1),import.meta.url));
    assert.deepEqual(actual,local,'Browser response content for '+pathname);
    resources.push({url:resource.response.url,status:resource.response.status,sha256:createHash('sha256').update(actual).digest('hex'),matchesReleaseFile:true});
  }
  const images = await evaluate("[...new Set([...document.images].map(img=>img.currentSrc))]");
  assert.deepEqual(images.map(url=>new URL(url).pathname).sort(),['/assets/a2-daily.webp','/assets/b1-daily.webp','/assets/didaktika-logo.png'].sort());
  assert.equal(await evaluate("new URL(document.querySelector('link[rel=icon]').href).pathname"),'/assets/didaktika-logo.png');
  const assessment = await evaluate("[...document.querySelectorAll('[data-assessment]')].map(a=>({href:a.href,target:a.target,rel:a.rel}))");
  assert.equal(assessment.length,2); assert.deepEqual(assessment[0],assessment[1]);
  assert.equal(assessment[0].href,await evaluate('window.DIDAKTIKA_CONFIG.assessmentUrl'));
  assert.equal(assessment[0].target,'_blank'); assert.equal(assessment[0].rel,'noopener noreferrer');
  assert(await evaluate("document.querySelector('#activity').textContent.includes('BEFORE YOU READ')"));
  await evaluate("document.querySelector('#tab-1').click()");
  assert(await evaluate("document.querySelector('#activity').textContent.includes('WORDS IN CONTEXT')"));
  await evaluate("document.querySelector('#tab-2').click()");
  assert(await evaluate("document.querySelector('#activity').textContent.includes('Maya')"));
  await evaluate("document.querySelector('#tab-3').click();document.querySelector('[data-answer=\"true\"]').click()");
  assert(await evaluate("document.querySelector('#answer-feedback').textContent.startsWith('Correct.')"));
  await fillEnglish(); await setValue('[name=consent]',false); await submitEnglish();
  assert.equal(await requestCount(),0,'Consent required on '+route);
  await setValue('[name=consent]',true);
  await evaluate("Object.assign(window.__landingTest,{status:201,body:{success:true}})");
  await submitEnglish(); await settled();
  assert.equal(await requestCount(),1,'One intercepted request; no live registration');
  const request = await evaluate('window.__landingTest.requests[0]');
  assert.equal(request.method,'POST'); assert.equal(request.headers['Content-Type'],'application/json');
  assert.equal(request.url,await evaluate('window.DIDAKTIKA_CONFIG.waitlistWebhookUrl'));
  assert.deepEqual(Object.keys(request.payload).sort(),['full_name','email','role','cefr_level','level_source','consent','consent_text','consent_version','submitted_at','submission_id','source','utm'].sort());
  assert.equal(request.payload.full_name,'Review User'); assert.equal(request.payload.email,'review@example.invalid');
  assert.equal(request.payload.consent,true); assert.equal(request.payload.consent_version,'pilot-v1');
  assert.equal(request.payload.consent_text,'I agree to receive emails about the Didaktika beta program. I can unsubscribe at any time.');
  assert.equal(request.payload.source,'didaktika-landing');
  assert.deepEqual(request.payload.utm,{utm_source:expected.searchParams.get('utm_source')||'',utm_medium:'',utm_campaign:'',utm_content:''});
  assert(await evaluate("document.querySelector('#form-status').textContent.startsWith('You’re on the waitlist.')"));
  for (const width of [320,390,720,1000,1440]) await checkNavigation(width,'#how');
  await evaluate("document.querySelector('[data-site-nav] a[href=\"#lessons\"]').click()");
  assert.equal(await evaluate('location.pathname'),expected.pathname);
  assert.equal(await evaluate('location.search'),expected.search);
  assert.equal(await evaluate('location.hash'),'#lessons');
  routingEvidence.push({requested:origin+route,loadedURL,resources,images,assessment:assessment[0],consentRequired:true,interceptedPayload:request.payload,liveRegistrationRequests:0,lessonInteractions:true,navigationWidths:[320,390,720,1000,1440],fragmentAndUTMPreserved:true});
  if (route==='/english') {
    await screenshot('english-slashless-desktop');
    await resize(390); await screenshot('english-slashless-mobile');
  }
}
const preload = `(() => {
  if (location.origin!==${JSON.stringify(origin)}) return;
  const t=window.__landingTest={navigationId:crypto.randomUUID(),requests:[],events:[],mode:'response',status:200,body:{success:false},raw:false};
  window.addEventListener('didaktika:analytics',event=>t.events.push(event.detail.event));
  const timeout=AbortSignal.timeout.bind(AbortSignal);
  AbortSignal.timeout=milliseconds=>{t.timeout=milliseconds;return timeout(t.mode==='timeout'?60:milliseconds);};
  window.fetch=async(url,options={})=>{
    t.requests.push({url,method:options.method,headers:options.headers,payload:JSON.parse(options.body||'null')});
    if(url!==window.DIDAKTIKA_CONFIG?.waitlistWebhookUrl)throw Error('Unexpected registration request');
    if(t.mode==='network')throw TypeError('Simulated network failure');
    if(t.mode==='timeout')return new Promise((resolve,reject)=>options.signal.addEventListener('abort',()=>reject(options.signal.reason),{once:true}));
    if(t.mode==='hold')return new Promise(resolve=>t.release=()=>resolve(new Response(JSON.stringify({success:false}),{status:200})));
    return new Response(t.status===204?null:t.raw?t.body:JSON.stringify(t.body),{status:t.status,headers:{'Content-Type':'application/json'}});
  };
})();`;
try {
  await call('Page.enable'); await call('Runtime.enable'); await call('Network.enable'); await call('Log.enable');
  await call('Fetch.enable',{patterns:[{urlPattern:'*',requestStage:'Request'}]});
  await call('Page.addScriptToEvaluateOnNewDocument',{source:preload});
  await resize(1440);
  await navigate('/');
  assert(await evaluate(`document.querySelector('h1').textContent==='Turn your expertise into effective online education.'`));
  await evaluate(`document.querySelectorAll('img').forEach(img=>img.loading='eager')`);
  await waitFor(`[...document.images].every(img=>img.complete && img.naturalWidth>0)`, 'Educator assets');
  const imageBytes = await evaluate(`performance.getEntriesByType('resource').filter(e=>/\\.(?:png|jpe?g)$/.test(new URL(e.name).pathname)&&/milena-tanasijevic|miodrag-strak|didaktika-lab-screenshot/.test(e.name)).reduce((total,e)=>total+e.decodedBodySize,0)`);
  assert(imageBytes>0 && imageBytes<320*1024,'Three new images total less than 320 KiB');
  assert.equal(await evaluate(`document.querySelectorAll('form,input,select,textarea').length`),0,'No personal-data entry fields in active DOM');
  assert(await evaluate(`document.querySelector('#educator-registration-template').content.querySelector('[data-educator-form] fieldset').disabled`));
  assert.equal(await evaluate(`document.querySelector('#educator-registration-template').getBoundingClientRect().height`),0);
  assert(await evaluate(`[...document.querySelectorAll('a[href="#educator-pilot"]')].every(a=>a.textContent==='Explore the educator pilot')`));
  assert.equal(await evaluate(`document.querySelectorAll('[name=cefr_level]').length`),0);
  await evaluate(`document.querySelector('.hero-actions .button').click()`);
  assert.equal(await evaluate('location.hash'),'#educator-pilot');
  await evaluate(`window.DIDAKTIKA_EDUCATOR_CONFIG={registrationEnabled:true,waitlistWebhookUrl:'https://example.invalid/english'};document.body.append(document.querySelector('#educator-registration-template').content.cloneNode(true));const form=document.querySelector('[data-educator-form]');form.querySelectorAll('fieldset,input,select,textarea,button').forEach(e=>e.disabled=false);form.querySelector('[name=full_name]').value='Review User';form.querySelector('[name=email]').value='review@example.invalid';form.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}));`);
  assert.equal(await requestCount(),0,'Educator cannot send even after a forced submit/config change');
  assert(await evaluate(`[...document.querySelectorAll('[data-educator-form] input,[data-educator-form] textarea')].every(e=>e.matches(':disabled') && (e.type==='checkbox'?!e.checked:e.value===''))`));
  assert(await evaluate(`document.querySelector('[data-educator-form]').hidden`));
  await evaluate(`document.querySelector('[data-educator-form]').parentElement.remove()`);
  assert.equal(await evaluate('localStorage.length+sessionStorage.length'),0,'No applicant storage');
  for (const width of [320,390,720,1000,1440]) {
    await checkNavigation(width,'#methodology');
    await checkWorkspace();
    await checkIntegratedAssets();
    assert.equal(await evaluate(`document.querySelectorAll('form,input,select,textarea').length`),0);
  }
  await resize(1440); await screenshot('educator-desktop'); await screenshot('educator-desktop-full',true);
  for (const [name, selector] of [['hero-desktop','#educator-hero'],['mentor-scenario-desktop','#ai-mentor'],['prototype-desktop','#english-prototype'],['founders-desktop','#founders'],['pilot-desktop','#educator-pilot']]) await sectionScreenshot(name,selector);
  await resize(390); await screenshot('educator-mobile'); await screenshot('educator-mobile-full',true);
  await sectionScreenshot('founders-mobile','#founders');
  await sectionScreenshot('prototype-mobile','#english-prototype');
  await call('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
  assert.equal(await evaluate(`getComputedStyle(document.documentElement).scrollBehavior`),'auto');
  await call('Emulation.setEmulatedMedia',{features:[]});

  await call('Emulation.setDeviceMetricsOverride',{width:1920,height:1080,deviceScaleFactor:1,mobile:false});
  await navigate('/workspace.html');
  await checkWorkspace();
  await waitFor(`[...document.images].every(img=>img.complete&&img.naturalWidth>0)`, 'Presentation assets');
  assert(await evaluate(`document.documentElement.scrollWidth<=innerWidth && document.documentElement.scrollHeight<=innerHeight`),'Workspace fits 16:9 composition');
  await screenshot('workspace-1920x1080');
  for (const width of [320,390,720,1000,1440]) {
    await resize(width); await checkWorkspace();
    assert(await evaluate(`document.documentElement.scrollWidth<=innerWidth+1`),`Standalone workspace fits ${width}px`);
  }

  for (const route of englishRoutes) await checkEnglishRoute(route);

  await navigate('/english/?utm_source=review&utm_medium=mock&utm_campaign=english&utm_content=browser');
  await evaluate(`document.querySelectorAll('img').forEach(img=>img.loading='eager')`);
  await waitFor(`[...document.images].every(img=>img.complete && img.naturalWidth>0)`, 'English assets');
  const links = await evaluate(`[...document.querySelectorAll('[data-assessment]')].map(a=>({href:a.href,target:a.target,rel:a.rel}))`);
  assert.equal(links.length,2);
  assert.deepEqual(links[0],links[1]);
  assert.equal(links[0].href,await evaluate('window.DIDAKTIKA_CONFIG.assessmentUrl'));
  assert.equal(links[0].target,'_blank'); assert.equal(links[0].rel,'noopener noreferrer');
  assert.equal(new URL(links[0].href).hostname,'docs.google.com');
  await evaluate(`document.querySelector('#tab-1').click()`);
  assert(await evaluate(`document.querySelector('#activity').textContent.includes('WORDS IN CONTEXT')`));
  await evaluate(`document.querySelector('#tab-1').dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowRight',bubbles:true}))`);
  assert.equal(await evaluate(`document.querySelector('#tab-2').getAttribute('aria-selected')`),'true');
  await evaluate(`document.querySelector('#tab-2').dispatchEvent(new KeyboardEvent('keydown',{key:'End',bubbles:true}))`);
  assert.equal(await evaluate(`document.querySelector('#tab-3').getAttribute('aria-selected')`),'true');
  await evaluate(`document.querySelector('[data-answer="false"]').click()`);
  assert(await evaluate(`document.querySelector('#answer-feedback').textContent.startsWith('Try again')`));
  await evaluate(`document.querySelector('[data-answer="true"]').click()`);
  assert(await evaluate(`document.querySelector('#answer-feedback').textContent.startsWith('Correct.')`));
  await evaluate(`document.querySelector('#privacy-button').click()`);
  assert(await evaluate(`document.querySelector('#privacy-dialog').open`));
  await call('Input.dispatchKeyEvent',{type:'keyDown',key:'Escape',code:'Escape',windowsVirtualKeyCode:27});
  await call('Input.dispatchKeyEvent',{type:'keyUp',key:'Escape',code:'Escape',windowsVirtualKeyCode:27});
  assert.equal(await evaluate(`document.querySelector('#privacy-dialog').open`),false);

  await submitEnglish(); assert.equal(await requestCount(),0,'Empty form blocked');
  await fillEnglish(); await setValue('#email','invalid'); await submitEnglish(); assert.equal(await requestCount(),0,'Invalid email blocked');
  await setValue('#email','review@example.invalid'); await setValue('#name','   '); await submitEnglish(); assert.equal(await requestCount(),0,'Whitespace name blocked');
  await setValue('#name','  Review User  '); await setValue('[name=consent]',false); await submitEnglish(); assert.equal(await requestCount(),0,'Consent required');
  await setValue('[name=consent]',true); await setValue('[name=website]','bot'); await submitEnglish(); assert.equal(await requestCount(),0,'Honeypot blocked'); await setValue('[name=website]','');
  for (const fixture of [{status:500,body:{success:true}},{status:200,body:{success:false}},{status:200,body:{success:'true'}},{status:200,body:{}},{status:200,body:null},{status:200,body:'broken',raw:true},{status:200,body:'',raw:true},{status:204,body:''},{mode:'network'},{mode:'timeout'}]) {
    const before=await requestCount();
    await evaluate(`Object.assign(window.__landingTest,{mode:'response',status:200,raw:false},${JSON.stringify(fixture)})`);
    await submitEnglish(); await settled();
    assert.equal(await requestCount(),before+1);
    assert(await evaluate(`document.querySelector('#form-status').textContent.includes('could not confirm')`));
    assert.equal(await evaluate(`document.querySelector('#name').value`),'  Review User  ');
    assert.equal(await evaluate(`window.__landingTest.events.filter(e=>e==='waitlist_success').length`),0);
    assert.equal(await evaluate(`document.querySelector('[type=submit]').disabled`),false);
  }
  assert.equal(await evaluate('window.__landingTest.timeout'),15000);
  assert.equal(await evaluate(`new Set(window.__landingTest.requests.map(r=>r.payload.submission_id)).size`),1,'Retry ID stable');
  const first = await evaluate('window.__landingTest.requests[0]');
  assert.equal(first.method,'POST'); assert.equal(first.headers['Content-Type'],'application/json');
  assert.deepEqual(Object.keys(first.payload).sort(),['full_name','email','role','cefr_level','level_source','consent','consent_text','consent_version','submitted_at','submission_id','source','utm'].sort());
  assert.equal(first.payload.full_name,'Review User'); assert.equal(first.payload.consent,true); assert.equal(first.payload.consent_version,'pilot-v1'); assert.equal(first.payload.source,'didaktika-landing');
  assert.deepEqual(first.payload.utm,{utm_source:'review',utm_medium:'mock',utm_campaign:'english',utm_content:'browser'});
  assert.equal(first.url,await evaluate('window.DIDAKTIKA_CONFIG.waitlistWebhookUrl'));
  await evaluate(`window.__landingTest.mode='hold'`); const beforeHold=await requestCount(); await submitEnglish();
  await evaluate(`document.querySelector('#waitlist-form').dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}))`);
  assert.equal(await requestCount(),beforeHold+1,'Only one pending request');
  await evaluate('window.__landingTest.release()'); await settled();
  await evaluate(`Object.assign(window.__landingTest,{mode:'response',status:201,raw:false,body:{success:true}})`); await submitEnglish(); await settled();
  assert(await evaluate(`document.querySelector('#form-status').textContent.startsWith('You’re on the waitlist.')`));
  assert.equal(await evaluate(`document.querySelector('#name').value`),'');
  assert.equal(await evaluate(`document.querySelector('[name=consent]').checked`),false);
  await fillEnglish(); await setValue('#level','below_a2'); await submitEnglish(); await settled();
  assert.equal(await evaluate('window.__landingTest.requests.at(-1).payload.level_source'),'unknown');

  await navigate('/english/'); await evaluate(`document.querySelectorAll('img').forEach(img=>img.loading='eager')`);
  await waitFor(`[...document.images].every(img=>img.complete&&img.naturalWidth>0)`, 'Fresh English screenshots');
  for (const width of [320,390,720,1000,1440]) await checkNavigation(width,'#how');
  await resize(1440); await screenshot('english-desktop'); await screenshot('english-desktop-full',true);
  await resize(390); await screenshot('english-mobile'); await screenshot('english-mobile-full',true);

  for (const hash of ['#how','#lessons','#waitlist','#faq']) {
    const search='?utm_source=legacy%20campaign&ref=keep-me';
    await navigate('/'+search+hash);
    await waitFor(`location.pathname==='/english/' && !!document.querySelector('#waitlist-form')`, 'Legacy English redirect');
    assert.equal(await evaluate('location.search'),search); assert.equal(await evaluate('location.hash'),hash);
  }
  await navigate('/?utm_source=hash-change&ref=keep-me');
  await evaluate(`location.hash='#waitlist'`);
  await waitFor(`location.pathname==='/english/'`, 'Legacy hash change');
  assert.equal(await evaluate('location.search'),'?utm_source=hash-change&ref=keep-me');

  await call('Emulation.setScriptExecutionDisabled',{value:true});
  await resize(390); await call('Page.navigate',{url:origin+'/'});
  await waitFor(`document.readyState==='complete' && !!document.querySelector('#educator-registration-template')`, 'HTML without script execution');
  assert.equal(await evaluate(`document.querySelectorAll('form,input,select,textarea').length`),0,'No-JS form remains inert');
  assert(await evaluate(`document.querySelector('#educator-registration-template').content.querySelector('fieldset').disabled`));
  assert(await evaluate(`document.querySelector('.pilot-status').textContent.includes('coming soon')`));
  assert.equal(await evaluate(`getComputedStyle(document.querySelector('[data-site-nav]')).display`),'flex','No-JS navigation remains available');
  await call('Emulation.setScriptExecutionDisabled',{value:false});

  assert.equal(externalRequests.length,0,'No production or other external requests');
  assert.equal(browserErrors.length,0,JSON.stringify(browserErrors));
  const report={result:'PASS',origin,staticPaths:staticPaths.length,widths:[320,390,720,1000,1440],newImageBytes:imageBytes,routingEvidence,checks:['Both direct English routes plus five query/fragment variants: exact loaded resources, lesson interactions, consent, intercepted payload/UTMs and navigation at all widths','Authentic founder mapping, matching frames without enlargement, uncropped Lab capture and full-resolution link','Educator announcement, inert form, truthful CTAs and no retention/fallback','Shared noninteractive workspace and proposed taxonomy wording at all widths and 1920×1080 presentation','Both audience menus at every target width; Escape focus and no-JS fallback','English assessment attributes, lesson tabs/practice and privacy dialog','English validation, complete payload/UTMs, retry ID and strict response/timeout handling','Initial and hash-change legacy routing preserves queries','Reduced-motion behavior and all local assets'],liveExternalRequests:externalRequests.length,browserConsoleErrors:browserErrors.length,screenshots};
  await fs.writeFile(join(artifacts,'browser-results.json'),JSON.stringify(report,null,2));
  console.log(JSON.stringify(report,null,2));
} finally {
  await call('Emulation.setScriptExecutionDisabled',{value:false}).catch(()=>{});
  await call('Page.navigate',{url:'about:blank'}).catch(()=>{});
  ws.close();
}
