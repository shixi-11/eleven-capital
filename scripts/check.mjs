import { yawmanaRoutes, yawmanaInviteRoutes, yawmanaTodayRoutes, todayPath, todayPlayUrl, todayCopy, yawmanaLanguages, yawmanaCopy, directionOf, productPath, invitePath, productSections, policySections, policies , webAppBuilt } from './yawmana.mjs';
// 产品页各语言用的字体子集；希伯来语没有自带子集，用系统字体。
const productFont = {en:'latin', de:'latin', fr:'latin', ar:'arabic', 'zh-Hant':'tc', 'zh-Hans':'sc', he:null, nl:'latin', sv:'latin', da:'latin', nb:'latin', fi:'latin'};
const productLanguages = yawmanaLanguages.map(l => l.lang);
import { initInvitePage, parseInviteFragment, inviteLink, playLink, platformOf, pageLanguage, METRICS_URL } from '../src/yawmana-invite.js';
import assert from "node:assert/strict";
import { readFile, stat } from "node:fs/promises";
import { existsSync } from 'node:fs';
import { content, partners, partnerNames, languages } from "../src/content.mjs";
import { processCopy } from '../src/processes.mjs';
import { growthContent } from '../src/growth-content.mjs';
assert.equal(content.zh.founderRole, '創始人兼董事長');
assert.equal(content.en.founderRole, 'Founder & Chair');
assert.deepEqual(Object.keys(processCopy).sort(),languages.map(l=>l.lang).sort());
for(const copy of Object.values(processCopy)) for(const key of ['ai','capital']) {
  assert.equal(copy[key].length,4);
  assert(copy[key+'Title']);
  for(const step of copy[key]) assert(step.length===2 && step.every(value=>typeof value==='string' && value.trim()));
}
assert.equal(content.en.path, "/", "English must be the default homepage");
assert.equal(content.zh.path, "/zh-hant/", "Traditional Chinese needs its own route");
const sections = ["", "about/", "services/", "founder/", "partners/"];
assert.deepEqual(languages.map(l => l.lang), ['zh-Hans','zh-Hant','en','ja','ko','es','fr','de','ar']);
assert.equal(Object.keys(content).length, languages.length);
function checkShape(source, target, path) {
  assert.equal(Array.isArray(target), Array.isArray(source), path);
  if (Array.isArray(source)) {
    assert.equal(target.length, source.length, `Incomplete translation: ${path}`);
    source.forEach((value, i) => checkShape(value, target[i], `${path}.${i}`));
  } else if (source && typeof source === 'object') {
    assert.deepEqual(Object.keys(target).sort(), Object.keys(source).sort(), `Translation keys: ${path}`);
    for (const key of Object.keys(source)) checkShape(source[key], target[key], `${path}.${key}`);
  } else {
    assert.equal(typeof target, typeof source, path);
    if (typeof source === 'string' && source.trim()) assert(target.trim(), `Empty translation: ${path}`);
  }
}
for (const lang of ['ja','ko','ar','fr','de','es']) {
  const c = content[lang];
  checkShape(content.zh, c, lang);
  assert.deepEqual(c.services.map(s => s.id), content.zh.services.map(s => s.id));
  assert.deepEqual(c.pillars.map(p => p[0]), content.zh.pillars.map(p => p[0]));
  assert.deepEqual(c.clients.map(p => p[3]), content.zh.clients.map(p => p[3]));
}
for (const c of Object.values(content)) {
  checkShape(growthContent['zh-Hans'], growthContent[c.lang], `growth.${c.lang}`);
  assert.equal(growthContent[c.lang].audiences.length, 2);
  assert.equal(growthContent[c.lang].offers.length, 3);
}
const pages = new Map();
for (const c of Object.values(content)) for (const section of sections) {
  const path = c.path + section;
  pages.set(path, await readFile(`dist${path}index.html`, "utf8"));
}
for (const {path} of yawmanaRoutes) pages.set(path, await readFile(`dist${path}index.html`, 'utf8'));
for (const c of Object.values(content)) for (const section of sections) {
  const path = c.path + section;
  const html = pages.get(path);
  const schema = JSON.parse(html.match(/<script type="application\/ld\+json">(.*?)<\/script>/s)[1]);
  assert.equal(schema.founder.jobTitle, content.en.founderRole, `Founder role metadata drift: ${path}`);
  assert(
    !/Dar Andrew|Cayabyab|Chief Advisor|首席顧問|info@concursys|British Virgin|risk-adjusted|Economics/i.test(
      html,
    ),
    "Unapproved content found",
  );
  const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]);
  assert.equal(ids.length, new Set(ids).size, "Duplicate IDs");
  for (const [, id] of html.matchAll(/href="#([^"]+)"/g))
    assert(ids.includes(id), `Broken anchor ${id}`);
  for (const [, src] of html.matchAll(
    /(?:src|href)="(\/[^"#]*\.(?:png|jpg|css|js))"/g,
  ))
    assert((await stat("dist" + src)).isFile(), `Missing ${src}`);
  for (const [name, url, logo] of (!section || section === "partners/" ? partners : [])) {
    const displayName = partnerNames[logo]?.[c.lang] || partnerNames[logo]?.default || name;
    assert(html.includes(displayName), `Missing partner ${displayName}`);
    if (url) assert(html.includes(url), `Missing partner URL ${url}`);
  }
  assert(
    html.includes(`lang="${c.lang}"`) &&
      html.includes('hreflang="en"') &&
      html.includes('hreflang="zh-Hant"') &&
      html.includes('hreflang="zh-Hans"'),
  );
  assert.equal((html.match(/<h1\b/g) || []).length, 1);
  assert(html.includes("mailto:info@elevencapital.ltd"));
  assert(html.includes('class="contact-inner"') && html.includes('class="copyright-owner"'));
  const brandTitle = "十一資本 | Eleven Capital";
  const pageTitle = section ? brandTitle + " | " + c.nav[sections.indexOf(section) - 1] : brandTitle;
  assert(html.includes(`<title>${pageTitle}</title>`), `Wrong title order: ${path}`);
  assert(html.includes(`property="og:title" content="${pageTitle}"`), `Wrong share title: ${path}`);
  assert(html.includes('property="og:image" content="https://elevencapital.ltd/assets/social-preview.jpg"'), `Missing social preview: ${path}`);
  assert(html.includes('property="og:image:width" content="1200"') && html.includes('property="og:image:height" content="630"'), `Wrong social preview dimensions: ${path}`);
  assert(html.includes(`lang="${c.lang}" dir="${c.lang === 'ar' ? 'rtl' : 'ltr'}"`), `Wrong reading direction: ${path}`);
  assert.deepEqual([...html.matchAll(/<a data-language href="[^"]+" hreflang="([^"]+)"/g)].map(m=>m[1]), languages.map(l=>l.lang), `Language order: ${path}`);
  if (c.lang === 'ar') assert(html.includes('<bdi dir="ltr">info@elevencapital.ltd</bdi>'));
  assert(/href="\/styles\.[a-f0-9]{12}\.css"/.test(html), "Styles must be versioned");
  assert(/src="\/main\.[a-f0-9]{12}\.js"/.test(html), "Scripts must be versioned");
  const inquiry = html.match(/href="(mailto:[^"]+)"/)[1].replaceAll("&amp;", "&");
  const inquiryUrl = new URL(inquiry);
  assert.equal(inquiryUrl.searchParams.get("subject"), c.inquirySubject);
  assert.equal(inquiryUrl.searchParams.get("body"), c.inquiryBody);
  if (!section) {
    assert(html.includes('class="client-grid"') && html.includes(c.projectCta));
    for (const [title] of growthContent[c.lang].audiences) assert(html.includes(title.replaceAll('&','&amp;')));
    assert(!html.includes('id="work"') && !html.includes('/assets/work/') && !html.includes('https://github.com/shixi-11/mohe-pet'));
  }
  if (section === 'services/') {
    for (const image of ['product-building.png','enterprise-growth.png']) assert(html.includes(`/assets/${image}`), `Missing service illustration: ${path}`);
  }
  if (section === 'about/') assert(html.includes('/assets/hong-kong.png'));
  if (section === 'partners/') assert(html.includes('/assets/enterprise-growth.png'));
  if (section === "services/") {
    assert(html.includes('class="project-faq"'));
    assert.equal((html.match(/class="service-delivery"/g) || []).length, 7);
    for(const id of ['technology-process-title','capital-process-title','engagement']) assert(html.includes(`id="${id}"`));
    for(const key of ['ai','capital']) for(const [title] of processCopy[c.lang][key]) assert(html.includes(title.replaceAll('&','&amp;')));
  }
  if (section === "founder/") assert(html.includes('class="disclosure biography" open'), "Biography must open by default");
  if (section === "about/") assert(html.includes('class="disclosure values" open'), "Values must open by default");
  assert(!html.includes('class="hero-english"') && !html.includes('class="service-en"'), "Remove bilingual subtitles");
  assert(html.includes('class="language-icon"') && html.includes(c.languageLabel), "Language switch needs a visible label");
  if (section === "services/") {
    assert.equal((html.match(/class="service"/g) || []).length, 7, "Keep all seven services");
    assert(html.includes('id="investment"') && html.includes('id="capital"'), "Incubation and capital strategy need separate entries");
  }
  assert(html.includes('data-inquiry') && html.includes('id="inquiry-goal"'));
  assert(html.includes('<fieldset data-inquiry-controls disabled>'), 'Disable native submission until the local draft handler is ready');
  assert(!html.includes('action="/api/'), 'Enquiries must be sent by the visitor through email');
  if (!section || section === 'services/') {
    for (const [title] of growthContent[c.lang].offers) assert(html.includes(title.replaceAll('&','&amp;')));
  }
  assert(!html.includes('class="contact-label"') && !html.includes('class="partner-list-label"'));
  assert(html.includes(`rel="canonical" href="https://elevencapital.ltd${path}"`));
  assert.equal((html.match(/<h1\b/g) || []).length, (html.match(/<\/h1>/g) || []).length);
  for (const other of Object.values(content)) {
    const destination = other.path + section;
    assert(html.includes(`data-language href="${destination}"`), `Language switch lost section: ${path}`);
    assert(html.includes(`hreflang="${other.lang}" href="https://elevencapital.ltd${destination}"`));
  }
  for (const [index, destination] of sections.slice(1).entries()) {
    assert(html.includes(`href="${c.path + destination}"${destination === section ? ' aria-current="page"' : ''}>${c.nav[index]}</a>`));
  }
  for (const [, href] of html.matchAll(/href="([^" ]+)"/g)) {
    if (!href.startsWith("/") && !href.startsWith("#")) continue;
    const url = new URL(href, "https://elevencapital.ltd" + path);
    if (url.pathname.endsWith("/")) {
      const destination = pages.get(url.pathname);
      assert(destination, `Missing route ${href} from ${path}`);
      if (url.hash) assert(destination.includes(`id="${url.hash.slice(1)}"`), `Broken anchor ${href}`);
    }
  }
}

