// A thin "Open app" bar at the top of the page on phones.
//
// Safari on iPhone and iPad already shows Apple's own App Store banner (the apple-itunes-app
// meta tag), so this bar is only for the browsers where that banner never appears: Android,
// and iPhone browsers other than Safari (Chrome, Firefox, Edge, and the Instagram, Facebook,
// Pinterest and Google app browsers).
//
// The bar is part of the page, not stuck to the screen, so it scrolls away with it.
//
// Computers get a small card in the bottom-right corner instead: a QR code that opens the App Store
// or Google Play on the phone that scans it, plus the two store links. It has a close button and stays
// closed for 30 days. It slides in once the visitor scrolls past the first screen. The QR image sits next to this file (app-qr-gratitude.svg or app-qr-visbo.svg).
// The same file lives in gratefulness-website, vision-board-web and gratitude-blog; keep them in step.
//
// Usage, before </body> or with defer:
//   <script src="/js/app-banner.js" data-app="gratitude|visbo" data-line="Gratitude: Self-Care Journal"
//     data-icon="/images/logo.svg" data-page="home" defer></script>
// data-button is optional (it defaults to "Open app"), for pages in another language.
// data-page is optional (it defaults to the last part of the URL) and tags store links and the tap event.
;(function () {
  var s = document.currentScript
  if (!s) return
  // Opened from inside the Gratitude app (consent.js or the blog's head marks it): they already have the app.
  if (document.documentElement.classList.contains('in-app')) return
  var ua = navigator.userAgent
  var android = /Android/i.test(ua)
  var ios = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  // Safari has "Safari" in its user agent and none of the other browsers' names.
  // In-app browsers (WKWebView) usually leave out "Safari" altogether.
  var otherIosBrowser = /CriOS|FxiOS|EdgiOS|OPiOS|GSA\/|Instagram|FBAN|FBAV|FBIOS|Pinterest|LinkedInApp|Snapchat|Line\//.test(ua) || !/Safari\//.test(ua)

  var APPS = {
    gratitude: { ios: '1372575227', play: 'com.northstar.gratitude', name: 'Gratitude' },
    visbo: { ios: '1572462745', play: 'com.visionboard.visbo', name: 'Visbo' }
  }
  var key = s.getAttribute('data-app') === 'visbo' ? 'visbo' : 'gratitude'
  var app = APPS[key]
  var page =
    s.getAttribute('data-page') ||
    (location.pathname.replace(/\/+$/, '').split('/').pop() || 'home').replace(/\.html$/, '')

  // Sends an event to GA. The vision board maker loads GA without a global gtag, so fall back to its dataLayer.
  // Neither exists when the visitor hasn't allowed analytics, and then nothing is sent.
  function track(name, params) {
    if (window.gtag) window.gtag('event', name, params)
    else if (window.dataLayer) (function () { window.dataLayer.push(arguments) })('event', name, params)
  }

  var phone = android || ios || window.matchMedia('(pointer: coarse)').matches
  if (!phone) return card()
  if (!android && !(ios && otherIosBrowser)) return
  // App Store campaign link (provider token 119056784 = Hapjoy, ct max 40 characters) and Play referrer.
  var href = android
    ? 'https://play.google.com/store/apps/details?id=' + app.play + '&referrer=' +
      encodeURIComponent('utm_source=website&utm_medium=banner&utm_campaign=' + key + '&utm_content=' + page)
    : 'https://apps.apple.com/app/apple-store/id' + app.ios + '?pt=119056784&ct=' + encodeURIComponent(('banner-' + page).slice(0, 40)) + '&mt=8'

  var css =
    '.app-banner{display:flex;align-items:center;gap:9px;height:43px;box-sizing:border-box;margin:0;' +
    'padding:0 max(9px,env(safe-area-inset-right,0px)) 0 max(13.5px,env(safe-area-inset-left,0px));' +
    'background:#f8f2f4;border-bottom:1px solid #eee3e7;color:#5d5470;position:relative;z-index:5;' +
    'font-family:-apple-system,BlinkMacSystemFont,system-ui,"Segoe UI",Roboto,sans-serif;text-align:left}' +
    '.app-banner img{width:23px;height:23px;border-radius:5.5px;flex:none;margin:0}' +
    '.app-banner span{flex:1;min-width:0;font-size:13.5px;font-weight:300;line-height:1;letter-spacing:0;' +
    'white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
    '.app-banner a{flex:none;font-size:13px;font-weight:500;line-height:1;background:#2e2440;color:#fffdfb;' +
    'border-radius:999px;padding:7px 12.5px;text-decoration:none;white-space:nowrap}' +
    // The vision board maker sets data-step on <html>; the bar only belongs on its start page.
    'html[data-step]:not([data-step="home"]) .app-banner{display:none}'

  function show() {
    var style = document.createElement('style')
    style.textContent = css
    document.head.appendChild(style)
    var bar = document.createElement('div')
    bar.className = 'app-banner'
    var icon = document.createElement('img')
    icon.src = s.getAttribute('data-icon') || ''
    icon.alt = ''
    icon.width = 23
    icon.height = 23
    var line = document.createElement('span')
    line.textContent = s.getAttribute('data-line') || 'Open in the app'
    var link = document.createElement('a')
    link.href = href
    link.textContent = s.getAttribute('data-button') || 'Open app'
    link.addEventListener('click', function () {
      track('app_banner_tapped', { app: key, page: page, store: android ? 'google_play' : 'app_store' })
    })
    bar.appendChild(icon)
    bar.appendChild(line)
    bar.appendChild(link)
    document.body.insertBefore(bar, document.body.firstChild)
  }
  if (document.body) show()
  else document.addEventListener('DOMContentLoaded', show)

  // The corner card on computers.
  function card() {
    var CLOSED = 'app-card-closed'
    try {
      if (Date.now() - Number(localStorage.getItem(CLOSED) || 0) < 30 * 864e5) return
    } catch (e) {}
    var ios = 'https://apps.apple.com/app/apple-store/id' + app.ios + '?pt=119056784&ct=' + encodeURIComponent(('card-' + page).slice(0, 40)) + '&mt=8'
    var play = 'https://play.google.com/store/apps/details?id=' + app.play + '&referrer=' +
      encodeURIComponent('utm_source=website&utm_medium=card&utm_campaign=' + key + '&utm_content=' + page)

    var css =
      '.app-card{position:fixed;right:20px;bottom:20px;z-index:50;width:356px;box-sizing:border-box;padding:16px;' +
      'background:#fffdfb;color:#2e2440;border:1px solid #eee3e7;border-radius:18px;' +
      'box-shadow:0 12px 32px rgba(46,36,64,.14),0 2px 6px rgba(46,36,64,.06);' +
      'font-family:-apple-system,BlinkMacSystemFont,system-ui,"Segoe UI",Roboto,sans-serif;text-align:left;' +
      'opacity:0;visibility:hidden;transform:translateY(12px);transition:opacity .4s ease,transform .4s ease,visibility .4s}' +
      '.app-card.is-in{opacity:1;visibility:visible;transform:none}' +
      '.app-card-top{display:flex;gap:14px;align-items:center}' +
      '.app-card-qr{position:relative;flex:none;width:112px;height:112px;padding:8px;box-sizing:border-box;background:#fff;' +
      'border:1px solid #eee3e7;border-radius:12px}' +
      '.app-card-qr img{display:block;width:100%;height:100%;margin:0}' +
      '.app-card-qr .app-card-icon{position:absolute;left:50%;top:50%;width:24px;height:24px;margin:-12px 0 0 -12px;' +
      'border-radius:6px;border:2px solid #fff;background:#fff}' +
      '.app-card h2{margin:0 24px 6px 0;font-family:inherit;font-size:17px;font-weight:600;line-height:1.25;letter-spacing:0;color:#2e2440}' +
      '.app-card p{margin:0;font-size:13.5px;font-weight:300;line-height:1.4;color:#5d5470}' +
      '.app-card-stores{display:flex;align-items:center;gap:8px;margin-top:14px;padding-top:12px;border-top:1px solid #eee3e7;' +
      'font-size:13px;font-weight:300;color:#5d5470}' +
      '.app-card-stores span{flex:1}' +
      '.app-card-stores a{font-size:13px;font-weight:500;color:#2e2440;border:1px solid #e3d8dd;border-radius:999px;' +
      'padding:6px 12px;text-decoration:none;white-space:nowrap}' +
      '.app-card-stores a:hover{background:#f8f2f4}' +
      '.app-card-close{position:absolute;top:10px;right:10px;width:28px;height:28px;padding:0;border:0;border-radius:50%;' +
      'background:transparent;color:#8a8197;font-size:20px;line-height:28px;cursor:pointer}' +
      '.app-card-close:hover{background:#f8f2f4;color:#2e2440}' +
      // Not on small windows, nor on the vision board maker past its start page (the download step has its own code).
      '@media (max-width:900px),(max-height:560px){.app-card{display:none}}' +
      'html[data-step]:not([data-step="home"]) .app-card{display:none}' +
      '@media (prefers-reduced-motion:reduce){.app-card{transition:none}}'

    function el(tag, cls, text) {
      var n = document.createElement(tag)
      if (cls) n.className = cls
      if (text) n.textContent = text
      return n
    }

    function showCard() {
      var style = document.createElement('style')
      style.textContent = css
      document.head.appendChild(style)

      var box = el('aside', 'app-card')
      box.setAttribute('aria-label', 'Get ' + app.name + ' on your phone')
      var top = el('div', 'app-card-top')
      var qr = el('div', 'app-card-qr')
      var code = el('img')
      code.src = new URL('app-qr-' + key + '.svg', s.src).href
      code.alt = 'QR code for ' + app.name + ' on the App Store or Google Play'
      code.width = 96
      code.height = 96
      qr.appendChild(code)
      if (s.getAttribute('data-icon')) {
        var icon = el('img', 'app-card-icon')
        icon.src = s.getAttribute('data-icon')
        icon.alt = ''
        qr.appendChild(icon)
      }
      var words = el('div')
      words.appendChild(el('h2', '', 'Get ' + app.name + ' on your phone'))
      words.appendChild(el('p', '', 'Point your phone’s camera here. It opens the App Store or Google Play.'))
      top.appendChild(qr)
      top.appendChild(words)

      var stores = el('div', 'app-card-stores')
      stores.appendChild(el('span', '', 'Or open the store:'))
      ;[['App Store', ios, 'app_store'], ['Google Play', play, 'google_play']].forEach(function (st) {
        var a = el('a', '', st[0])
        a.href = st[1]
        a.target = '_blank'
        a.rel = 'noopener'
        a.addEventListener('click', function () {
          track('app_card_tapped', { app: key, page: page, store: st[2] })
        })
        stores.appendChild(a)
      })

      var close = el('button', 'app-card-close', '×')
      close.type = 'button'
      close.setAttribute('aria-label', 'Close')
      close.addEventListener('click', function () {
        box.remove()
        try {
          localStorage.setItem(CLOSED, String(Date.now()))
        } catch (e) {}
        track('app_card_closed', { app: key, page: page })
      })

      box.appendChild(close)
      box.appendChild(top)
      box.appendChild(stores)
      document.body.appendChild(box)
      // Only once the visitor scrolls past the first screen, which on some pages has its own code already.
      function onScroll() {
        if (window.scrollY < 400) return
        box.classList.add('is-in')
        window.removeEventListener('scroll', onScroll)
      }
      window.addEventListener('scroll', onScroll, { passive: true })
      onScroll()
    }
    if (document.body) showCard()
    else document.addEventListener('DOMContentLoaded', showCard)
  }
})()
