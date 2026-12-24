// The page our team opens from Slack to read a letter and deliver it (or hold it back).
const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export function reviewPage({ toStoryteller, storyteller, row, link }) {
  const teller = storyteller || "the writer";
  const reader = (toStoryteller ? row.name : row.reader) || "a reader";
  const [from, to] = toStoryteller ? [reader, teller] : [teller, reader];
  // Our team sends this email by hand. It never includes the other person's email address.
  const email = toStoryteller
    ? `Hi${storyteller ? ` ${storyteller}` : ""},\n\nSomeone who read your story in Gratitude wrote you a letter. You can read it here, and write back if you want to:\n${link}\n\nThis link is only for you, so please don't share it.`
    : `Hi${row.reader ? ` ${row.reader}` : ""},\n\n${storyteller || "The person whose story you read"} wrote back to you. You can read the letter here:\n${link}\n\nThis link is only for you, so please don't share it.`;
  const status = { new: "Not delivered yet", passed_on: "Delivered", held: "Held back" }[row.status];
  const button = (value, label, quiet) => `<button name="do" value="${value}"${quiet ? ' class="quiet"' : ""}>${label}</button>`;
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Letter to ${esc(to)}</title>
<style>body{margin:0;background:#fbeeee;color:#2e2440;font:16px/1.5 system-ui,sans-serif}main{max-width:560px;margin:0 auto;padding:32px 20px 60px}h1{font:500 28px/1.25 Georgia,serif;margin:0 0 4px}h2{font:600 16px/1.4 system-ui,sans-serif;margin:32px 0 8px}p{margin:0 0 12px}.soft{color:#5d5470}blockquote{margin:20px 0;padding:24px;background:#ece6ff;border-radius:14px;font:20px/1.5 Georgia,serif;white-space:pre-wrap;overflow-wrap:anywhere}button{font:600 16px system-ui,sans-serif;padding:12px 24px;border-radius:99px;border:1px solid #2e2440;background:#2e2440;color:#fffdfb;margin:0 8px 8px 0;cursor:pointer}.quiet{background:none;color:#2e2440}textarea{box-sizing:border-box;width:100%;height:290px;padding:14px;border:1px solid #2e244038;border-radius:12px;background:#fffdfb;color:inherit;font:15px/1.5 system-ui,sans-serif}</style></head>
<body><main><h1>From ${esc(from)} to ${esc(to)}</h1><p class="soft">${status}</p><blockquote>${esc(row.note)}</blockquote>
<form method="post">${row.status === "passed_on" ? button("hold", "Take it back", true) : button("deliver", "Put it in the mailbox") + (row.status === "new" ? button("hold", "Hold it back", true) : "")}</form>
${link ? `<h2>Email this to ${esc(to)}${toStoryteller ? "" : ` at ${esc(row.email)}`}</h2><textarea readonly aria-label="Email to send">${esc(email)}</textarea>` : `<p class="soft">Once it's in the mailbox, this page gives you the email to send ${esc(to)}.</p>`}</main></body></html>`;
  return new Response(html, {
    headers: {
      "content-type": "text/html;charset=utf-8",
      "cache-control": "no-store",
      "referrer-policy": "same-origin",
      "x-robots-tag": "noindex",
      "content-security-policy": "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'",
    },
  });
}
