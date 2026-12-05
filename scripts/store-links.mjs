// Tagged store links, so App Store Connect (Campaign = ct) and the Play install referrer can tell where installs came from.
// iPhone: ct=<channel>-<campaign> (lowercase, hyphens, 40 chars max). Android: utm_source=<channel>&utm_medium&utm_campaign[&utm_content].
// Both return HTML-escaped URLs (&amp;), ready for an href. Same convention as /app/store-links.js.
const PAGES = { vb: "3c3a0ec1-3e9d-4a01-83c0-16a43aa0359c", journal: "314e360b-2a4a-4c4e-9ec7-1f8c203534b8" };

export const appStoreHref = (campaign, { channel = "site", page } = {}) =>
  `https://apps.apple.com/app/apple-store/id1372575227?pt=119056784&amp;ct=${`${channel}-${campaign}`.slice(0, 40)}${PAGES[page] ? `&amp;ppid=${PAGES[page]}` : ""}`;

export const playHref = (campaign, { channel = "site", medium = "web", content } = {}) =>
  `https://play.google.com/store/apps/details?id=com.northstar.gratitude&amp;referrer=${encodeURIComponent(
    `utm_source=${channel}&utm_medium=${medium}&utm_campaign=${campaign}${content ? `&utm_content=${content}` : ""}`,
  )}`;
