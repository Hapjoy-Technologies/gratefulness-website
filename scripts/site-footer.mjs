import { appStoreHref, playHref } from "./store-links.mjs";

// Shared footer for every page built from a template. `prefix` is the relative path to the site root.
// The year is the build year, and the visitor's browser updates it, so it never needs editing.
export function siteFooter(prefix = "") {
  const column = (title, links) =>
    `<nav class="footer__column" aria-label="${title}"><h2>${title}</h2>${links
      .map(([label, href]) => `<a href="${href}">${label}</a>`)
      .join("")}</nav>`;
  return `<footer class="footer footer--home footer--site"><div class="auto__container"><a href="${prefix || "/"}" class="footer__brand"><img src="${prefix}images/logo.svg" alt="" width="40" height="40" /><span>Gratitude</span></a><div class="footer__grid">${[
    column("Get the app", [
      ["Download", `${prefix}download/`],
      ["iPhone", appStoreHref("footer")],
      ["Android", playHref("footer")],
      ["Free vision board maker", `${prefix}visionboard/`],
      ["Visbo vision board app", `${prefix}visbo/`],
    ]),
    column("The app", [
      ["Features", `${prefix}features/`],
      ["Pricing", `${prefix}pricing/`],
      ["What's new", `${prefix}changelog/`],
      ["Affirmations", `${prefix}affirmations/`],
      ["Free courses", `${prefix}courses/`],
      ["Classroom journal prompts", `${prefix}classroom/`],
      ["Vision board templates", `${prefix}visionboard/templates`],
      ["Ordinary Gold journal", `${prefix}ordinarygold/`],
    ]),
    column("About", [
      ["About Gratitude", `${prefix}about/`],
      ["Founder's story", "https://blog.gratefulness.me/pritesh-gratitude-story/"],
      ["Gratitude stories", "https://blog.gratefulness.me/tag/inspirational-stories/"],
      ["Blog", "https://blog.gratefulness.me/"],
      ["Gratitude journal apps compared", "https://blog.gratefulness.me/best-gratitude-journal-apps/"],
    ]),
    column("Help", [
      ["FAQs", "https://faqs.gratefulness.me/"],
      ["Contact us", "mailto:team@gratefulness.me"],
      ["Privacy policy", `${prefix}privacy-policy.html`],
      ["Terms of use", `${prefix}terms-and-conditions.html`],
    ]),
    column("Social", [
      ["Instagram", "https://www.instagram.com/gratefulness.me/"],
      ["Facebook", "https://www.facebook.com/gratefulness.me"],
      ["X", "https://x.com/gratefulness_me"],
      ["YouTube", "https://www.youtube.com/@GratitudeChannel"],
    ]),
  ].join("")}</div><div class="footer__bottom"><p>&copy; <time data-year>${new Date().getFullYear()}</time> Hapjoy Technologies Pvt. Ltd.</p><script>document.querySelectorAll("[data-year]").forEach(function(e){e.textContent=new Date().getFullYear()})</script></div></div></footer>`;
}
