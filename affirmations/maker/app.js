// Affirmation maker prototype: Choose → Make it yours → Use it. Plain JS, no build step.
const $ = (s, el = document) => el.querySelector(s)
const $$ = (s, el = document) => [...el.querySelectorAll(s)]
const h = (tag, props = {}, ...kids) => {
  const el = document.createElement(tag)
  for (const [k, v] of Object.entries(props)) {
    if (k === 'class') el.className = v
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v)
    else if (v !== false && v != null) el.setAttribute(k, v === true ? '' : v)
  }
  for (const kid of kids.flat()) if (kid != null) el.append(kid)
  return el
}
const curly = s => s.replace(/'/g, '’')
// Live, the page is /affirmations/ and its files are in /affirmations/maker/ (set by <meta name="maker-base">).
const BASE = document.querySelector('meta[name="maker-base"]')?.content || ''
const API = '/api/affirmations'
// Google Analytics events (gtag is on the live page only). Never sends the words people write.
function track(name, params = {}) { try { window.gtag?.('event', name, params) } catch {} }

const GROUNDS = { blush: '#fbeeee', butter: '#fff5cc', mint: '#dcf4e3', lilac: '#ece6ff', sky: '#e0f2ff', paper: '#fffdfb' }
const INK = '#2e2440', CREAM = '#fff9ee'
const SIZES = { lock: [1290, 2796], story: [1080, 1920] }
const MAX_LINES = 30
const STARTERS = ['I am', 'I can', 'I choose', 'I am learning to', 'I allow myself to', 'I am grateful for', 'Today I']
// Words people use for how they feel or what's happening, so search finds collections that don't contain the word itself.
const FEELINGS = [
  [/anx|stress|worr|panic|nervous|overwhelm|overthink/, ['anxiety', 'calm']],
  [/tired|exhaust|burn|sleep|rest|insomnia/, ['sleep', 'healing']],
  [/behind|stuck|lost|progress|direction|lazy|procrast/, ['motivation', 'confidence']],
  [/enough|worth|insecur|ugly|doubt|esteem/, ['self-love', 'confidence']],
  [/lonel|alone/, ['self-love', 'hard-days']],
  [/money|debt|broke|rich|wealth|abundan/, ['money']],
  [/heartbr|breakup|break up|divorce|grief|griev|\bex\b|loss/, ['letting-go', 'healing', 'hard-days']],
  [/fresh|begin|new start/, ['new-year', 'new-moon', 'new-month']],
  [/thank|grateful/, ['gratitude']],
  [/sad|depress|\bdown\b|\blow\b|hopeless/, ['hard-days', 'happiness', 'mental-health']],
  [/anger|angry|forgiv|resent/, ['letting-go', 'calm']],
  [/pregnan|baby|birth|labou?r/, ['pregnancy']],
  [/exam|test|study|school/, ['exams', 'students']],
  [/husband|wife|boyfriend|girlfriend|partner|\bher\b|\bhim\b|spouse/, ['partner']],
  [/\bson\b|daughter|child|toddler/, ['kids']],
  [/job|career|boss|work/, ['success-at-work', 'confidence']],
]
// Short scene searches work best (object nouns return shopping results). Keys are collection ids, then doors.
const PHOTO_TRY = {
  'new-moon': ['starry night sky', 'crescent moon', 'candle at night'],
  'sleep': ['moon over lake', 'night sky', 'soft bedroom light'],
  'new-year': ['sunrise over sea', 'fireworks', 'snowy morning'],
  'morning': ['morning coffee', 'sunrise window', 'sunflowers'],
  'today': ['morning sky', 'sunflowers', 'lake sunrise'],
  'money': ['wheat field sunset', 'golden hour field', 'sunlit garden'],
  'love': ['pink flowers', 'pink sunset', 'cherry blossom'],
  'partner': ['holding hands', 'pink sunset', 'wildflower meadow'],
  'self-love': ['pink flowers', 'sunlight through window', 'cherry blossom'],
  'success-at-work': ['city sunrise', 'desk by window', 'mountain top'],
  'pregnancy': ['soft morning light', 'spring blossom', 'calm sea'],
  'kids': ['rainbow', 'kids playing park', 'balloons sky'],
  'biblical': ['light through clouds', 'sunrise clouds', 'wheat field'],
  'louise-hay': ['sunlit garden', 'pink sky', 'roses'],
  'feel': ['lake sunrise', 'forest path light', 'rain on window'],
  'want': ['mountain sunrise', 'open road', 'golden hour field'],
  'going': ['sunrise over sea', 'open road', 'spring flowers'],
  'time': ['morning sky', 'night sky', 'sunrise window'],
  'who': ['wildflower meadow', 'sunny park', 'pink sunset'],
  'practice': ['calm sea dusk', 'lotus flower', 'mountain lake'],
  'start': ['lake sunrise', 'flowers', 'night sky'],
}

// ---------- state ----------
const DEFAULT = { mine: [], format: 'lock', layout: 'one', current: 0, bg: { kind: 'colour', colour: 'blush', hills: false },
  dim: 45, font: 'lora', align: 'center', position: 'middle', size: 100, showClock: true }
let S = load()
let DATA = null // collections.json: { doors: [{ key, name, collections: [...] }], aliases }
const COL = {} // collection id → collection
let photoImg = null // HTMLImageElement for the current photo background
let hillsImg = null
let step = 'choose'

function load() {
  try {
    const s = JSON.parse(localStorage.getItem('affirmations.v1') || 'null')
    return s ? { ...DEFAULT, ...s, bg: s.bg?.kind === 'own' && !s.bg.data ? DEFAULT.bg : (s.bg || DEFAULT.bg) } : { ...DEFAULT }
  } catch { return { ...DEFAULT } }
}
function save() {
  try { localStorage.setItem('affirmations.v1', JSON.stringify(S)) } catch {
    try { localStorage.setItem('affirmations.v1', JSON.stringify({ ...S, bg: S.bg.kind === 'own' ? DEFAULT.bg : S.bg })) } catch {}
  }
}
const has = text => S.mine.some(m => m.text === text)

// ---------- steps ----------
function setStep(name) {
  if (name !== 'choose' && !S.mine.length) name = 'choose'
  if (step !== name) track('step_viewed', { step: name, lines: S.mine.length })
  step = name
  for (const id of ['choose', 'make', 'use']) $('#' + id).hidden = id !== name
  document.body.dataset.step = name
  $$('.steps button').forEach(b => {
    b.toggleAttribute('aria-current', b.dataset.go === name)
    if (b.dataset.go === name) b.setAttribute('aria-current', 'step')
    b.disabled = b.dataset.go !== 'choose' && !S.mine.length
  })
  updatePhoneNext()
  if (name === 'make') { renderMake(); drawPreview() }
  if (name === 'use') drawFinal()
  window.scrollTo(0, 0)
}
document.addEventListener('click', e => {
  const go = e.target.closest('[data-go]')
  if (go) setStep(go.dataset.go)
})

// ---------- 1. choose ----------
function renderStarters() {
  const box = $('#starters')
  box.replaceChildren('Or start with ', ...STARTERS.slice(1).map(s => h('button', { type: 'button', onclick: () => {
    const input = $('#write-input')
    input.value = s + ' '
    input.focus()
    input.setSelectionRange(input.value.length, input.value.length)
    tip()
  } }, s + '…')))
}

function tip() {
  const v = $('#write-input').value.trim()
  const t = $('#write-tip')
  const words = v.split(/\s+/).filter(Boolean).length
  if (!v || words < 3) return (t.textContent = '')
  if (/\b(not|don['’]?t|do not|never|no longer|stop|won['’]?t|can['’]?t)\b/i.test(v)) t.textContent = 'Try writing what you want, like “I feel calm”.'
  else if (/\b(will|going to|someday|one day)\b/i.test(v)) t.textContent = 'Try writing it as if it’s already true, like “I am” in place of “I will”.'
  else if (/\b(should|must|have to)\b/i.test(v)) t.textContent = 'Try a kinder word than “should”, like “I choose to”.'
  else if (v.length > 90) t.textContent = 'Shorter lines are easier to remember.'
  else t.textContent = ''
}
$('#write-input').addEventListener('input', tip)
$('#write-form').addEventListener('submit', e => {
  e.preventDefault()
  let v = $('#write-input').value.trim().replace(/\s+/g, ' ').replace(/[.…]+$/, '')
  if (!v || STARTERS.includes(v)) return
  v = v[0].toUpperCase() + v.slice(1)
  add({ text: v, from: null })
  track('own_line_added')
  $('#write-input').value = ''
  $('#write-tip').textContent = 'Added to your affirmations.'
})

function add(item) {
  if (has(item.text)) return
  if (S.mine.length >= MAX_LINES) return flash(`You can keep up to ${MAX_LINES} lines.`)
  S.mine.push(item)
  if (item.from) track('line_picked', { collection: item.from })
  changed()
}
function remove(text) {
  S.mine = S.mine.filter(m => m.text !== text)
  S.current = Math.min(S.current, Math.max(0, S.mine.length - 1))
  changed()
}
function toggle(item) { has(item.text) ? remove(item.text) : add(item) }
function changed() {
  save()
  renderTray()
  $$('.line').forEach(b => b.setAttribute('aria-pressed', String(has(b.dataset.text))))
  $$('.topic').forEach(b => {
    const n = b.dataset.group ? S.mine.filter(m => COL[m.from]?.group === b.dataset.group).length : S.mine.filter(m => m.from === b.dataset.slug).length
    $('.picked-n', b).textContent = n ? `${n} picked` : ''
  })
  $$('.steps button').forEach(b => (b.disabled = b.dataset.go !== 'choose' && !S.mine.length))
  updatePhoneNext()
}
function flash(msg) { $('#write-tip').textContent = msg }

function renderTray() {
  const n = S.mine.length
  $('#tray-count').textContent = n ? `${n} ${n === 1 ? 'line' : 'lines'}` : ''
  $('#tray-empty').hidden = !!n
  $('#to-make').disabled = !n
  $('#mine').replaceChildren(...S.mine.map(m => h('li', {}, h('span', {}, curly(m.text)),
    h('button', { type: 'button', 'aria-label': 'Remove', onclick: () => remove(m.text) }, '×'))))
}
$('#to-make').addEventListener('click', () => setStep('make'))
function updatePhoneNext() {
  const n = S.mine.length
  $('#phone-next').hidden = !(step === 'choose' && n && matchMedia('(max-width: 860px)').matches)
  $('#phone-count').textContent = `${n} ${n === 1 ? 'line' : 'lines'} picked`
}
addEventListener('resize', updatePhoneNext)

function lineButton(text, from, note) {
  return h('li', {}, h('button', { type: 'button', class: 'line', 'data-text': text, 'aria-pressed': String(has(text)),
    onclick: () => toggle({ text, from }) }, h('span', { class: 'tick', 'aria-hidden': 'true' }, '✓'),
    h('span', {}, curly(text), note ? h('small', {}, note) : null)))
}

// Home: "Write your own" box, then sections of topics. Each card names the topic and shows a real line from it.
// Collections that share a group (Chakras, Days of the week) get one card that opens the group.
const SHOW = 6
function topicCard(c) {
  return h('button', { type: 'button', class: 'topic', 'data-slug': c.id, onclick: () => openCollection(c.id) },
    h('b', {}, c.label), h('q', {}, curly(c.preview || c.lines[0]?.text || '')), h('span', { class: 'picked-n' }))
}
function groupCard(name, cols) {
  return h('button', { type: 'button', class: 'topic', 'data-group': name, onclick: () => openGroup(name) },
    h('b', {}, name), h('q', {}, curly(cols[0].preview || cols[0].lines[0]?.text || '')), h('span', { class: 'count' }, `${cols.length} sets`), h('span', { class: 'picked-n' }))
}
function renderHome() {
  $('#sections').replaceChildren(...DATA.doors.map(d => {
    const cols = d.key === 'start' ? DATA.popular.map(id => COL[id]) : d.collections
    const cards = [], groups = new Set()
    for (const c of cols) {
      if (c.group && d.key !== 'start') {
        if (!groups.has(c.group)) { groups.add(c.group); cards.push(groupCard(c.group, cols.filter(x => x.group === c.group))) }
      } else cards.push(topicCard(c))
    }
    const grid = h('div', { class: 'topics' }, cards)
    const show = d.key === 'start' || cards.length <= SHOW + 1 ? cards.length : SHOW  // never hide just one card
    cards.slice(show).forEach(el => (el.hidden = true))
    const more = cards.length > show ? h('button', { type: 'button', class: 'link show-all', onclick: e => { cards.forEach(el => (el.hidden = false)); e.currentTarget.remove() } }, `Show all ${cards.length}`) : null
    return h('section', { class: 'section' + (d.key === 'start' ? ' popular' : '') }, h('h2', {}, d.name), grid, more)
  }))
}
function openGroup(name) {
  showView('group-view')
  $('#group-title').textContent = name
  $('#group-topics').replaceChildren(...Object.values(COL).filter(c => c.group === name).map(topicCard))
  currentGroup = name
  changed()
}

let backTo = 'list-view', currentGroup = null
function showView(id) {
  for (const v of ['list-view', 'group-view', 'set-view']) $('#' + v).hidden = v !== id
  window.scrollTo(0, 0)
}
$$('[data-back]').forEach(b => b.addEventListener('click', () => showView(b.closest('#set-view') ? backTo : 'list-view')))

function showList(title, items, source) {
  showView('set-view')
  $('#set-title').textContent = title
  $('#set-back').textContent = backTo === 'group-view' && currentGroup ? `← ${currentGroup}` : '← All affirmations'
  const src = $('#set-source')
  src.replaceChildren(...(source ? ['From our post ', h('a', { href: source.url, target: '_blank', rel: 'noopener' }, source.title)] : []))
  src.hidden = !source
  $('#set-lines').replaceChildren(...items.map(i => lineButton(i.text, i.from, i.note)))
  $('#set-all').onclick = () => {
    const all = items.every(i => has(i.text))
    items.forEach(i => (all ? has(i.text) && remove(i.text) : add({ text: i.text, from: i.from })))
  }
}
// fromPost: the blog post the reader came from (utm_campaign). Its lines go first, and its title is the source link.
function openCollection(id, fromPost) {
  const c = COL[id]
  if (!c) return
  backTo = !fromPost && !$('#group-view').hidden ? 'group-view' : 'list-view'
  track('collection_opened', { collection: id, from: fromPost || (backTo === 'group-view' ? 'group' : 'browse') })
  const post = c.posts.find(p => p.slug === fromPost) || c.posts[0]
  const lines = [...c.lines].sort((a, b) => (b.post === post.slug) - (a.post === post.slug))
  showList(c.name, lines.map(l => ({ text: l.text, from: c.id })), post)
}

let searchTimer = null
$('#search').addEventListener('input', e => {
  const q = e.target.value.trim().toLowerCase()
  clearTimeout(searchTimer)
  if (q.length > 1) searchTimer = setTimeout(() => track('search', { search_term: q.slice(0, 60) }), 1500)
  const box = $('#search-results')
  $('#home').hidden = !!q
  box.hidden = !q
  if (!q) return
  const hits = []
  const feel = new Set(FEELINGS.filter(([rx]) => rx.test(q)).flatMap(([, ids]) => ids))
  for (const c of Object.values(COL)) {
    const hit = c.name.toLowerCase().includes(q) || (c.group || '').toLowerCase().includes(q) || feel.has(c.id)
    for (const l of c.lines) if (hit || l.text.toLowerCase().includes(q)) hits.push({ text: l.text, from: c.id, note: c.name })
  }
  const seen = new Set()
  const uniq = hits.filter(x => !seen.has(x.text) && seen.add(x.text)).slice(0, 80)
  box.replaceChildren(h('p', {}, uniq.length ? `${uniq.length}${uniq.length === 80 ? '+' : ''} lines` : 'Nothing found. Try another word, or write your own.'),
    h('ul', { class: 'lines' }, uniq.map(i => lineButton(i.text, i.from, i.note))))
})

// ---------- 2. make it yours ----------
function pressed(groupSel, attr, value) { $$(groupSel + ' button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset[attr] === value))) }

function renderMake() {
  pressed('#layout', 'layout', S.layout)
  pressed('#fonts', 'font', S.font)
  pressed('#align', 'align', S.align)
  pressed('#position', 'position', S.position)
  $$('.formats button').forEach(b => b.setAttribute('aria-selected', String(b.dataset.format === S.format)))
  $('#size').value = S.size
  $('#dim').value = S.dim
  $('#show-clock').checked = S.showClock
  const tab = S.bg.kind === 'colour' ? 'colour' : S.bg.kind
  showBgTab(tab)
  renderSwatches()
  renderEditLines()
  renderPhotoTry()
  updatePhotoControls()
  $('#frame').classList.toggle('story', S.format === 'story')
}

function renderEditLines() {
  S.current = Math.min(S.current, S.mine.length - 1)
  $('#pager').hidden = S.layout !== 'one' || S.mine.length < 2
  $('#line-of').textContent = `Line ${S.current + 1} of ${S.mine.length}`
  $('#edit-lines').replaceChildren(...S.mine.map((m, i) => h('li', { class: i === S.current && S.layout === 'one' ? 'current' : '' },
    h('input', { value: curly(m.text), 'aria-label': `Line ${i + 1}`, onfocus: () => { if (S.current !== i) { S.current = i; save(); drawPreview(); markCurrent() } },
      oninput: e => { m.text = e.target.value; save(); drawPreview(); renderTray() } }),
    h('button', { type: 'button', 'aria-label': 'Remove line', onclick: () => { remove(m.text); if (!S.mine.length) return setStep('choose'); renderEditLines(); drawPreview() } }, '×'))))
}
function markCurrent() {
  $$('#edit-lines li').forEach((li, i) => li.classList.toggle('current', i === S.current && S.layout === 'one'))
  $('#line-of').textContent = `Line ${S.current + 1} of ${S.mine.length}`
}
$('#prev-line').onclick = () => { S.current = (S.current - 1 + S.mine.length) % S.mine.length; save(); markCurrent(); drawPreview() }
$('#next-line').onclick = () => { S.current = (S.current + 1) % S.mine.length; save(); markCurrent(); drawPreview() }

const bind = (sel, attr, key) => $(sel).addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return
  S[key] = b.dataset[attr]; save(); pressed(sel, attr, S[key]); if (key === 'layout') renderEditLines(); drawPreview()
})
bind('#layout', 'layout', 'layout'); bind('#fonts', 'font', 'font'); bind('#align', 'align', 'align'); bind('#position', 'position', 'position')
$('#size').addEventListener('input', e => { S.size = +e.target.value; save(); drawPreview() })
$('#dim').addEventListener('input', e => { S.dim = +e.target.value; save(); drawPreview() })
$('#show-clock').addEventListener('change', e => { S.showClock = e.target.checked; save(); drawPreview() })
$$('.formats button').forEach(b => b.addEventListener('click', () => {
  S.format = b.dataset.format; save(); renderMake(); drawPreview()
}))

function showBgTab(tab) {
  pressed('#bg-tabs', 'bg', tab)
  $$('.bg-panel').forEach(p => (p.hidden = p.dataset.panel !== tab))
  if (tab === 'photo' && !$('#photos').children.length) {
    const first = $('#photo-try button'); if (first) first.click()
  }
}
$('#bg-tabs').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return
  showBgTab(b.dataset.bg)
  if (b.dataset.bg === 'colour' && S.bg.kind !== 'colour') { S.bg = { kind: 'colour', colour: 'blush', hills: false }; photoImg = null; save(); renderSwatches(); updatePhotoControls(); drawPreview() }
})

function renderSwatches() {
  const cur = S.bg.kind === 'colour' ? S.bg : null
  const items = []
  for (const hills of [false, true]) for (const [name, hex] of Object.entries(GROUNDS)) {
    if (hills && !['blush', 'sky', 'butter', 'paper'].includes(name)) continue
    items.push(h('button', { type: 'button', class: 'swatch' + (hills ? ' hills' : ''), style: `background:${hex}`,
      'aria-label': name + (hills ? ' with hills' : ''), 'aria-pressed': String(!!cur && cur.colour === name && !!cur.hills === hills),
      onclick: () => { S.bg = { kind: 'colour', colour: name, hills }; photoImg = null; save(); renderSwatches(); updatePhotoControls(); drawPreview() } }))
  }
  $('#swatches').replaceChildren(...items)
}

function suggestions() {
  const first = S.mine.find(m => m.from)
  if (!first) return ['lake sunrise', 'flowers', 'night sky']
  return PHOTO_TRY[first.from] || PHOTO_TRY[COL[first.from]?.door] || PHOTO_TRY.start
}
function renderPhotoTry() {
  $('#photo-try').replaceChildren(h('span', { class: 'small', style: 'margin:0;align-self:center' }, 'Try'),
    ...suggestions().map(q => h('button', { type: 'button', onclick: () => { $('#photo-q').value = q; searchPhotos(q, 1) } }, q)))
}

let photoPage = 1, photoQuery = ''
let PRESET = {} // suggested searches, saved ahead of time (photos.json) because Openverse is slow
async function searchPhotos(q, page) {
  photoQuery = q; photoPage = page
  if (page === 1) track('photo_searched', { query: q.slice(0, 60) })
  const status = $('#photo-status')
  status.textContent = 'Searching…'
  if (page === 1) $('#photos').replaceChildren()
  try {
    const r = await (page === 1 && PRESET[q.toLowerCase()] ? Promise.resolve(new Response(JSON.stringify(PRESET[q.toLowerCase()]))) : fetch(`${API}/photos?q=${encodeURIComponent(q)}&page=${page}`))
    const d = await r.json()
    if (!r.ok) throw new Error(d.error)
    for (const p of d.results) {
      $('#photos').append(h('button', { type: 'button', 'aria-pressed': String(S.bg.id === p.id), 'aria-label': `Photo by ${p.credit}`, onclick: e => usePhoto(p, e.currentTarget) },
        h('img', { src: p.thumb, alt: '', loading: 'lazy', referrerpolicy: 'no-referrer', onerror: e => e.target.parentElement.remove() })))
    }
    status.textContent = d.results.length || page > 1 ? `Free photos from ${d.source}.` : 'No photos found. Try a simpler search, like “lake” or “flowers”.'
    $('#photo-more').hidden = !d.more
  } catch (err) {
    status.textContent = 'Photo search isn’t working right now. You can still use your own photo.'
  }
}
$('#photo-form').addEventListener('submit', e => { e.preventDefault(); const q = $('#photo-q').value.trim(); if (q) searchPhotos(q, 1) })
$('#photo-more').addEventListener('click', () => searchPhotos(photoQuery, photoPage + 1))

function loadImage(src) {
  return new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src })
}
async function usePhoto(p, btn) {
  $('#photo-status').textContent = 'Loading the photo…'
  try {
    const img = await loadImage(`${API}/image?url=${encodeURIComponent(p.full)}`)
    photoImg = img
    S.bg = { kind: 'photo', id: p.id, src: p.full, credit: p.credit, creditUrl: p.creditUrl, license: p.license, fx: .5, fy: .5 }
    save()
    $$('#photos button').forEach(b => b.setAttribute('aria-pressed', String(b === btn)))
    $('#photo-status').textContent = ''
    track('photo_used', { source: 'search', query: photoQuery })
    updatePhotoControls(); renderSwatches(); drawPreview()
  } catch { $('#photo-status').textContent = 'That photo didn’t load. Try another one.' }
}