// Product-only routes have their own language contract; company assertions above remain intact.
const unescape = text => text.replaceAll('&quot;','"').replaceAll('&lt;','<').replaceAll('&gt;','>').replaceAll('&amp;','&');
const visible = html => unescape(html.replace(/<head\b[^>]*>[\s\S]*?<\/head>/g,'').replace(/<script\b[^>]*>[\s\S]*?<\/script>/g,'').replace(/<[^>]+>/g,''));
for (const {lang,section,path} of yawmanaRoutes) {
  const html=pages.get(path), p=policies[lang];
  const expectedPolicyKeys=['privacy_policy_title','privacy_policy_updated','privacy_policy_intro',...policySections.flatMap(key=>[`privacy_policy_${key}_title`,`privacy_policy_${key}_body`])];
  assert.deepEqual(Object.keys(p).sort(),expectedPolicyKeys.sort(),'Complete policy snapshot required');
  assert(html.includes(`<html lang="${lang}" dir="${directionOf(lang)}">`),`Product reading direction: ${path}`);
  assert.equal((html.match(/<h1\b/g)||[]).length,1,`Product heading: ${path}`);
  assert(html.includes(`rel="canonical" href="https://elevencapital.ltd${path}"`));
  assert.deepEqual([...html.matchAll(/rel="alternate" hreflang="([^"]+)"/g)].map(m=>m[1]),[...productLanguages,'x-default']);
  for (const other of productLanguages) {
    assert(html.includes(`data-yawmana-language href="${productPath(other,section)}"`),`Product language continuity: ${path}`);
    assert(html.includes(`hreflang="${other}" href="https://elevencapital.ltd${productPath(other,section)}"`));
  }
  for (const destination of productSections) assert(html.includes(`href="${productPath(lang,destination)}"`));
  const ids=[...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]);
  assert.equal(ids.length,new Set(ids).size,`Duplicate product IDs: ${path}`);
  for (const [,href] of html.matchAll(/href="([^" ]+)"/g)) {
    if(!href.startsWith('/')&&!href.startsWith('#'))continue;
    const target=new URL(unescape(href),'https://elevencapital.ltd'+path);
    if(target.pathname.endsWith('/')) {
      const destination=pages.get(target.pathname);assert(destination,`Missing product route ${href}`);
      if(target.hash)assert(destination.includes(`id="${target.hash.slice(1)}"`));
    }
  }
  for (const [,asset] of html.matchAll(/(?:src|href)="(\/[^"#]*\.(?:png|css|js))"/g)) assert((await stat('dist'+asset)).isFile(),`Missing product asset ${asset}`);
  assert(!html.includes('<form')&&!html.includes('/api/'),'No automatic deletion/enquiry submission');
  assert(html.includes('<bdi dir="ltr">yawmana@elevencapital.ltd</bdi>'),'Readable request address');
  assert(html.includes('data-copy-email')&&html.includes('role="status"'),'Copy address feedback');
  if(section==='privacy') {
    const date=p.privacy_policy_updated.match(/\d{4}-\d{2}-\d{2}/)[0];
    assert(html.includes(`<bdi dir="ltr">${date}</bdi>`),'Policy date direction');
    for(const value of Object.values(p))assert(visible(html).includes(value),`Policy text drift: ${lang}: ${value.slice(0,45)}`);
    assert.equal((html.match(/class="product-policy-copy"/g)||[]).length,1);
    for(const key of policySections)assert(html.includes(`id="${key}"`));
  }
  if(section==='account-deletion') {
    const request=[...html.matchAll(/href="(mailto:[^"]+)"/g)].map(m=>new URL(unescape(m[1]))).find(url=>url.searchParams.get('body'));
    assert(request,'Deletion email draft missing');assert.equal(request.pathname,'yawmana@elevencapital.ltd');
    assert(request.searchParams.get('subject').includes(lang==='ar'?'يومنا':'Yawmana'));
    assert.equal(request.searchParams.get('body'),yawmanaCopy[lang].requestBody,'Deletion email draft must use the page language');
    for(const key of ['inApp','email','verify','effect','retain','timing','device'])assert(html.includes(`id="${key}-title"`),`Deletion explanation missing ${key}`);
  }
}
const productScript=await readFile('src/yawmana.js','utf8');
assert(!/\bfetch\s*\(|XMLHttpRequest|sendBeacon|WebSocket/.test(productScript),'Product pages must not submit data');

const css = await readFile("dist/styles.css", "utf8");
const manifest = JSON.parse(await readFile("public/assets/fonts/manifest.json", "utf8"));
for (const font of manifest.fonts) {
  assert(css.includes(font.file));
  assert((await stat("dist/assets/fonts/" + font.file)).size > 10000);
}
for (const c of Object.values(content)) {
  const suffix = ({en:'latin',es:'latin',fr:'latin',de:'latin','zh-Hant':'tc','zh-Hans':'sc',ja:'jp',ko:'kr',ar:'arabic'})[c.lang];
  const visibleText = sections.map(section => pages.get(c.path + section).replace(/<head\b[^>]*>[\s\S]*?<\/head>/g, "").replace(/<script\b[^>]*>[\s\S]*?<\/script>/g, "").replace(/<div class="language-options">[\s\S]*?<\/div>/g, "").replace(/<[^>]+>/g, "")).join("");
  const required = [...new Set(visibleText.match(/[\p{L}\p{M}\p{N}]/gu) || [])];
  for (const kind of ["sans", "serif"]) {
    const font = manifest.fonts.find(f => f.file === `${kind}-${suffix}.woff2`);
    assert(font, `Missing ${kind} ${suffix} font`);
    const missing = required.filter(character => !font.characters.includes(character));
    assert.equal(missing.length, 0, `Refresh ${font.file}: missing glyphs ${missing.join("")}`);
  }
}
for(const {lang,path} of yawmanaRoutes) {
  const required=[...new Set(visible(pages.get(path).replace(/<details class="language-picker product-languages">[\s\S]*?<\/details>/g,'')).match(/[\p{L}\p{M}\p{N}]/gu)||[])];
  for(const kind of ['sans','serif']) {
    if(!productFont[lang])continue;
    const font=manifest.fonts.find(f=>f.file===`${kind}-${productFont[lang]}.woff2`);
    const missing=required.filter(character=>!font.characters.includes(character));
    assert.equal(missing.length,0,`Product font ${font.file}: missing ${missing.join('')}`);
  }
}
const testToken = 'A'.repeat(43);
const validFragment = `#family=home_7&token=${testToken}`;
assert.deepEqual(parseInviteFragment(validFragment), { family: 'home_7', token: testToken });
assert.equal(parseInviteFragment(validFragment + '\n'), null, 'Trailing newlines must be rejected');
assert.equal(parseInviteFragment(`#family=bad%2Fid&token=${testToken}`), null, 'Encoded family IDs must be rejected');
assert.equal(parseInviteFragment(`#family=x&token=${testToken}&extra=1`), null, 'Extra fragment fields must be rejected');
assert.equal(inviteLink({ family: 'home_7', token: testToken }), `yawmana://family/home_7?token=${testToken}`);

class FakeElement {
  constructor(attributes = {}) { this.attributes = attributes; this.dataset = attributes.dataset || {}; this.disabled = Boolean(attributes.disabled); this.href = attributes.href || ''; this.textContent = ''; this.listeners = new Map(); }
  addEventListener(type, listener) { this.listeners.set(type, listener); }
  getAttribute(name) { return this.attributes[name] ?? null; }
  click() { const listener = this.listeners.get('click'); if (listener) return listener({ preventDefault: () => { this.prevented = true; } }); }
}
const openButton = new FakeElement({ disabled: true });
const copyButton = new FakeElement({ disabled: true, dataset: { copied: 'copied', copyFailed: 'copy failed' } });
const status = new FakeElement({ dataset: { invalid: 'invalid' } });
const url = new FakeElement();
const playAnchor = new FakeElement({ href: 'https://play.google.com/store/apps/details?id=ltd.elevencapital.yawmana' });
const language = new FakeElement({ href: '/ar/yawmana/invite/' });
const webAnchor = new FakeElement({ href: '/yawmana/app/' }); webAnchor.hidden = true;
const fakeDocument = { querySelector: selector => ({ '[data-invite-open]': openButton, '[data-invite-copy]': copyButton, '[data-invite-status]': status, '[data-invite-url]': url, '[data-invite-play]': playAnchor, '[data-invite-web]': webAnchor }[selector] || null), querySelectorAll: selector => selector === '[data-invite-language]' ? [language] : [], createRange: () => ({ selectNodeContents: () => {} }) };
const hashListeners = new Map();
const clipboardWrites = [];
const beacons = [];
const fakeWindow = { location: { origin: 'https://elevencapital.ltd', pathname: '/yawmana/invite/', hash: '', href: 'https://elevencapital.ltd/yawmana/invite/' }, navigator: { userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)', maxTouchPoints: 5, sendBeacon: (to, blob) => { beacons.push({ to, blob }); return true; }, clipboard: { writeText: async value => clipboardWrites.push(value) } }, getSelection: () => ({ removeAllRanges: () => {}, addRange: () => {} }), addEventListener: (type, listener) => hashListeners.set(type, listener), fetch: () => { throw new Error('network must not be used'); } };
initInvitePage(fakeDocument, fakeWindow);
assert(openButton.disabled && copyButton.disabled && status.textContent === 'invalid', 'Invalid invite must disable actions');
fakeWindow.location.hash = validFragment;
hashListeners.get('hashchange')();
assert(!openButton.disabled && !copyButton.disabled && url.textContent.endsWith(validFragment), 'Valid invite must enable actions and display the full link');
const beforeClick = fakeWindow.location.href;
await openButton.click();
assert.equal(fakeWindow.location.href, `yawmana://family/home_7?token=${testToken}`, 'Deep link only navigates after an explicit click');
fakeWindow.location.href = beforeClick;
await copyButton.click();
assert.deepEqual(clipboardWrites, [`https://elevencapital.ltd/yawmana/invite/${validFragment}`], 'Copy must preserve the complete invitation URL');
await language.click();
assert.equal(language.href, `/ar/yawmana/invite/${validFragment}`, 'Language switch must preserve the fragment');
// Play 按钮带上邀请作为安装来源，装好后首开直接加入；两次匿名计数里没有家庭编号和凭证。
assert.equal(playAnchor.href, `https://play.google.com/store/apps/details?id=ltd.elevencapital.yawmana&referrer=${encodeURIComponent(`family=home_7&token=${testToken}`)}`, 'Play link carries the invitation as install referrer');
await playAnchor.click();
const counted = await Promise.all(beacons.map(async b => ({ to: b.to, type: b.blob.type, body: JSON.parse(await b.blob.text()) })));
assert.deepEqual(counted.map(c => c.body.event), ['invite_page_opened', 'invite_play_clicked'], 'Page open and Play click are each counted once');
for (const c of counted) {
  assert.equal(c.to, METRICS_URL); assert.equal(c.type, 'text/plain');
  assert.deepEqual(Object.keys(c.body).sort(), ['event', 'language', 'platform', 'schema']);
  assert.deepEqual([c.body.platform, c.body.language], ['ios', 'en']);
  assert(!JSON.stringify(c.body).includes(testToken) && !JSON.stringify(c.body).includes('home_7'), 'Counts never carry the invitation');
}
// iPhone：显示「在浏览器中加入」并带上邀请，Play 按钮隐藏；安卓：只给 Play。
assert(!webAnchor.hidden && playAnchor.hidden && webAnchor.href === `/yawmana/app/${validFragment}`, 'iPhone gets the web app instead of Play');
{ const w = new FakeElement({ href: '/yawmana/app/' }), pl = new FakeElement({ href: 'https://play.google.com/store/apps/details?id=ltd.elevencapital.yawmana' }); w.hidden = true;
  const doc = { ...fakeDocument, querySelector: sel => ({ '[data-invite-web]': w, '[data-invite-play]': pl }[sel] || null) };
  initInvitePage(doc, { ...fakeWindow, location: { ...fakeWindow.location, hash: validFragment }, navigator: { ...fakeWindow.navigator, userAgent: 'Linux; Android 15', maxTouchPoints: 5 } });
  assert(w.hidden && !pl.hidden, 'Android keeps Play and hides the web app'); }
// 页面上没有网页版按钮时，iPhone 上的 Play 按钮不能被隐藏。
{ const pl = new FakeElement({ href: 'https://play.google.com/store/apps/details?id=ltd.elevencapital.yawmana' });
  const doc = { ...fakeDocument, querySelector: sel => ({ '[data-invite-play]': pl }[sel] || null) };
  initInvitePage(doc, { ...fakeWindow, location: { ...fakeWindow.location, hash: validFragment } });
  assert(!pl.hidden, 'iPhone keeps Play when the page has no web join button'); }
assert.equal(playLink('https://p/x?id=a&referrer=old', null), 'https://p/x?id=a');
assert.deepEqual(['ios', 'ios', 'android', 'other'], [platformOf({ userAgent: 'iPad' }), platformOf({ userAgent: 'Macintosh', maxTouchPoints: 5 }), platformOf({ userAgent: 'Linux; Android 15' }), platformOf({ userAgent: 'Macintosh', maxTouchPoints: 0 })]);
assert.deepEqual([pageLanguage('/yawmana/invite/'), pageLanguage('/zh-hans/yawmana/invite/'), pageLanguage('/xx/yawmana/invite/')], ['en', 'zh-hans', 'en']);
for (const {lang, path} of yawmanaInviteRoutes) {
  const html = await readFile(`dist${path}index.html`, 'utf8');
  assert(html.includes('<meta name="robots" content="noindex, nofollow">') && html.includes('<meta name="referrer" content="no-referrer">'));
  assert(html.includes('data-invite-open') && html.includes('data-invite-copy') && html.includes('disabled'));
  if (webAppBuilt()) {
    assert(html.includes('<a class="invite-play invite-web" data-invite-web href="/yawmana/app/" hidden>'), 'Web join hidden by default: ' + path);
    assert(existsSync('dist/yawmana/app/index.html') && existsSync('dist/yawmana/app/sw.js'), 'Web join button needs the built web app and its service worker: ' + path);
  } else {
    assert(!html.includes('data-invite-web'), 'No web join button without a built web app: ' + path);
    const play = html.split('<a ').find(part => part.includes('data-invite-play'));
    assert(play && !play.split('>')[0].includes('hidden'), 'Play stays visible without a web app: ' + path);
  }
  assert(html.includes('https://play.google.com/store/apps/details?id=ltd.elevencapital.yawmana'));
  for (const other of productLanguages) assert(html.includes(`data-invite-language href="${invitePath(other)}"`), `Invite language continuity: ${path}`);
  assert(html.includes(`<html lang="${lang}" dir="${directionOf(lang)}">`), `Invite reading direction: ${path}`);
  assert(!/<form|fetch\s*\(|XMLHttpRequest|sendBeacon|WebSocket/.test(html));
  for (const [, asset] of html.matchAll(/(?:src|href)="(\/[^"#]*\.(?:css|js))"/g)) assert((await stat('dist' + asset)).isFile(), `Missing invite asset ${asset}`);
}
// 「分享今天的分工」落地页：每种语言都有，不收录、无脚本，Play 按钮带 WhatsApp 来源。
assert.equal(yawmanaTodayRoutes.length, yawmanaLanguages.length);
for (const {lang, path} of yawmanaTodayRoutes) {
  const html = await readFile(`dist${path}index.html`, 'utf8');
  assert(html.includes('<meta name="robots" content="noindex, nofollow">'), `Today page noindex: ${path}`);
  assert(html.includes(todayPlayUrl.replaceAll('&', '&amp;')) && todayPlayUrl.includes('referrer=utm_source%3Dwhatsapp'), `Today Play referrer: ${path}`);
  assert(html.includes(`<html lang="${lang}" dir="${directionOf(lang)}">`) && html.includes(todayCopy[lang].title), `Today copy: ${path}`);
  for (const other of productLanguages) assert(html.includes(`data-today-language href="${todayPath(other)}"`), `Today language continuity: ${path}`);
  assert(!/<script|<form|fetch\s*\(|XMLHttpRequest|sendBeacon|WebSocket/.test(html), `Today page stays static: ${path}`);
  for (const [, asset] of html.matchAll(/(?:src|href)="(\/[^"#]*\.(?:css|js))"/g)) assert((await stat('dist' + asset)).isFile(), `Missing today asset ${asset}`);
}
const inviteScript = await readFile('src/yawmana-invite.js', 'utf8');
// 只许向统计地址发匿名计数（上面已逐条核对内容），不许别的网络请求。
assert(!/XMLHttpRequest|WebSocket/.test(inviteScript) && [...inviteScript.matchAll(/(?:fetch|sendBeacon)\?*\.?\(([^,]+),/g)].every(m => m[1].trim() === 'METRICS_URL'), 'Invite page only sends anonymous counts');
for(const [label,suffix] of yawmanaLanguages.filter(l=>productFont[l.lang]).map(l=>[l.label,productFont[l.lang]])) {
  const font=manifest.fonts.find(f=>f.file===`sans-${suffix}.woff2`);
  assert([...label].every(character=>font.characters.includes(character)),'Language label font coverage');
}
// Android App Links: the invitation pages open Yawmana only for the Play app-signing and upload certificates.
const assetLinks = JSON.parse(await readFile('dist/.well-known/assetlinks.json', 'utf8'));
assert.equal(assetLinks.length, 1, 'One Android statement');
assert.deepEqual(assetLinks[0].relation, ['delegate_permission/common.handle_all_urls']);
assert.equal(assetLinks[0].target.namespace, 'android_app');
assert.equal(assetLinks[0].target.package_name, 'ltd.elevencapital.yawmana');
const fingerprints = assetLinks[0].target.sha256_cert_fingerprints;
assert(fingerprints.length >= 2 && fingerprints.every(f => /^([0-9A-F]{2}:){31}[0-9A-F]{2}$/.test(f)), 'Upper-case colon SHA-256 fingerprints');
assert(fingerprints.includes('9E:9C:2A:B4:A0:2D:2C:B0:CF:63:E7:63:11:E6:5C:51:51:2B:69:30:72:2D:9B:FE:FC:80:17:4A:EC:1B:BB:3F'), 'Play app signing certificate');
assert(fingerprints.includes('1B:A0:E8:5C:CB:63:16:50:B9:E8:D7:4C:D0:FE:17:13:9B:06:56:E9:91:9C:CB:16:8C:BC:67:7E:FF:8D:F6:0D'), 'Upload certificate');
const sitemap = await readFile("dist/sitemap.xml", "utf8");
for (const path of pages.keys()) assert(sitemap.includes(`<loc>https://elevencapital.ltd${path}</loc>`));
console.log(
  `${pages.size} pages passed: translation completeness, routes, reading direction, language order, headings, fonts and assets.`,
);

// 登录转发路径 /__/auth/ 要允许同源嵌入（SAMEORIGIN），其余页面保持 DENY。
{ const headers = JSON.parse(await readFile('vercel.json', 'utf8')).headers;
  const frame = source => headers.find(h => h.source === source)?.headers.find(h => h.key === 'X-Frame-Options')?.value;
  assert.equal(frame('/((?!__/auth/).*)'), 'DENY');
  assert.equal(frame('/__/auth/(.*)'), 'SAMEORIGIN');
  assert(!headers.some(h => h.source === '/(.*)'), 'No catch-all header rule may cover /__/auth/'); }
