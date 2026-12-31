// Monthly thank-yous for each storyteller, for Preeti to pass on.
//   node scripts/stories/thanks-digest.mjs 2027-01          (live database)
//   node scripts/stories/thanks-digest.mjs 2027-01 --local  (wrangler dev database)
// Prints the month's funnel (taps -> thank-yous sent -> with a note), then per story: taps, thank-yous, and each reader's email and note, oldest first.
// The emails are for Preeti to write back to readers. Never pass them on to the storyteller.
// After passing them on: node scripts/stories/thanks-digest.mjs 2027-01 --mark-passed
import { execFileSync } from "node:child_process";
import fs from "node:fs";

const [month, ...flags] = process.argv.slice(2);
if (!/^\d{4}-\d{2}$/.test(month || "")) {
  console.error("Usage: node scripts/stories/thanks-digest.mjs YYYY-MM [--local] [--mark-passed]");
  process.exit(1);
}
const where = flags.includes("--local") ? "--local" : "--remote";
const cwd = new URL("../../_workers/stories-thanks/", import.meta.url).pathname;
const d1 = (sql) =>
  JSON.parse(execFileSync("npx", ["--yes", "wrangler@4", "d1", "execute", "stories-thanks", where, "--json", "--command", sql], { cwd, encoding: "utf8" }))[0].results;
const range = `created_at >= '${month}-01' AND created_at < date('${month}-01', '+1 month')`;

if (flags.includes("--mark-passed")) {
  d1(`UPDATE thanks SET status = 'passed_on' WHERE ${range} AND status = 'new'`);
  console.log(`Marked ${month} as passed on.`);
  process.exit(0);
}

const stories = JSON.parse(fs.readFileSync(new URL("../../stories/stories.json", import.meta.url)));
const byslug = Object.fromEntries((Array.isArray(stories) ? stories : stories.stories).map((s) => [s.slug, s]));
const rows = d1(`SELECT slug, email, name, note, country, created_at, status FROM thanks WHERE ${range} ORDER BY slug, created_at`);
const tapRows = d1(`SELECT slug, COUNT(*) AS n FROM taps WHERE ${range} GROUP BY slug`);
const taps = Object.fromEntries(tapRows.map((r) => [r.slug, r.n]));
const totalTaps = tapRows.reduce((a, r) => a + r.n, 0);
const withNote = rows.filter((r) => r.note).length;
const pct = (a, b) => (b ? `${Math.round((100 * a) / b)}%` : "-");

// The funnel: taps on "Thank <name>" -> thank-yous sent (with an email) -> of those, with a note.
console.log(`Thank-yous for ${month}\n`);
console.log(`Tapped "Thank":       ${totalTaps}`);
console.log(`Sent a thank-you:     ${rows.length} (${pct(rows.length, totalTaps)} of taps)`);
console.log(`Sent with a note:     ${withNote} (${pct(withNote, rows.length)} of thank-yous)\n`);
if (!rows.length && !totalTaps) process.exit(0);

const groups = {};
for (const slug of Object.keys(taps)) groups[slug] = [];
for (const r of rows) (groups[r.slug] ||= []).push(r);
const order = Object.keys(groups).sort((a, b) => groups[b].length - groups[a].length || (taps[b] || 0) - (taps[a] || 0));
for (const slug of order) {
  const s = byslug[slug] || {};
  const all = groups[slug];
  const people = new Set(all.map((r) => r.email)).size;
  const notes = all.filter((r) => r.note).length;
  console.log(`${s.name || (slug.startsWith("blog/") ? "Blog story" : "Anonymous")} (${slug})${s.toldTo ? `, told to ${s.toldTo}` : ""}`);
  console.log(`  ${taps[slug] || 0} tapped Thank. ${people} ${people === 1 ? "person" : "people"} sent a thank-you. ${notes} ${notes === 1 ? "note" : "notes"}.`);
  for (const r of all) console.log(`  - ${r.created_at.slice(0, 10)} ${r.country || "--"} ${r.name ? `${r.name}, ` : ""}${r.email}${r.note ? `: ${r.note}` : ""}`);
  console.log("");
}