async function useFile(file) {
  if (!file || !file.type.startsWith('image/')) return
  const url = URL.createObjectURL(file)
  const img = await loadImage(url)
  // Keep a resized copy so it survives a reload.
  const scale = Math.min(1, 2000 / Math.max(img.width, img.height))
  const c = document.createElement('canvas')
  c.width = Math.round(img.width * scale); c.height = Math.round(img.height * scale)
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height)
  const data = c.toDataURL('image/jpeg', .86)
  URL.revokeObjectURL(url)
  photoImg = await loadImage(data)
  S.bg = { kind: 'own', data, fx: .5, fy: .5 }
  track('photo_used', { source: 'own' })
  save(); updatePhotoControls(); renderSwatches(); drawPreview()
}
$('#file').addEventListener('change', e => useFile(e.target.files[0]))
const drop = $('#drop')
drop.addEventListener('dragover', e => { e.preventDefault(); drop.classList.add('over') })
drop.addEventListener('dragleave', () => drop.classList.remove('over'))
drop.addEventListener('drop', e => { e.preventDefault(); drop.classList.remove('over'); useFile(e.dataTransfer.files[0]) })
document.addEventListener('paste', e => {
  if (step !== 'make') return
  const f = [...(e.clipboardData?.files || [])].find(f => f.type.startsWith('image/'))
  if (f) { e.preventDefault(); showBgTab('own'); useFile(f) }
})

