// Run: node --test worker/test
import { test } from "node:test";
import assert from "node:assert/strict";
import { validate, registrationEmails, buildMessage, dotStuff, safeFirstName } from "../src/lib.js";

const good = { name: " Sara ", phone: "+971 50 123 4567", email: "sara@company.ae", company: "Acme", role: "HR Lead", marketing: true, token: "t" };
const env = { SMTP_USER: "AI@nuvellorealestate.ae", RSVP_TO: "relocation@nuvellorealestate.ae" };

test("accepts a good registration and trims it", () => {
  const v = validate(good);
  assert.equal(v.ok, true);
  assert.equal(v.data.name, "Sara");
});

test("rejects bad input", () => {
  const bad = {
    unknownField: { ...good, admin: true },
    spacesName: { ...good, name: "   " },
    dashesPhone: { ...good, phone: "-------" },
    noTld: { ...good, email: "a@b" },
    headerInjection: { ...good, email: "x@y.com\r\nBcc: z@w.com" },
    controlInName: { ...good, name: "A\nB" },
    tooLong: { ...good, company: "x".repeat(121) },
    noToken: { ...good, token: "" },
    marketingNotBool: { ...good, marketing: "yes" },
    nonAsciiEmail: { ...good, email: "jos\u00e9@company.ae" },
    rtlOverride: { ...good, name: "Test\u202Etxt.exe" },
    zeroWidth: { ...good, company: "Ev\u200Bil" },
    lineSeparator: { ...good, role: "A\u2028B" },
    eventField: { ...good, event: "beyond-arrival" },
  };
  for (const [label, body] of Object.entries(bad)) assert.equal(validate(body).ok, false, label);
  assert.equal(validate([]).ok, false);
  assert.equal(validate(null).ok, false);
});

test("builds the two emails; guest email contains no submitted text", () => {
  const data = validate({ ...good, name: "<script>Evil</script>", company: "Visit evil.example" }).data;
  const [rsvp, guest] = registrationEmails(data, env, new Date("2026-11-26T10:00:00Z"));
  assert.equal(rsvp.to, env.RSVP_TO);
  assert.equal(rsvp.replyTo, "sara@company.ae");
  assert.match(rsvp.text, /Agreed to other communications: Yes/);
  assert.equal(guest.to, "sara@company.ae");
  assert.doesNotMatch(guest.text, /Evil|evil\.example/);
  assert.match(guest.raw, /^From: "Nuvello Relocations" <AI@nuvellorealestate\.ae>\r\n/);
  assert.doesNotMatch(guest.raw.split("\r\n\r\n")[0], /\n(?!\S)/); // no folded or injected header lines
});

test("only a letters-only first name reaches the guest email", () => {
  const cases = {
    "Sarah Al Mansoori": "Sarah", "sarah": "Sarah", "José García": "José", "O'Brien": "O'Brien",
    "Anne-Marie": "Anne-Marie", "آمنة الشامسي": "آمنة",
    "http://evil.example": "Guest", "<script>x</script>": "Guest", "1234": "Guest",
    "Win$$$ prize": "Guest", ["a".repeat(31)]: "Guest", "": "Guest",
  };
  for (const [input, out] of Object.entries(cases)) assert.equal(safeFirstName(input), out, input);
});

test("guest email: approved wording, first name, branded HTML plus plain text", () => {
  const data = validate({ ...good, name: "sarah Evil.example" }).data;
  const [rsvp, guest] = registrationEmails(data, env, new Date("2026-12-07T10:00:00Z"));
  assert.equal(guest.subject, "Beyond the Appointment | Thank you for registering your interest");
  assert.equal(rsvp.subject, "New RSVP — Beyond the Appointment Roundtable (15 January 2027)");
  assert.match(rsvp.text, /^New registration for Beyond the Appointment — HR & Healthcare Mobility Industry Roundtable/);
  assert.match(guest.text, /^Dear Sarah,\n/);
  assert.match(guest.text, /exclusive HR & Healthcare Mobility Industry Roundtable hosted by Nuvello Relocations\./);
  assert.match(guest.text, /Date: Friday, 15th January 2027\nTime: 9:00am – 10:30am\nLocation: Nuvello Head Office, DIP 1, Dubai/);
  assert.match(guest.text, /Light refreshments and networking to follow\./);
  assert.match(guest.text, /supporting the life around a new healthcare role\.\n/);
  assert.match(guest.text, /Prepare\. Relocate\. Belong\.$/);
  assert.doesNotMatch(guest.text + guest.html, /Evil|evil\.example|Beyond Arrival/);
  assert.match(guest.raw, /Content-Type: multipart\/alternative; boundary="=_nuvello_/);
  assert.match(guest.html, /Dear Sarah,/);
  assert.match(guest.html, /HR &amp; Healthcare Mobility/);
});

test("message body is base64 and decodes to the text", () => {
  const raw = buildMessage({ from: "a@b.co", to: "c@d.co", subject: "Hi — there", text: "Line 1\n.Line 2", domain: "b.co", id: "x" });
  const body = raw.split("\r\n\r\n")[1].replace(/\r\n/g, "");
  assert.equal(new TextDecoder().decode(Uint8Array.from(atob(body), (c) => c.charCodeAt(0))), "Line 1\r\n.Line 2");
});

test("dot-stuffing protects the end-of-message marker", () => {
  assert.equal(dotStuff(".a\r\n.\r\nb"), "..a\r\n..\r\nb");
});


test("LinkedIn profile: up to 200 characters, shown in the RSVP", () => {
  const url = "https://www.linkedin.com/in/" + "a".repeat(172);
  assert.equal(url.length, 200);
  const data = validate({ ...good, role: url }).data;
  assert.match(registrationEmails(data, env, new Date())[0].text, /\nLinkedIn Profile: {2}https:\/\/www\.linkedin\.com\/in\/a+\n/);
  assert.equal(validate({ ...good, role: url + "a" }).ok, false);
});
