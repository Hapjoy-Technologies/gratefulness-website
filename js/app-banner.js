// A thin "Open app" bar at the top of the page on phones.
//
// Safari on iPhone and iPad already shows Apple's own App Store banner (the apple-itunes-app
// meta tag), so this bar is only for the browsers where that banner never appears: Android,
// and iPhone browsers other than Safari (Chrome, Firefox, Edge, and the Instagram, Facebook,
// Pinterest and Google app browsers). Desktop gets nothing.
//
// The bar is part of the page, not stuck to the screen, so it scrolls away with it.
// The same file lives in gratefulness-website, vision-board-web and gratitude-blog; keep them in step.
//
// Usage, before </body> or with defer:
//   <script src="/js/app-banner.js" data-app="gratitude|visbo" data-line="Gratitude: Self-Care Journal"
//     data-icon="/images/logo.svg" data-page="home" defer></script>
// data-page is optional (it defaults to the last part of the URL) and tags store links and the tap event.
;(function () {
  var s = document.currentScript
  if (!s) return
  var ua = navigator.userAgent
  var android = /Android/i.test(ua)
  var ios = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  // Safari has "Safari" in its user agent and none of the other browsers' names.
  // In-app browsers (WKWebView) usually leave out "Safari" altogether.
  var otherIosBrowser = /CriOS|FxiOS|EdgiOS|OPiOS|GSA\/|Instagram|FBAN|FBAV|FBIOS|Pinterest|LinkedInApp|Snapchat|Line\//.test(ua) || !/Safari\//.test(ua)
  if (!android && !(ios && otherIosBrowser)) return

  var APPS = {
    gratitude: { ios: '1372575227', play: 'com.northstar.gratitude' },
    visbo: { ios: '1572462745', play: 'com.visionboard.visbo' }
  }
  var key = s.getAttribute('data-app') === 'visbo' ? 'visbo' : 'gratitude'
  var app = APPS[key]
  var page =
    s.getAttribute('data-page') ||
    (location.pathname.replace(/\/+$/, '').split('/').pop() || 'home').replace(/\.html$/, '')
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
    link.textContent = 'Open app'
    link.addEventListener('click', function () {
      var params = { app: key, page: page, store: android ? 'google_play' : 'app_store' }
      // The vision board maker loads GA without a global gtag, so fall back to its dataLayer.
      // Neither exists when the visitor hasn't allowed analytics, and then nothing is sent.
      if (window.gtag) window.gtag('event', 'app_banner_tapped', params)
      else if (window.dataLayer) (function () { window.dataLayer.push(arguments) })('event', 'app_banner_tapped', params)
    })
    bar.appendChild(icon)
    bar.appendChild(line)
    bar.appendChild(link)
    document.body.insertBefore(bar, document.body.firstChild)
  }
  if (document.body) show()
  else document.addEventListener('DOMContentLoaded', show)
})()