function updatePhotoControls() {
  const photo = S.bg.kind !== 'colour'
  $('#photo-controls').hidden = !photo
  $('#drag-hint').hidden = !photo
  $('#frame').classList.toggle('draggable', photo)
  const c = $('#credit')
  c.replaceChildren()
  if (S.bg.kind === 'photo') c.append('Photo by ', h('a', { href: S.bg.creditUrl, target: '_blank', rel: 'noopener' }, S.bg.credit), `, ${S.bg.license}`)
}

// Drag the photo inside the frame.
;(() => {
  const cv = $('#preview')
  let last = null
  cv.addEventListener('pointerdown', e => { if (S.bg.kind === 'colour' || !photoImg) return; last = [e.clientX, e.clientY]; cv.setPointerCapture(e.pointerId) })
  cv.addEventListener('pointermove', e => {
    if (!last) return
    const [W, H] = [cv.clientWidth, cv.clientHeight]
    const sc = Math.max(W / photoImg.width, H / photoImg.height)
    const ox = photoImg.width * sc - W, oy = photoImg.height * sc - H
    if (ox > 1) S.bg.fx = Math.min(1, Math.max(0, S.bg.fx - (e.clientX - last[0]) / ox))
    if (oy > 1) S.bg.fy = Math.min(1, Math.max(0, S.bg.fy - (e.clientY - last[1]) / oy))
    last = [e.clientX, e.clientY]
    drawPreview()
  })
  const end = () => { if (last) { last = null; save() } }
  cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end)
})()

