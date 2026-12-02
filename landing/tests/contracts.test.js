import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, existsSync} from 'node:fs';
import vm from 'node:vm';

const root = new URL('../', import.meta.url);
const read = path => readFileSync(new URL(path, root), 'utf8');
const englishRoutes = ['/english','/english/','/english?utm_source=ics','/english/?utm_source=ics','/english#waitlist','/english/#waitlist','/english?utm_source=ics#waitlist'];

test('English resources resolve to English files on both direct routes, queries and fragments', () => {
  const html = read('english/index.html');
  const resourceReferences = [...html.matchAll(/(?:src|href)="([^"]+\.(?:css|js|png|webp))"/g)].map(match => match[1]);
  const expected = ['/english/styles.css','/navigation.js','/english/config.js','/english/app.js','/assets/didaktika-logo.png','/assets/a2-daily.webp','/assets/b1-daily.webp'].sort();
  for (const route of englishRoutes) {
    const pageURL = new URL(route, 'https://didaktika.invalid');
    assert(resourceReferences.every(reference => reference.startsWith('/')), route);
    const resolved = resourceReferences.map(reference => new URL(reference, pageURL));
    assert.deepEqual([...new Set(resolved.map(url => url.pathname))].sort(), expected, route);
    assert(!resolved.some(url => ['/app.js','/config.js','/styles.css'].includes(url.pathname)), route);
    const fragment = new URL('#waitlist', pageURL);
    assert.equal(fragment.pathname, pageURL.pathname);
    assert.equal(fragment.search, pageURL.search, 'Fragment navigation preserves UTMs');
    assert.equal(fragment.hash, '#waitlist');
  }
});

function runEducator({hash = '', search = '', path = '/', form = null, status = null, handlers = {}, config = {registrationEnabled: false, waitlistWebhookUrl: ''}} = {}) {
  let destination;
  const window = {
    location: {href: `https://example.invalid${path}${search}${hash}`, hash, search, replace: url => { destination = url; }},
    addEventListener() {},
    DIDAKTIKA_EDUCATOR_CONFIG: config,
  };
  const context = {
    window, URL,
    document: {
      querySelector: selector => selector === '#educator-registration-status' ? status : null,
      querySelectorAll: () => form ? [form] : [],
      addEventListener: (name, handler) => { handlers[name] = handler; },
    },
    fetch() { assert.fail('Educator registration must not send requests'); },
    localStorage: {setItem() { assert.fail('Educator information must not be retained'); }},
    sessionStorage: {setItem() { assert.fail('Educator information must not be retained'); }},
  };
  vm.runInNewContext(read('app.js'), context);
  return destination;
}

test('both pages use local assets contained within landing and distinct metadata', () => {
  const pages = ['index.html', 'english/index.html', 'workspace.html'];
  for (const path of pages) {
    const html = read(path);
    assert(html.includes('<html lang="en"'));
    assert(html.includes('meta name="description"'));
    if (path !== 'workspace.html') assert(html.includes('property="og:title"'));
    for (const [,reference] of html.matchAll(/(?:src|href)="([^"]+)"/g)) {
      if (!/\.(css|js|png|jpe?g|webp|svg)$/.test(reference)) continue;
      const resolved = new URL(reference, new URL(path, 'https://didaktika.invalid/'));
      assert.equal(resolved.origin, 'https://didaktika.invalid');
      const asset = new URL(resolved.pathname.slice(1), root);
      assert(asset.href.startsWith(root.href), reference);
      assert(existsSync(asset), `${path}: ${reference}`);
    }
  }
  assert.notEqual(read(pages[0]).match(/<title>(.*?)<\/title>/)[1], read(pages[1]).match(/<title>(.*?)<\/title>/)[1]);
});

