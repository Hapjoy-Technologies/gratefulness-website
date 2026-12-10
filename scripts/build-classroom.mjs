// Writes the January prompts from classroom/prompts.json into classroom/index.html as plain HTML,
// so search engines and AI assistants can read them without running JavaScript.
// Also applies the shared footer and the structured data. Run: node scripts/build-classroom.mjs
import fs from "node:fs";
import { siteFooter } from "./site-footer.mjs";

const file = "classroom/index.html";
const data = JSON.parse(fs.readFileSync("classroom/prompts.json", "utf8"));
let html = fs.readFileSync(file, "utf8");

const BANDS = [
  ["k", "PreK–K"],
  ["12", "Grades 1–2"],
  ["35", "Grades 3–5"],
  ["68", "Grades 6–8"],
];
const WEEKS = [
  ["2027-01-04", "2027-01-08", "Week 1: back to school"],
  ["2027-01-11", "2027-01-15", "Week 2: winter where you live"],
  ["2027-01-19", "2027-01-22", "Week 3: dreams, kindness and fairness"],
  ["2027-01-25", "2027-01-29", "Week 4: our class"],
];
const esc = (t) => String(t).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const longDate = (iso) => new Date(iso + "T12:00:00Z").toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", timeZone: "UTC" });
const shortRange = (a, b) => {
  const f = (iso) => new Date(iso + "T12:00:00Z").toLocaleDateString("en-US", { month: "long", day: "numeric", timeZone: "UTC" });
  return `${f(a)}–${f(b).replace(/^\w+ /, "")}`;
};
const promptText = (p) => (p.prompt ? p.prompt : p.options.length > 1 ? p.options.map((o, i) => `${"AB"[i]}: ${o}`).join(" ") : p.options[0]);

function dayHtml(day, title) {
  const rows = BANDS.map(([id, label]) => {
    const p = day.bands[id];
    return `<dt>${label}</dt><dd>${esc(promptText(p))} <span class="cr-month__starter">Starter: ${esc(p.starter)}</span></dd>`;
  }).join("");
  const intro = day.intro ? `<p>${esc(day.intro)}</p>` : "";
  return `<section class="cr-month__day"><h4>${esc(title)}</h4>${intro}<dl>${rows}</dl></section>`;
}

const weeks = WEEKS.map(([from, to, name]) => {
  const days = data.days.filter((d) => d.date >= from && d.date <= to);
  const body = days.map((d) => dayHtml(d, `${longDate(d.date)} · ${d.name}`)).join("");
  return `<details class="cr-month__week"><summary><h3>${esc(name)} (${shortRange(from, to)})</h3></summary>${body}</details>`;
}).join("");
const hundred = data.hundredth
  ? `<details class="cr-month__week"><summary><h3>100th day of school (any day)</h3></summary>${dayHtml(data.hundredth, "100th day of school")}</details>`
  : "";
const month = `<!-- january:start --><h2 id="cr-month">All January prompts</h2><p>Every prompt for every grade, week by week. There is no school on Monday, January 18, for Martin Luther King Jr. Day.</p>${weeks}${hundred}<!-- january:end -->`;

const swap = (re, value, what) => {
  if (!re.test(html)) throw new Error(`Missing ${what} in ${file}`);
  html = html.replace(re, () => value);
};
swap(/<!-- january:start -->[\s\S]*?<!-- january:end -->/, month, "january markers");

// The card shows the first school day until JavaScript swaps in today's prompt.
const first = data.days[0];
const firstP = first.bands["35"];
swap(
  /<!-- card:start -->[\s\S]*?<!-- card:end -->/,
  `<!-- card:start --><p class="cr-day">${esc(longDate(first.date))} · ${esc(first.name)} · Grades 3–5</p><p class="cr-prompt__text">${esc(firstP.prompt)}</p><p>Starter: ${esc(firstP.starter)}</p><p><a class="cr-btn" href="today/">Show on class screen</a></p><!-- card:end -->`,
  "card markers"
);

// Structured data: page, breadcrumb, learning resource and the visible questions.
const faq = [...html.matchAll(/<div class="cr-faq__item"><h3>([\s\S]*?)<\/h3><p>([\s\S]*?)<\/p><\/div>/g)].map((m) => ({
  "@type": "Question",
  name: m[1].replace(/<[^>]+>/g, ""),
  acceptedAnswer: { "@type": "Answer", text: m[2].replace(/<[^>]+>/g, "") },
}));
const url = "https://www.gratefulness.me/classroom/";
const title = html.match(/<title>([\s\S]*?)<\/title>/)[1];
const desc = html.match(/<meta name="description" content="([^"]*)"/)[1];
const ld = {
  "@context": "https://schema.org",
  "@graph": [
    { "@type": "WebPage", "@id": `${url}#webpage`, url, name: title, description: desc, isPartOf: { "@id": "https://www.gratefulness.me/#website" }, publisher: { "@id": "https://www.gratefulness.me/#organization" }, mainEntity: { "@id": `${url}#resource` } },
    { "@type": "BreadcrumbList", itemListElement: [{ "@type": "ListItem", position: 1, name: "Gratitude", item: "https://www.gratefulness.me/" }, { "@type": "ListItem", position: 2, name: "Classroom journal prompts", item: url }] },
    {
      "@type": "LearningResource",
      "@id": `${url}#resource`,
      name: "January journal prompts for kids, PreK–8",
      description: "One journal prompt for each of the 19 school days in January 2027, plus a 100th-day prompt, written for PreK–K, grades 1–2, 3–5 and 6–8. Each prompt has a sentence starter; PreK to grade 2 also have a word bank with pictures.",
      url,
      image: "https://www.gratefulness.me/images/classroom/og-classroom.jpg",
      inLanguage: "en-US",
      isAccessibleForFree: true,
      learningResourceType: ["Writing prompt", "Bell ringer", "Morning work"],
      educationalLevel: ["Pre-kindergarten", "Kindergarten", "Grade 1", "Grade 2", "Grade 3", "Grade 4", "Grade 5", "Grade 6", "Grade 7", "Grade 8"],
      audience: { "@type": "EducationalAudience", educationalRole: "teacher" },
      teaches: ["Daily journal writing", "Gratitude", "Writing fluency"],
      datePublished: "2026-12-10",
      publisher: { "@id": "https://www.gratefulness.me/#organization" },
      encoding: BANDS.map(([, label]) => ({
        "@type": "MediaObject",
        name: `January journal prompts, ${label} (PDF)`,
        encodingFormat: "application/pdf",
        contentUrl: `${url}pack/january-2027-journal-prompts-${label.toLowerCase().replace("grades ", "grades-").replace("–", "-")}.pdf`,
      })),
    },
    ...(faq.length ? [{ "@type": "FAQPage", "@id": `${url}#faq`, mainEntity: faq }] : []),
  ],
};
swap(/<script type="application\/ld\+json">[\s\S]*?<\/script>/, `<script type="application/ld+json">${JSON.stringify(ld)}</script>`, "JSON-LD");
swap(/<footer class="footer footer--home[\s\S]*?<\/footer>/, siteFooter("../"), "footer");

fs.writeFileSync(file, html);
console.log(`Wrote ${data.days.length} days, ${faq.length} questions into ${file}.`);