// ---------- drawing ----------
function fontFor(px) {
  if (S.font === 'lora-italic') return `italic 400 ${px}px Lora`
  if (S.font === 'inter') return `500 ${px}px Inter`
  return `500 ${px}px Lora`
}
function wrap(ctx, text, max) {
  const out = []
  for (const para of text.split('\n')) {
    let line = ''
    for (const w of para.split(/\s+/).filter(Boolean)) {
      const t = line ? line + ' ' + w : w
      if (ctx.measureText(t).width > max && line) { out.push(line); line = w } else line = t
    }
    if (line) out.push(line)
  }
  return out
}

function draw(canvas, format, W, H) {
  canvas.width = W; canvas.height = H
  const ctx = canvas.getContext('2d')
  const onPhoto = S.bg.kind !== 'colour' && photoImg
  // background
  ctx.fillStyle = GROUNDS[S.bg.colour] || GROUNDS.blush
  ctx.fillRect(0, 0, W, H)
  if (onPhoto) {
    const sc = Math.max(W / photoImg.width, H / photoImg.height)
    const dw = photoImg.width * sc, dh = photoImg.height * sc
    ctx.drawImage(photoImg, -(dw - W) * (S.bg.fx ?? .5), -(dh - H) * (S.bg.fy ?? .5), dw, dh)
    ctx.fillStyle = `rgba(48, 30, 8, ${S.dim / 100})`
    ctx.fillRect(0, 0, W, H)
  } else if (S.bg.hills && hillsImg) {
    ctx.drawImage(hillsImg, 0, H * .8, W, H * .2)
  }
  // text box
  const lock = format === 'lock'
  const top = H * (lock ? .3 : .13), bottom = H * (lock ? (S.bg.hills && !onPhoto ? .78 : .86) : (S.bg.hills && !onPhoto ? .78 : .82))
  const centreY = S.position === 'lower' ? H * (lock ? .68 : .64) : H * (lock ? .52 : .46)
  const left = W * .1, boxW = W * .8
  const lines = S.mine.map(m => curly(m.text.trim())).filter(Boolean)
  if (!lines.length) return
  const items = S.layout === 'one' ? [lines[Math.min(S.current, lines.length - 1)]] : lines
  let px = (S.layout === 'one' ? .085 : (items.length > 6 ? .042 : .052)) * W * S.size / 100
  let laid
  for (let i = 0; i < 40; i++) {
    ctx.font = fontFor(px)
    const lh = px * 1.3, gap = px * .75
    const blocks = items.map(t => wrap(ctx, t, boxW))
    const total = blocks.reduce((a, b) => a + b.length * lh, 0) + gap * (blocks.length - 1)
    laid = { blocks, lh, gap, total }
    if (total <= bottom - top) break
    px *= .94
  }
  let y = Math.min(Math.max(centreY - laid.total / 2, top), bottom - laid.total)
  ctx.fillStyle = onPhoto ? CREAM : INK
  ctx.textBaseline = 'top'
  ctx.textAlign = S.align === 'left' ? 'left' : 'center'
  const x = S.align === 'left' ? left : W / 2
  if (onPhoto) { ctx.shadowColor = 'rgba(30, 18, 4, .35)'; ctx.shadowBlur = px * .25 }
  for (const block of laid.blocks) {
    for (const l of block) { ctx.fillText(l, x, y); y += laid.lh }
    y += laid.gap
  }
  ctx.shadowBlur = 0
  // credit on the story, which people share
  if (format === 'story' && S.bg.kind === 'photo') {
    ctx.font = `500 ${W * .022}px Inter`
    ctx.fillStyle = 'rgba(255, 249, 238, .8)'
    ctx.textAlign = 'center'
    ctx.fillText(`Photo: ${S.bg.credit}, ${S.bg.license}`, W / 2, H * .955)
  }
}

