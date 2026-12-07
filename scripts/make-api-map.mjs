// Builds docs/API_MAP.pdf (system and API map) for the Beyond the Appointment registration page.
// Run: node scripts/make-api-map.mjs        (needs Microsoft Edge or Google Chrome installed)
// Update the data below whenever an API, address or flow changes, then re-run.
import { writeFileSync, existsSync, copyFileSync, mkdirSync, statSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { execFileSync } from "node:child_process";
import path from "node:path";
import os from "node:os";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const docs = path.join(root, "docs");
const UPDATED = "7 December 2026";
const C = { olive: "#666666", oliveDark: "#4d4d4d", ink: "#23251f", lime: "#f7ff99", label: "#4a4c40", line: "#8a8c7a", soft: "#f4f5ef" };

// ---------- 1. System diagram ----------
function box(x, y, w, h, title, lines = [], fill = "#fff", stroke = C.olive, tColor = C.ink) {
  const t = lines.map((l, i) => `<text x="${x + 12}" y="${y + 44 + i * 16}" font-size="11.5" fill="${C.label}">${l}</text>`).join("");
  return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="10" fill="${fill}" stroke="${stroke}" stroke-width="1.6"/>
  <text x="${x + 12}" y="${y + 24}" font-size="13.5" font-weight="700" fill="${tColor}">${title}</text>${t}`;
}
function arrow(x1, y1, x2, y2, label = "", lx, ly, dashed = false) {
  return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${C.ink}" stroke-width="1.5" marker-end="url(#a)" ${dashed ? 'stroke-dasharray="5 4"' : ""}/>
  ${label ? `<text x="${lx ?? (x1 + x2) / 2}" y="${ly ?? (y1 + y2) / 2 - 6}" font-size="11" fill="${C.ink}" text-anchor="middle" paint-order="stroke" stroke="#fff" stroke-width="4">${label}</text>` : ""}`;
}
const defs = `<defs><marker id="a" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="${C.ink}"/></marker></defs>`;

const system = `<svg viewBox="0 0 1000 640" xmlns="http://www.w3.org/2000/svg" font-family="Montserrat, Segoe UI, sans-serif">${defs}
  <rect x="300" y="215" width="400" height="250" rx="14" fill="${C.soft}" stroke="${C.oliveDark}" stroke-dasharray="6 4"/>
  <text x="312" y="236" font-size="12" font-weight="700" fill="${C.oliveDark}">CLOUDFLARE (free plan, account subdomain nuvello.workers.dev)</text>
  ${box(20, 30, 220, 92, "Guest's browser", ["Opens the event page", "Fills in the form", "Ticks \u201cI'm human\u201d if asked"], C.lime, C.oliveDark)}
  ${box(390, 30, 260, 92, "GitHub Pages", ["index.html, privacy.html, thanks.html", "assets/app.js, images, styles", "Repo NuvelloRelocations/beyond-the-appointment"])}
  ${box(760, 30, 220, 76, "Google Fonts", ["Montserrat lettering", "fonts.googleapis.com / gstatic"])}
  ${box(20, 250, 230, 92, "Cloudflare Turnstile", ["\u201cI'm human\u201d widget", "challenges.cloudflare.com", "Issues a one-time token"])}
  ${box(320, 255, 360, 196, "Worker: beyond-the-appointment-rsvp", ["POST /register", "1. Website check (allowed origin only)", "2. Strict limits: 5/min per IP, 3/hour per email", "3. Field allow-list and validation", "4. Turnstile token check (siteverify)", "5. SMTP: log in as AI@, send 2 emails", "Stores nothing; logs no personal data"], "#fff", C.oliveDark)}
  ${box(760, 255, 220, 92, "Secrets (Cloudflare)", ["SMTP_PASS (AI@ password)", "TURNSTILE_SECRET", "Never in Git or the page"], "#fff", C.oliveDark)}
  ${box(760, 365, 220, 76, "Durable Object: RsvpLimiter", ["Strict per-IP / per-email counts", "Hashed keys, auto-deleted"], "#fff", C.oliveDark)}
  ${arrow(682, 400, 758, 400, "limits", 720, 392, true)}
  ${box(330, 520, 340, 96, "Microsoft 365 (Exchange Online)", ["smtp.office365.com : 587 (STARTTLS)", "Sends as AI@nuvellorealestate.ae", "Mail retention = Microsoft 365 policy"])}
  ${box(20, 520, 250, 96, "relocation@nuvellorealestate.ae", ["Receives every RSVP", "THE guest list (only data store)", "Backup: Microsoft 365 mailbox"], C.lime, C.oliveDark)}
  ${box(730, 520, 250, 96, "Guest's inbox", ["Thank-you (approved text + first name)", "From AI@nuvellorealestate.ae", "Reply-To: relocation@"])}
  ${arrow(240, 66, 388, 66, "1. loads page", 314, 58)}
  ${arrow(650, 66, 758, 66, "fonts", 704, 58)}
  ${arrow(130, 122, 130, 248, "2. widget + token", 196, 190)}
  ${arrow(200, 122, 330, 260, "3. POST /register (JSON + token)", 300, 168)}
  ${arrow(320, 318, 252, 318, "4. siteverify", 286, 308)}
  ${arrow(758, 300, 682, 300, "reads", 720, 292, true)}
  ${arrow(500, 451, 500, 518, "5. SMTP", 534, 492)}
  ${arrow(330, 568, 272, 568, "RSVP", 300, 560)}
  ${arrow(670, 568, 728, 568, "thank-you", 699, 560)}
  ${box(760, 130, 220, 92, "Admin (AI and IT Team)", ["GitHub: code + Pages", "wrangler deploy / secret put", "Cloudflare dashboard"], C.soft, C.line)}
  ${arrow(800, 222, 760, 253, "", 0, 0, true)}
</svg>`;

// ---------- 2. Sequence diagrams ----------
function sequence(actors, steps, height) {
  const w = 1000, gap = w / actors.length, xs = actors.map((_, i) => gap * i + gap / 2);
  const heads = actors.map((a, i) => `<rect x="${xs[i] - 70}" y="10" width="140" height="40" rx="8" fill="${i === 0 ? C.lime : "#fff"}" stroke="${C.olive}" stroke-width="1.5"/>
    <text x="${xs[i]}" y="35" font-size="12" font-weight="700" text-anchor="middle" fill="${C.ink}">${a}</text>
    <line x1="${xs[i]}" y1="50" x2="${xs[i]}" y2="${height - 10}" stroke="${C.line}" stroke-dasharray="4 4"/>`).join("");
  const rows = steps.map((s, i) => {
    const y = 80 + i * 34, x1 = xs[s[0]], x2 = xs[s[1]];
    const self = s[0] === s[1];
    const line = self
      ? `<path d="M${x1},${y - 8} h26 v16 h-24" fill="none" stroke="${C.ink}" stroke-width="1.4" marker-end="url(#a)"/>`
      : `<line x1="${x1}" y1="${y}" x2="${x2 + (x2 > x1 ? -4 : 4)}" y2="${y}" stroke="${s[3] ? C.oliveDark : C.ink}" stroke-width="1.4" ${s[3] ? 'stroke-dasharray="5 4"' : ""} marker-end="url(#a)"/>`;
    const lx = self ? x1 + 34 : (x1 + x2) / 2;
    return `${line}<text x="${lx}" y="${y - 6}" font-size="11" text-anchor="${self ? "start" : "middle"}" fill="${C.ink}" paint-order="stroke" stroke="#fff" stroke-width="4">${i + 1}. ${s[2]}</text>`;
  }).join("");
  return `<svg class="seq" viewBox="0 0 ${w} ${height}" xmlns="http://www.w3.org/2000/svg" font-family="Montserrat, Segoe UI, sans-serif">${defs}${heads}${rows}</svg>`;
}
const registration = sequence(
  ["Guest browser", "GitHub Pages", "Turnstile", "Worker", "Microsoft 365", "Inboxes"],
  [
    [0, 1, "GET /beyond-the-appointment/ (page, app.js, images)"],
    [0, 2, "Load widget api.js; run check"],
    [2, 0, "One-time token (or ask for a tick)", 1],
    [0, 0, "app.js: trim + check fields"],
    [0, 3, "OPTIONS /register (CORS pre-check)"],
    [3, 0, "204 if origin is nuvellorelocations.github.io", 1],
    [0, 3, "POST /register {name, phone, email, company, role, marketing, token}"],
    [3, 3, "Origin, IP limit, allow-list + validation, email limit (Durable Object)"],
    [3, 2, "POST siteverify (secret, token, IP)"],
    [2, 3, "success + hostname", 1],
    [3, 4, "STARTTLS, AUTH LOGIN as AI@ (SMTP_PASS)"],
    [3, 4, "MAIL/RCPT/DATA: RSVP to relocation@"],
    [4, 5, "Deliver RSVP (Reply-To: guest)"],
    [3, 4, "MAIL/RCPT/DATA: thank-you to guest"],
    [4, 5, "Deliver branded thank-you (approved text + letters-only first name)"],
    [3, 0, "200 {ok:true}  or 4xx/502 {ok:false, error}", 1],
    [0, 1, "Go to thanks.html (on success)"],
  ],
  680,
);
const release = sequence(
  ["Admin", "GitHub", "GitHub Pages", "Cloudflare", "Worker"],
  [
    [0, 1, "Push branch, open pull request"],
    [0, 1, "Move main to the reviewed commit"],
    [1, 2, "Pages build from main / (root)", 1],
    [2, 2, "Serves new files within ~1 minute"],
    [0, 3, "npx wrangler deploy (in worker/)"],
    [3, 4, "New Worker version live", 1],
    [0, 3, "npx wrangler secret put SMTP_PASS / TURNSTILE_SECRET"],
    [3, 4, "Secret available on next request", 1],
  ],
  360,
);

// ---------- 3 & 4. Tables ----------
const table = (head, rows) => `<table><thead><tr>${head.map((h) => `<th>${h}</th>`).join("")}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join("")}</tr>`).join("")}</tbody></table>`;
const outside = table(
  ["Service", "Address", "How it authenticates", "Endpoint / call", "What for", "When"],
  [
    ["Cloudflare Turnstile (widget)", "https://challenges.cloudflare.com", "Public site key <code>0x4AAAAAAGT2-W4RvTAUyOGP</code>", "<code>GET /turnstile/v0/api.js</code> + widget frame", "\u201cI'm human\u201d check, issues token", "Page load, in the guest's browser"],
    ["Cloudflare Turnstile (siteverify)", "https://challenges.cloudflare.com", "Secret key (Worker secret <code>TURNSTILE_SECRET</code>) in the request body", "<code>POST /turnstile/v0/siteverify</code>", "Confirms the token and that it was issued on nuvellorelocations.github.io", "Every registration, from the Worker"],
    ["Microsoft 365 SMTP", "smtp.office365.com : 587", "STARTTLS, then AUTH LOGIN as AI@nuvellorealestate.ae with <code>SMTP_PASS</code>", "<code>EHLO, STARTTLS, AUTH, MAIL FROM, RCPT TO, DATA, QUIT</code>", "Sends the RSVP and the guest thank-you", "Every registration (2 messages), from the Worker"],
    ["Google Fonts", "fonts.googleapis.com, fonts.gstatic.com", "None (public)", "<code>GET /css2?family=Montserrat\u2026</code>", "Lettering", "Page load"],
    ["GitHub Pages", "nuvellorelocations.github.io", "None for visitors; GitHub login to publish", "Static files from <code>main</code>", "Hosts the pages", "Every visit"],
    ["Cloudflare API (wrangler)", "api.cloudflare.com", "OAuth login of the admin (<code>npx wrangler login</code>)", "Deploy Worker, set secrets, live logs (<code>wrangler tail</code>)", "Admin tasks only", "When releasing or debugging"],
  ],
);
const own = table(
  ["Route", "Who may call it", "What for", "Answers"],
  [
    ["<code>POST /register</code>", "Browsers on <code>https://nuvellorelocations.github.io</code> (Origin check), with a valid Turnstile token for action <code>rsvp</code>; max 5 per minute per IP and 3 per hour per email (strict)", "Register one guest: validate, verify the human check, send the RSVP and thank-you emails", "200 <code>{ok:true, confirmation}</code> \u2022 400 <code>invalid</code> + field \u2022 403 <code>origin</code> / <code>human_check</code> \u2022 413 \u2022 415 \u2022 429 <code>rate_limit</code> \u2022 502 <code>send</code>"],
    ["<code>OPTIONS /register</code>", "Same allowed origin", "Browser CORS pre-check", "204 with CORS headers; 403 for other origins"],
    ["Any other path or method", "Anyone", "Not used", "404 <code>not_found</code> / 405 <code>method</code>"],
  ],
);
const fields = table(
  ["Field (JSON)", "Rule"],
  [
    ["name, company, role", "Required text, trimmed, no control characters; max 100 / 120 / 120"],
    ["phone", "Required, 7\u201315 digits; spaces, +, ( ), - allowed; max 25"],
    ["email", "Required, valid address with a real domain ending; max 150"],
    ["marketing", "Optional true/false (consent tick box)"],
    ["token", "Required Turnstile token, max 2,048 characters"],
    ["anything else", "Refused (400 with the field name)"],
  ],
);

// ---------- Page ----------
// Fixed-size A4 landscape sheets: each section is exactly one page, diagrams scale to fit their box.
const PAGES = 5;
const sheet = (n, eyebrow, title, body) => `<section class="page">
<header class="band"><p>${eyebrow}</p><h1>${title}</h1></header>
${body}
<footer class="f"><span>Author: Prashad Madushanka (AI and IT Team)</span><span>Beyond the Appointment registration · System and API map · Updated ${UPDATED} · Page ${n} of ${PAGES}</span></footer>
</section>`;

const html = `<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8"><title>System and API map — Beyond the Appointment registration</title>
<link href="https://fonts.googleapis.com/css2?family=Montserrat:ital,wght@0,400;0,600;0,700;1,800&display=swap" rel="stylesheet">
<style>
@page { size: A4 landscape; margin: 0; }
* { box-sizing: border-box; }
html, body { margin: 0; }
body { font-family: Montserrat, "Segoe UI", sans-serif; color: ${C.ink}; font-size: 11.5px; line-height: 1.45; }
.page { width: 297mm; height: 210mm; padding: 11mm 14mm 0; position: relative; overflow: hidden; page-break-after: always; display: flex; flex-direction: column; }
.page:last-of-type { page-break-after: auto; }
header.band { background: ${C.olive}; color: #fff; padding: 12px 18px; border-radius: 10px; margin-bottom: 10px; flex: none; }
header.band p { margin: 0; color: ${C.lime}; font-weight: 700; font-size: 11px; letter-spacing: .08em; text-transform: uppercase; }
h1 { margin: 2px 0 0; font-style: italic; font-weight: 800; font-size: 24px; }
h2 { font-size: 15px; margin: 4px 0 6px; color: ${C.oliveDark}; }
.fig { flex: 1 1 auto; min-height: 0; margin-bottom: 4px; }
.fig svg { width: 100%; height: 100%; display: block; }
p.note { margin: 4px 0 0; color: ${C.label}; flex: none; }
table { width: 100%; border-collapse: collapse; margin-top: 4px; }
th { background: ${C.olive}; color: #fff; text-align: left; padding: 6px 8px; font-size: 10.5px; }
td { border-bottom: 1px solid #d9dbd0; padding: 6px 8px; vertical-align: top; font-size: 10.5px; }
tr:nth-child(even) td { background: ${C.soft}; }
code { font-family: Consolas, monospace; font-size: 10px; background: #eceee4; padding: 0 3px; border-radius: 3px; }
footer.f { flex: none; margin-top: auto; height: 15mm; border-top: 1px solid ${C.line}; display: flex; justify-content: space-between; align-items: center; font-size: 9px; color: ${C.label}; }
.sig { margin-top: 12px; font-style: italic; font-weight: 700; color: ${C.oliveDark}; }
</style></head><body>
${sheet(1, "Beyond the Appointment · HR &amp; Healthcare Mobility Industry Roundtable", "System and API map", `<h2>1. Whole system</h2>
<div class="fig">${system}</div>
<p class="note">There is no database. The RSVP emails in <b>relocation@nuvellorealestate.ae</b> are the guest list; Microsoft 365 keeps that mailbox. The code is backed up in GitHub; the two secrets live only in Cloudflare (re-enter them with <code>wrangler secret put</code> if ever lost). No background jobs or scheduled tasks run.</p>`)}
${sheet(2, "2. How the APIs talk", "Registration, step by step", `<div class="fig">${registration}</div>
<p class="note">If the RSVP email fails, the guest sees an error and no thank-you is sent (502). If only the thank-you fails, the registration still counts and the page says so (200, <code>confirmation:false</code>). There is no sign-in flow: guests never log in. Each email session has a 20-second time limit; the browser gives up after 45 seconds.</p>`)}
${sheet(3, "2. How the APIs talk", "Releasing a change", `<div class="fig">${release}</div>
<p class="note">The page and the Worker are released separately. A page change is live about a minute after <code>main</code> moves; browsers may keep the old <code>app.js</code> for up to 10 minutes unless its <code>?v=</code> number is raised.</p>`)}
${sheet(4, "3. Outside services", "Every outside API the project calls", outside)}
${sheet(5, "4. Our own API", "https://beyond-the-appointment-rsvp.nuvello.workers.dev", `${own}
<h2 style="margin-top:12px">What /register accepts</h2>
${fields}
<p class="sig">Developed by AI and IT Team</p>`)}
</body></html>`;

mkdirSync(docs, { recursive: true });
const htmlPath = path.join(docs, "API_MAP.html");
const pdfPath = path.join(docs, "API_MAP.pdf");
writeFileSync(htmlPath, html);

const browsers = [
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  "C:/Program Files/Microsoft/Edge/Application/msedge.exe",
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
];
const browser = browsers.find((b) => existsSync(b));
if (!browser) throw new Error("Install Microsoft Edge or Google Chrome to print the PDF.");
// A separate profile stops the browser from handing the job to an already-open window.
const profile = path.join(os.tmpdir(), "api-map-print-profile");
execFileSync(browser, [`--user-data-dir=${profile}`, "--headless=new", "--disable-gpu", "--no-pdf-header-footer", "--virtual-time-budget=20000", "--run-all-compositor-stages-before-draw", "--no-margins",
  `--print-to-pdf=${pdfPath}`, pathToFileURL(htmlPath).href], { stdio: "ignore", timeout: 120000 });
// The browser launcher can return before the PDF is written: wait up to 60s for a finished file.
const sleep = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
let last = -1;
for (let i = 0; i < 120; i++) {
  const size = existsSync(pdfPath) ? statSync(pdfPath).size : 0;
  if (size > 0 && size === last) break;
  last = size;
  sleep(500);
}
if (!existsSync(pdfPath)) throw new Error("The browser did not create the PDF. Close other headless browser windows and run again.");
const copy = process.argv[2]; // optional: a second docs folder to copy the PDF into
if (copy) copyFileSync(pdfPath, path.join(copy, "API_MAP.pdf"));
console.log("wrote", pdfPath);
