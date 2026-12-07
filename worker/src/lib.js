// Pure helpers (no Cloudflare APIs) so they can be tested with plain Node.

// Guest email wording: Nuvello_Event_Thank_You_Emails_Final.docx (management-approved, December 2026).
export const EVENT = {
  name: "Beyond the Appointment",
  kind: "HR & Healthcare Mobility Industry Roundtable",
  date: "15 January 2027",
  longDate: "Friday, 15th January 2027",
  time: "9:00am – 10:30am",
  about: "brings together a select group of hospital HR and medical recruitment professionals to explore gaps in existing support and how a more coordinated relocation and settlement pathway can support international healthcare hires, improve productivity and strengthen retention.",
  closing: "We look forward to welcoming you to a meaningful conversation about supporting the life around a new healthcare role.",
  colour: "#666666",
};
const VENUE = "Nuvello Head Office, DIP 1, Dubai";

const TEXT_FIELDS = { name: 100, phone: 25, email: 150, company: 120, role: 200 }; // role = LinkedIn profile (field name kept for compatibility)
const ALLOWED_KEYS = new Set([...Object.keys(TEXT_FIELDS), "marketing", "token"]);
const EMAIL_RE = /^[^\s@<>()[\]\\,;:"\u0080-\uffff]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}$/;
const PHONE_RE = /^[\s+()-]*(?:\d[\s+()-]*){7,15}$/;
// Control characters, plus invisible and text-direction characters that could disguise a value
const CONTROL_RE = /[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u2069\ufeff]/;

// Returns { ok: true, data } or { ok: false, field }. Unknown keys are rejected (strict allow-list).
export function validate(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) return { ok: false, field: "body" };
  for (const k of Object.keys(body)) if (!ALLOWED_KEYS.has(k)) return { ok: false, field: k };
  const data = {};
  for (const [k, max] of Object.entries(TEXT_FIELDS)) {
    const v = typeof body[k] === "string" ? body[k].trim() : "";
    if (!v || v.length > max || CONTROL_RE.test(v)) return { ok: false, field: k };
    data[k] = v;
  }
  if (!EMAIL_RE.test(data.email)) return { ok: false, field: "email" };
  if (!PHONE_RE.test(data.phone)) return { ok: false, field: "phone" };
  if (body.marketing !== undefined && typeof body.marketing !== "boolean") return { ok: false, field: "marketing" };
  data.marketing = body.marketing === true;
  if (typeof body.token !== "string" || !body.token || body.token.length > 2048) return { ok: false, field: "token" };
  data.token = body.token;
  return { ok: true, data };
}

const b64 = (s) => btoa(String.fromCharCode(...new TextEncoder().encode(s)));
const wrap76 = (s) => s.replace(/.{1,76}/g, "$&\r\n");
const crlf = (s) => s.replace(/\r?\n/g, "\r\n");

// One RFC 5322 message as a CRLF string. Header values here are fixed or already validated (no CR/LF).
// With `html`, the message is multipart/alternative (plain text first, branded HTML second).
export function buildMessage({ from, to, replyTo, subject, text, html, domain, now = new Date(), id = crypto.randomUUID() }) {
  const boundary = `=_nuvello_${id}`;
  const part = (type, body) => [`Content-Type: ${type}; charset=UTF-8`, "Content-Transfer-Encoding: base64", "", wrap76(b64(crlf(body)))];
  const body = html
    ? [`Content-Type: multipart/alternative; boundary="${boundary}"`, "", `--${boundary}`, ...part("text/plain", text), `--${boundary}`, ...part("text/html", html), `--${boundary}--`, ""]
    : part("text/plain", text);
  return [
    `From: "Nuvello Relocations" <${from}>`,
    `To: <${to}>`,
    replyTo ? `Reply-To: <${replyTo}>` : null,
    `Subject: =?UTF-8?B?${b64(subject)}?=`,
    `Date: ${now.toUTCString().replace("GMT", "+0000")}`,
    `Message-ID: <${id}@${domain}>`,
    "MIME-Version: 1.0",
    ...body,
  ].filter((l) => l !== null).join("\r\n");
}