function drawPreview() {
  if (step !== 'make') return
  const cv = $('#preview')
  const [W0, H0] = SIZES[S.format]
  const scale = Math.min(1, (cv.clientHeight * devicePixelRatio) / H0) || .5
  draw(cv, S.format, Math.round(W0 * scale), Math.round(H0 * scale))
  const clock = $('#clock')
  clock.hidden = S.format !== 'lock' || !S.showClock
  clock.classList.toggle('dark', S.bg.kind === 'colour')
  $('.date', clock).textContent = new Date().toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })
}
function drawFinal() {
  const cv = $('#final')
  const [W0, H0] = SIZES.lock
  const scale = Math.min(1, (cv.clientHeight * devicePixelRatio) / H0) || .5
  draw(cv, 'lock', Math.round(W0 * scale), Math.round(H0 * scale))
}
addEventListener('resize', () => { drawPreview(); if (step === 'use') drawFinal() })

// ---------- 3. use it ----------
function status(msg) { $('#use-status').textContent = msg }
async function exportImage(format, name) {
  const [W, H] = SIZES[format]
  const c = document.createElement('canvas')
  draw(c, format, W, H)
  const blob = await new Promise(r => c.toBlob(r, 'image/png'))
  const file = new File([blob], name, { type: 'image/png' })
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }); return } catch (e) { if (e.name === 'AbortError') return }
  }
  const a = h('a', { href: URL.createObjectURL(blob), download: name })
  document.body.append(a); a.click(); a.remove()
  status('Saved to your downloads.')
}
const styleParams = () => ({ lines: S.mine.length, layout: S.layout, background: S.bg.kind, font: S.font })
$('#save-lock').addEventListener('click', () => { track('lock_screen_saved', styleParams()); exportImage('lock', 'affirmations-lock-screen.png') })
$('#save-story').addEventListener('click', () => { track('story_saved', styleParams()); exportImage('story', 'affirmations-story.png') })