test('educator content preserves the canonical course methodology separately from the journey', () => {
  const html = read('index.html');
  const methodology = html.match(/<ol class="methodology-list">([\s\S]*?)<\/ol>/)[1];
  const steps = [...methodology.matchAll(/<h3>(.*?)<\/h3>/g)].map(match => match[1].replaceAll('&amp;', '&'));
  assert.deepEqual(steps, ['Needs Analysis', 'Goals & Learning Outcomes', 'Syllabus & Assessment', 'Lesson Planning', 'Tasks & Rubrics', 'Feedback & Community', 'Course Evaluation']);
  const journey = html.match(/<ol class="journey-grid">([\s\S]*?)<\/ol>/)[1];
  assert.deepEqual([...journey.matchAll(/<h3>(.*?)<\/h3>/g)].map(match => match[1]), ['Learn','Create','Certify','Teach']);
  for (const phrase of ['Turn your expertise into', 'Milena Tanasijević', 'Miodrag Strak', 'Co-founder &amp; CEO', 'Co-founder &amp; CTO', 'more than 20 years', '12 years in academia', 'not currently available', 'seven-step educator methodology', 'Registration will open when the pilot is ready.']) assert(html.includes(phrase), phrase);
  assert(!/stripe|paypal|checkout|pricing|financial projections/i.test(html));
  assert(html.includes('href="/english/"'));
});

test('authentic founder photographs map to approved profiles and the genuine Lab capture replaces course artwork', () => {
  const html = read('index.html');
  const founders = html.match(/<div class="founders-grid">([\s\S]*?)<\/section>/)[1];
  const profiles = [...founders.matchAll(/<article>([\s\S]*?)<\/article>/g)].map(match => match[1]);
  assert.equal(profiles.length, 2);
  for (const [profile, name, file, width, height] of [
    [profiles[0], 'Milena Tanasijević', 'milena-tanasijevic.jpg', 900, 750],
    [profiles[1], 'Miodrag Strak', 'miodrag-strak.jpg', 200, 200],
  ]) {
    assert(profile.includes(`<h3>${name}</h3>`));
    const image = profile.match(/<img[^>]*>/)[0];
    assert(image.includes(`src="assets/${file}"`));
    assert(image.includes(`alt="${name}, Didaktika co-founder`));
    assert(image.includes(`width="${width}" height="${height}"`));
    assert(image.includes('loading="lazy"'));
  }
  const prototype = html.match(/id="english-prototype"([\s\S]*?)<\/section>/)[1];
  assert(prototype.includes('src="assets/didaktika-lab-screenshot.png"'));
  assert(prototype.includes('width="1639" height="958" loading="lazy"'));
  assert(prototype.includes('no lesson is loaded in this capture'));
  assert(prototype.includes('href="/english/"'));
  assert(!/a2-daily|b1-daily|course-grid/.test(prototype));
  const fullSizeLink = prototype.match(/<a[^>]+href="assets\/didaktika-lab-screenshot.png"[^>]*>/)[0];
  assert(fullSizeLink.includes('target="_blank" rel="noopener noreferrer"'));
  for (const art of ['a2-daily.webp', 'b1-daily.webp']) {
    assert(existsSync(new URL(`assets/${art}`, root)));
    assert(read('english/index.html').includes(`/assets/${art}`));
  }
});

test('educator form is preserved only in an inert template, with a pilot announcement and truthful CTAs', () => {
  const html = read('index.html');
  const template = html.match(/<template id="educator-registration-template">[\s\S]*?<\/template>/)[0];
  const form = template.match(/<form data-educator-form[\s\S]*?<\/form>/)[0];
  const activeHTML = html.replace(template, '');
  assert(!/<form|<input|<select|<textarea/.test(activeHTML));
  assert(!/Join the educator pilot|REGISTRATION PREVIEW/.test(activeHTML));
  const ctas = [...activeHTML.matchAll(/<a[^>]*href="#educator-pilot"[^>]*>(.*?)<\/a>/g)];
  assert.equal(ctas.length, 2);
  assert(ctas.every(([, label]) => label === 'Explore the educator pilot'));
  assert(activeHTML.includes('Pilot program coming soon'));
  assert(form.includes('<fieldset disabled>'));
  assert(form.includes('type="submit" disabled'));
  assert(form.includes('autocomplete="off"'));
  for (const name of ['full_name','email','professional_role','expertise_area','online_teaching_experience','goals','consent']) assert(form.includes(`name="${name}"`),name);
  assert(!form.includes('cefr_level'));
  const context = {window:{}};
  vm.runInNewContext(read('config.js'), context);
  assert.equal(context.window.DIDAKTIKA_EDUCATOR_CONFIG.registrationEnabled, false);
  assert.equal(context.window.DIDAKTIKA_EDUCATOR_CONFIG.waitlistWebhookUrl, '');
  assert.equal(context.window.DIDAKTIKA_CONFIG, undefined);
});