// The only visitor-typed text allowed into the guest's email: the first word of their name,
// letters (any language), apostrophes and hyphens only, up to 30 characters. Anything else
// (links, numbers, symbols, code) becomes "Guest", so the form cannot be used to send
// strangers attacker-written content.
export function safeFirstName(name) {
  const first = String(name).trim().split(/\s+/)[0] || "";
  if (!/^\p{L}[\p{L}\p{M}'’-]{0,29}$/u.test(first)) return "Guest";
  return first[0].toLocaleUpperCase() + first.slice(1);
}

const LOGO_URL = "https://nuvellorelocations.github.io/beyond-the-appointment/assets/nuvello-leaf.png";

// Guest thank-you email: fixed approved wording plus the letters-only first name.
export function guestEmail(firstName, ev = EVENT) {
  const intro = `Thank you for registering your interest in ${ev.name}, an exclusive ${ev.kind} hosted by Nuvello Relocations.`;
  const about = `Designed as an intimate, discussion-led gathering, ${ev.name} ${ev.about}`;
  const limited = "To preserve the quality and intimacy of the discussion, attendance is limited. Our team will be in touch to confirm your place and issue your personalised attendance pass, along with further event details.";
  const text = [
    `Dear ${firstName},`, "", intro, "", about, "",
    "Event details", "",
    `Date: ${ev.longDate}`, `Time: ${ev.time}`, `Location: ${VENUE}`, "",
    "Light refreshments and networking to follow.", "",
    limited, "", ev.closing, "",
    "Warm regards,", "The Nuvello Relocations Team", "",
    "Prepare. Relocate. Belong.",
  ].join("\n");

  const esc = (t) => t.replace(/&/g, "&amp;");
  const p = (t, extra = "") => `<p style="margin:0 0 16px;${extra}">${t}</p>`;
  const row = (label, value) => `<tr><td style="padding:4px 16px 4px 0;color:#4a4c40;font-weight:700;white-space:nowrap;">${label}</td><td style="padding:4px 0;">${value}</td></tr>`;
  const html = `<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${ev.name}</title></head>
<body style="margin:0;padding:0;background:#f4f5ef;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f5ef;"><tr><td align="center" style="padding:24px 12px;">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:#ffffff;border-radius:12px;overflow:hidden;font-family:Montserrat,Arial,Helvetica,sans-serif;color:#23251f;font-size:15px;line-height:1.6;">
<tr><td style="background:${ev.colour};padding:28px 32px;">
<p style="margin:0;color:#f7ff99;font-weight:700;font-size:12px;letter-spacing:1.5px;text-transform:uppercase;">${esc(ev.kind)}</p>
<p style="margin:4px 0 0;color:#ffffff;font-weight:800;font-style:italic;font-size:30px;line-height:1.1;text-transform:uppercase;">${ev.name}</p>
</td></tr>
<tr><td style="padding:32px;">
${p(`Dear ${firstName},`)}
${p(esc(intro).replace(ev.name, `<strong>${ev.name}</strong>`))}
${p(esc(about))}
<p style="margin:24px 0 8px;font-weight:700;color:#4a4c40;font-size:16px;">Event details</p>
<table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 0 16px;border-left:4px solid ${ev.colour};padding-left:12px;">
${row("Date", ev.longDate)}${row("Time", ev.time)}${row("Location", VENUE)}
</table>
${p("Light refreshments and networking to follow.")}
${p(limited)}
${p(ev.closing)}
${p("Warm regards,<br><strong>The Nuvello Relocations Team</strong>", "margin-bottom:24px;")}
<table role="presentation" cellpadding="0" cellspacing="0"><tr>
<td style="padding-right:12px;"><img src="${LOGO_URL}" width="32" height="42" alt="Nuvello" style="display:block;border:0;"></td>
<td style="color:#4a4c40;font-size:13px;line-height:1.3;"><strong>Nuvello</strong><br>Relocations</td>
</tr></table>
<p style="margin:16px 0 0;color:${ev.colour};font-weight:700;font-style:italic;">Prepare. Relocate. Belong.</p>
</td></tr>
</table>
</td></tr></table>
</body></html>`;
  return { text, html };
}

// The two emails for one registration. The guest email is approved fixed text plus a
// letters-only first name (see safeFirstName).
export function registrationEmails(data, env, now) {
  const domain = env.SMTP_USER.split("@")[1];
  const ev = EVENT;
  const rsvp = [
    `New registration for ${ev.name} — ${ev.kind}`,
    "",
    `Name:              ${data.name}`,
    `Phone:             ${data.phone}`,
    `Work email:        ${data.email}`,
    `Company:           ${data.company}`,
    `LinkedIn Profile:  ${data.role}`,
    `Agreed to other communications: ${data.marketing ? "Yes" : "No"}`,
    "",
    `Received: ${now.toISOString()}`,
  ].join("\n");
  const guest = guestEmail(safeFirstName(data.name), ev);
  return [
    { to: env.RSVP_TO, replyTo: data.email, subject: `New RSVP — ${ev.name} Roundtable (${ev.date})`, text: rsvp },
    { to: data.email, replyTo: env.RSVP_TO, subject: `${ev.name} | Thank you for registering your interest`, text: guest.text, html: guest.html },
  ].map((m) => ({ ...m, raw: buildMessage({ ...m, from: env.SMTP_USER, domain, now }) }));
}

// SMTP DATA: lines starting with "." get an extra "." (RFC 5321 4.5.2).
export const dotStuff = (raw) => raw.replace(/(^|\r\n)\./g, "$1..");
