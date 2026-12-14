// Monthly thank-yous for each storyteller, for Preeti to pass on.
//   node scripts/stories/thanks-digest.mjs 2027-01          (live database)
//   node scripts/stories/thanks-digest.mjs 2027-01 --local  (wrangler dev database)
// Prints, per story: how many people said thank you, and each reader's email and note, oldest first.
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
const rows = d1(`SELECT slug, email, note, country, created_at, status FROM thanks WHERE ${range} ORDER BY slug, created_at`);
if (!rows.length) {
  console.log(`No thank-yous in ${month}.`);
  process.exit(0);
}
const groups = {};
for (const r of rows) (groups[r.slug] ||= []).push(r);
const order = Object.keys(groups).sort((a, b) => groups[b].length - groups[a].length);
console.log(`Thank-yous for ${month}\n`);
for (const slug of order) {
  const s = byslug[slug] || {};
  const all = groups[slug];
  const people = new Set(all.map((r) => r.email)).size;
  const notes = all.filter((r) => r.note).length;
  console.log(`${s.name || "Anonymous"} (${slug})${s.toldTo ? `, told to ${s.toldTo}` : ""}`);
  console.log(`  ${people} ${people === 1 ? "person" : "people"} thanked them. ${notes} ${notes === 1 ? "note" : "notes"}.`);
  for (const r of all) console.log(`  - ${r.created_at.slice(0, 10)} ${r.country || "--"} ${r.email}${r.note ? `: ${r.note}` : ""}`);
  console.log("");
}