test('educator form never sends or retains data, even with a configured flag or a forced submit', () => {
  for (const config of [{registrationEnabled:false}, {registrationEnabled:true,waitlistWebhookUrl:'https://example.invalid/english-endpoint'}]) {
    const handlers = {};
    const controls = [{disabled:false,value:'Review User'}, {disabled:false,value:'review@example.invalid'}];
    const form = {
      reset() { controls.forEach(control => {control.value = '';}); },
      querySelectorAll() { return controls; },
      setAttribute(name,value) { this[name] = value; },
      matches(selector) { return selector === '[data-educator-form]'; },
    };
    const status = {};
    runEducator({form,status,config,handlers});
    assert(controls.every(control => control.disabled && control.value === ''));
    controls[0].value = 'Script-inserted value';
    let prevented = false;
    handlers.submit({target: form, preventDefault() { prevented = true; }});
    assert(prevented);
    assert(controls.every(control => control.disabled && control.value === ''));
    assert.equal(form['aria-disabled'],'true');
    assert.equal(form.hidden, true);
    assert(status.textContent.includes('when the pilot is ready'));
  }
});

test('workspace is one reusable static concept with no application controls or network behavior', () => {
  let component;
  class Element {
    innerHTML = '';
    querySelector() { return this.innerHTML ? {} : null; }
  }
  vm.runInNewContext(read('workspace.js'), {HTMLElement: Element, customElements: {define(name, value) {assert.equal(name, 'didaktika-workspace'); component = value;}}});
  const workspace = new component();
  workspace.connectedCallback();
  const html = workspace.innerHTML;
  workspace.connectedCallback();
  assert.equal(workspace.innerHTML, html, 'Reconnection does not duplicate the illustration');
  for (const phrase of ['Overview', 'Academy', 'AI Mentor', 'My Courses', 'Certification', 'Business English for Professionals', 'Step 02 of 07', 'Learning Outcomes', "Proposed Bloom's taxonomy level", 'Understand', 'Learning outcome needs refinement.', 'Concept preview — Platform in development']) assert(html.includes(phrase), phrase);
  assert.equal((html.match(/<li[^>]*aria-label="\d\./g) || []).length, 7);
  assert(!/<(?:a|button|input|select|textarea)\b|tabindex|role="(?:button|tab)"/.test(html));
  assert(!/\bfetch\s*\(|\b(?:localStorage|sessionStorage)\./.test(read('workspace.js')));
  for (const page of ['index.html', 'workspace.html']) {
    assert(read(page).includes('<didaktika-workspace>'));
    assert(read(page).includes('src="workspace.js"'));
    assert(read(page).includes('href="workspace.css"'));
  }
});

test('mentoring scenario preserves the approved pedagogical example without invented scores', () => {
  const html = read('index.html');
  const scenario = html.match(/<ol class="scenario-stages">([\s\S]*?)<\/ol>/)[1];
  assert.equal((scenario.match(/class="scenario-stage-label"/g) || []).length, 3);
  for (const phrase of ['My learners will understand business English.', 'What specific task should they be able to perform independently?', 'During a five-minute simulated business meeting', 'at least two follow-up questions', 'Measurability', 'Observable evidence', 'Pedagogical alignment', 'Illustrative mentoring scenario — not a live AI response.']) assert(html.includes(phrase), phrase);
  assert(!/\d+%|quality score/i.test(scenario));
  assert(html.includes('Existing functional prototype — Didaktika Lab'));
});

test('legacy English campaign anchors retain every query parameter and the anchor', () => {
  for (const hash of ['#how','#lessons','#waitlist','#faq','#activity','#waitlist-form']) {
    for (const path of ['/','/index.html']) {
      const search = '?utm_source=old%20campaign&utm_medium=email&ref=keep-me';
      const destination = new URL(runEducator({hash,search,path}));
      assert.equal(destination.pathname,'/english/');
      assert.equal(destination.search,search);
      assert.equal(destination.hash,hash);
    }
  }
  for (const hash of ['#educator-pilot','#methodology','#educator-faq','#main','']) assert.equal(runEducator({hash}),undefined);
});

test('page-specific initialization is safe when its elements are absent', () => {
  assert.doesNotThrow(() => runEducator());
  assert.doesNotThrow(() => vm.runInNewContext(read('navigation.js'), {document:{querySelector() {return null;}}}));
});

function englishHarness(response = {status:200,body:'{"success":true}'}, pagePath = '/english/?utm_source=review&utm_medium=mock&utm_campaign=english&utm_content=contract') {
  const events = {}, calls = [], analytics = [];
  let sequence = 0;
  const values = {full_name:'  Review User  ',email:'review@example.invalid',role:'teacher',cefr_level:'B1',level_source:'external_test',website:''};
  const element = () => ({textContent:'',addEventListener() {},setAttribute() {},querySelectorAll() {return [];},close() {},showModal() {}});
  const button = {disabled:false};
  const name = {...element(),value:values.full_name,setCustomValidity(value) {this.validationMessage=value;}};
  const consent = {checked:true};
  const form = {
    elements:{namedItem: key => key === 'full_name' ? name : consent},
    reportValidity() { return !name.validationMessage && consent.checked; },
    addEventListener(key,handler) {events[key]=handler;},
    querySelector() {return button;},
    setAttribute() {},
    reset() {this.resetCount = (this.resetCount || 0) + 1;},
  };
  const elements = {'#waitlist-form':form,'#form-status':element(),'#assessment-dialog':element(),'#assessment-waitlist':element(),'#privacy-button':element(),'#privacy-dialog':element(),'#activity':element(),'#year':element()};
  const links = [element(),element()];
  const window = {dispatchEvent(event) {analytics.push(event.detail.event);}};
  const pageURL = new URL(pagePath, 'https://example.invalid');
  const context = {window,URL,URLSearchParams,location:{href:pageURL.href,origin:pageURL.origin,search:pageURL.search},document:{querySelector:selector=>elements[selector],querySelectorAll:selector=>selector==='[data-assessment]'?links:[]},CustomEvent:class {constructor(name,options){this.type=name;this.detail=options.detail;}},FormData:class {get(key) {return values[key] ?? null;}},crypto:{randomUUID() {return `submission-${++sequence}`;}},AbortSignal:{timeout:milliseconds=>({milliseconds})},fetch:async(url,options)=>{calls.push({url,options,payload:JSON.parse(options.body)});if(response.error)throw Error('Simulated network failure');return {ok:response.status>=200&&response.status<300,json:async()=>JSON.parse(response.body)};}};
  vm.createContext(context);
  vm.runInContext(read('english/config.js'),context);
  vm.runInContext(read('english/app.js'),context);
  return {events,calls,analytics,values,consent,name,form,button,links,status:elements['#form-status'],config:window.DIDAKTIKA_CONFIG,submit:()=>events.submit({preventDefault() {}})};
}

test('English assessment links retain their configured destination and new-tab protections', () => {
  const h = englishHarness();
  const html = read('english/index.html');
  assert.equal((html.match(/data-assessment/g)||[]).length,2);
  for(const link of h.links){assert.equal(link.href,h.config.assessmentUrl);assert.equal(link.target,'_blank');assert.equal(link.rel,'noopener noreferrer');}
  assert(html.includes('href="/"'));
  assert.equal(h.config.registrationEnabled,true);
  assert.equal(h.config.privacyVersion,'pilot-v1');
});

test('English registration retains its complete payload, consent, normalization and UTM contract', async () => {
  const h = englishHarness();
  await h.submit();
  assert.equal(h.calls.length,1);
  const {url,options,payload} = h.calls[0];
  assert.equal(url,h.config.waitlistWebhookUrl);
  assert.equal(new URL(url).pathname,'/webhook/landing-waitlist-signup');
  assert.equal(options.method,'POST');
  assert.equal(options.headers['Content-Type'],'application/json');
  assert.equal(options.signal.milliseconds,15000);
  assert.deepEqual(Object.keys(payload).sort(),['full_name','email','role','cefr_level','level_source','consent','consent_text','consent_version','submitted_at','submission_id','source','utm'].sort());
  assert.equal(payload.full_name,'Review User');
  assert.equal(payload.email,'review@example.invalid');
  assert.equal(payload.role,'teacher');
  assert.equal(payload.cefr_level,'B1');
  assert.equal(payload.level_source,'external_test');
  assert.equal(payload.consent,true);
  assert.equal(payload.consent_version,'pilot-v1');
  assert.equal(payload.consent_text,'I agree to receive emails about the Didaktika beta program. I can unsubscribe at any time.');
  assert.equal(payload.source,'didaktika-landing');
  assert.deepEqual(payload.utm,{utm_source:'review',utm_medium:'mock',utm_campaign:'english',utm_content:'contract'});
  assert(h.analytics.includes('waitlist_success'));
  assert.equal(h.form.resetCount,1);
  for (const level of ['unknown','below_a2']) {const other=englishHarness();other.values.cefr_level=level;await other.submit();assert.equal(other.calls[0].payload.level_source,'unknown');}
});

test('both English URL variants preserve consent and the existing waitlist payload and UTMs', async () => {
  for (const route of englishRoutes) {
    const h = englishHarness(undefined, route);
    h.consent.checked = false;
    await h.submit();
    assert.equal(h.calls.length,0,route + ': consent required');
    h.consent.checked = true;
    await h.submit();
    assert.equal(h.calls.length,1,route);
    const payload = h.calls[0].payload;
    assert.equal(payload.consent,true);
    assert.equal(payload.consent_version,'pilot-v1');
    assert.equal(payload.consent_text,'I agree to receive emails about the Didaktika beta program. I can unsubscribe at any time.');
    assert.equal(h.calls[0].url,h.config.waitlistWebhookUrl);
    assert.deepEqual(payload.utm,{utm_source:route.includes('utm_source=ics')?'ics':'',utm_medium:'',utm_campaign:'',utm_content:''});
    assert.deepEqual(Object.keys(payload).sort(),['full_name','email','role','cefr_level','level_source','consent','consent_text','consent_version','submitted_at','submission_id','source','utm'].sort());
  }
});

test('English submission requires consent, a real name and an empty honeypot', async () => {
  for(const setup of [h=>{h.consent.checked=false;},h=>{h.name.value='   ';},h=>{h.values.website='bot';}]){
    const h=englishHarness();setup(h);await h.submit();assert.equal(h.calls.length,0);
  }
});

test('English errors never show success; unchanged retries retain their submission ID', async () => {
  for(const response of [{status:500,body:'{"success":true}'},{status:200,body:'{"success":false}'},{status:200,body:'{"success":"true"}'},{status:200,body:'{}'},{status:200,body:'null'},{status:200,body:''},{status:200,body:'invalid'},{error:true}]){
    const h=englishHarness(response);await h.submit();await h.submit();
    assert(!h.analytics.includes('waitlist_success'));
    assert.equal(h.calls[0].payload.submission_id,h.calls[1].payload.submission_id);
    assert.equal(h.form.resetCount,undefined);
    assert.equal(h.button.disabled,false);
    assert(h.status.textContent.includes('could not confirm'));
    h.events.input();await h.submit();assert.notEqual(h.calls[2].payload.submission_id,h.calls[1].payload.submission_id);
  }
});

test('the static deployment configuration remains buildless', () => {
  assert.deepEqual(JSON.parse(read('vercel.json')),{$schema:'https://openapi.vercel.sh/vercel.json',framework:null,buildCommand:'',installCommand:'',outputDirectory:'.'});
});
