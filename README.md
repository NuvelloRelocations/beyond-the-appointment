# Beyond the Appointment

Registration page for **Beyond the Appointment — HR & Healthcare Mobility Industry Roundtable**, hosted by Nuvello Relocations.

- **When:** Friday 15 January 2027, 9:00am until 10:30am
- **Where:** Nuvello Head Office, DIP 1, Dubai
- **Page:** https://nuvellorelocations.github.io/beyond-the-appointment/

## What is here

| Folder | What |
|---|---|
| `index.html`, `thanks.html`, `privacy.html`, `assets/` | The static page (GitHub Pages, branch `main`, root) |
| `worker/` | Cloudflare Worker `beyond-the-appointment-rsvp`: checks each registration, then sends the RSVP to the events inbox and the approved thank-you email to the guest |
| `tests/` | Phone number pattern check |

## Commands

```
node --test worker/test
node tests/phone-pattern.test.mjs
cd worker && npx wrangler deploy
```

Secrets (`SMTP_PASS`, `TURNSTILE_SECRET`) are set with `npx wrangler secret put <NAME>` and are never stored in this repository.