$('#print').addEventListener('click', () => {
  const bg = S.bg.kind === 'colour' ? GROUNDS[S.bg.colour] : GROUNDS.paper
  track('cards_printed', { lines: S.mine.length })
  $('#print-sheet').replaceChildren(...S.mine.map(m => h('div', { class: 'pcard', style: `background:${bg}` }, curly(m.text))))
  print()
})

$('#copy').addEventListener('click', async () => {
  try { await navigator.clipboard.writeText(S.mine.map(m => curly(m.text)).join('\n')); status('Copied.'); track('text_copied', { lines: S.mine.length }) } catch { status('Copy didn’t work in this browser.') }
})

// Practice
let pIndex = 0, stream = null
function pShow() {
  const line = $('#p-line')
  line.classList.add('fade')
  setTimeout(() => { line.textContent = curly(S.mine[pIndex].text); line.classList.remove('fade') }, 180)
  $('#p-count').textContent = `${pIndex + 1} of ${S.mine.length}`
  $('#p-next').textContent = pIndex === S.mine.length - 1 ? 'Done' : 'Next'
}
$('#practise').addEventListener('click', () => {
  track('practice_started', { lines: S.mine.length })
  pIndex = 0
  const bg = $('#practice-bg')
  bg.style.backgroundImage = S.bg.kind === 'photo' ? `url("${API}/image?url=${encodeURIComponent(S.bg.src)}")` : S.bg.kind === 'own' ? `url("${S.bg.data}")` : 'none'
  $('#practice').hidden = false
  document.body.style.overflow = 'hidden'
  pShow()
})
function pClose() {
  $('#practice').hidden = true
  document.body.style.overflow = ''
  stopMirror()
}
$('#p-close').addEventListener('click', pClose)
$('#p-next').addEventListener('click', () => { if (pIndex === S.mine.length - 1) return pClose(); pIndex++; pShow() })
$('#p-back').addEventListener('click', () => { if (pIndex > 0) { pIndex--; pShow() } })
document.addEventListener('keydown', e => {
  if ($('#practice').hidden) return
  if (e.key === 'Escape') pClose()
  if (e.key === 'ArrowRight' || e.key === ' ') { e.preventDefault(); $('#p-next').click() }
  if (e.key === 'ArrowLeft') $('#p-back').click()
})
async function startMirror() {
  try {
    track('mirror_started')
    stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' }, audio: false })
    const v = $('#mirror'); v.srcObject = stream; v.hidden = false; await v.play()
    $('#practice-bg').style.backgroundImage = 'none'
    $('#p-mirror').textContent = 'Mirror off'
    $('#p-hint').textContent = 'Look at yourself and say it slowly. Nothing is recorded.'
  } catch { $('#p-hint').textContent = 'The camera didn’t turn on. You can still read each line out loud.' }
}
function stopMirror() {
  stream?.getTracks().forEach(t => t.stop()); stream = null
  $('#mirror').hidden = true
  $('#p-mirror').textContent = 'Mirror'
  $('#p-hint').textContent = 'Read it slowly, out loud if you can.'
}
$('#p-mirror').addEventListener('click', () => (stream ? stopMirror() : startMirror()))

// ---------- start ----------
;(async () => {
  renderStarters()
  DATA = await (await fetch(BASE + 'collections.json')).json()
  fetch(BASE + 'photos.json').then(r => r.json()).then(d => (PRESET = d)).catch(() => {})
  for (const d of DATA.doors) for (const c of d.collections) COL[c.id] = c
  renderHome()
  renderTray()
  hillsImg = await loadImage(BASE + 'hills.svg').catch(() => null)
  await Promise.all(['500 40px Lora', 'italic 400 40px Lora', '500 40px Inter'].map(f => document.fonts.load(f))).catch(() => {})
  if (S.bg.kind === 'photo') photoImg = await loadImage(`${API}/image?url=${encodeURIComponent(S.bg.src)}`).catch(() => null)
  if (S.bg.kind === 'own') photoImg = await loadImage(S.bg.data).catch(() => null)
  // ?c=money opens that collection, so each blog post can link here with "Make these yours".
  // utm_campaign is the post's slug: its lines go first. ?set=<www topic slug> still works through the aliases.
  const p = new URLSearchParams(location.search)
  const id = p.get('c') || DATA.aliases[p.get('set')] || p.get('set')
  setStep('choose')
  if (id && COL[id]) openCollection(id, p.get('utm_campaign') || p.get('from'))
})()
