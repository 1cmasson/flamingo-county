# Flamingo County Permit Helper

A free, bilingual (English and Spanish) Flamingo County app that helps people in Hialeah get a building permit ready **before** they apply on the city's portal. People check which papers they need, fill out the application once, and get a clean, checked packet that is quick for the city to review.

**It is independent.** It is Flamingo County's, not the City of Hialeah's. Every screen has a yellow banner in both languages saying so, with a link to the city's official portal. There is no city seal, logo, photo or official-sounding wording. The look is Flamingo County's own: ink, hot pink, cyan and yellow, the Luckiest Guy headline font and the flamingo mascot. Flamingo County's pink and black are close to the city's own colors, so the name, the mascot and the yellow banner are what keep it from looking official. Keep all three.

## What it does

1. **Pick your job** (roof, windows/doors, shutters, fence, aluminum roof/awning, shed, driveway, slab, pool, addition, repairs, water heater, or "something else").
2. **Answer 3 big-button questions** (who does the work, type of property, rough cost).
3. **Get a checklist** built from the city's own published requirements. Every item links to the city page or PDF it came from. Items marked "Our tip" are suggestions, not city rules.
4. **Check my papers (AI):** scan papers with the phone camera, or pick photos or PDFs. "Scan a paper with my camera" opens the phone's own camera at full quality, one page at a time. Each page is cropped to the sheet, cleaned up to look scanned, and checked for blur ("this page looks blurry, take it again"). Pages can be turned or retaken, and "Done with this paper" joins them into one PDF, all inside the browser (public/scan.js, no library). Claude compares them with the checklist and with what the person typed, item by item: "Have it / Take a look / Missing". It never says "approved".
5. **Fill out my application:** 3 or 4 short screens that mirror the city's Permit Application (form 3124): job address and folio, owner, contractor (only if a contractor does the work), and the work itself. The app suggests the permit type, the type of improvement and an English description of work, because the city's form is in English.
6. **My packet:** a "Ready / Almost / Not yet" check of the whole thing:
   - what to fix first (blank boxes, missing papers, a folio that isn't 13 digits, a ZIP outside Hialeah, the $5,000 Notice of Commencement, Sunbiz when a company owns the property, notary signatures, owner-builder residency, the small-job exemption, a roof job with no size), plus a rough roofing fee from the city's roofing fee sheet
   - the papers still missing, with boxes to tick
   - the filled application, laid out like the city's form, with a **Copy** button on every line for pasting into the portal
   - step-by-step sending on the city's portal (Location, Type, Contacts, More info, Attachments grouped the way the portal groups them, Review and submit, upfront fee)
   - Print, "Send it to myself or my contractor" (the phone's share sheet or a blank email), and a link to the city's application PDF to print and sign before a notary
7. **Describe your job (AI):** for "something else", type one sentence and it points to the right checklist or says to ask the city.
8. **See an example (demo):** three sample cases (Maria's fence, José's water heater, the Garcias' roof). The presenter taps the button with the 👈 arrow on each screen, all the way to the packet. The fence ends not ready yet (three papers missing), and the water heater and the roof end almost ready, each for a different reason. The roof shows the most common real mistake: the house number on one paper doesn't match the application, and a roof-to-wall affidavit still needs its notary. The demo uses made-up sample data, costs nothing and works even if the AI key is not set.

Extras: big text button (A+), language toggle on every screen, print-friendly list and packet, phone-first, dark mode, no accounts, no tracking. What people type stays in that browser tab only (sessionStorage) and is cleared when they close it. Nothing is stored on a server.

## Sending it to the city for people (not built, and why)

Today the person sends the packet themselves on the city's portal. Sending it for them can't be done well yet:

- The city's application needs the owner's signature, and the contractor qualifier's when there is one, each **in front of a notary**. It also has an owner's electronic submission statement made under penalty of perjury. Only the person can do those.
- On the portal, whoever applies is added as the applicant from their own account. There is no public way for an outside site to file on someone's behalf, and the site must never ask for people's portal passwords.

Two ways to get there:

1. **A pilot with the city (best):** the city agrees to take Flamingo County packets. That could start as simply as a packet code that intake staff look up, and later become a direct hand-off through the city's EnerGov system, which only the city can open.
2. **Flamingo County as a permit runner:** with each owner's written authorization, a person from Flamingo County files for them. That needs the city's rules on agents and runners, legal review, insurance, and careful handling of people's ID papers.

## Files

```
public/index.html      page shell
public/styles.css      Flamingo County look
public/app.js          screens, the application and the packet
public/scan.js         camera scanning: crop, clean up, blur check, pages into one PDF
public/data.js         permit rules, the application's fields, packet checks, wording (EN/ES), official links, demo cases
public/img/            Flamingo County icon and mascot
netlify/functions/precheck.mjs   the AI part (one Netlify Function at /api/precheck)
netlify.toml           Netlify settings (no build step)
package.json           one dependency: @anthropic-ai/sdk
```

## Deploy on Netlify (from a Mac)

You need: Node 20 or newer, a Netlify account, and an Anthropic API key.

```bash
cd hialeah-permit-helper
npm install
npm install -g netlify-cli        # once, if `netlify` isn't installed
netlify login                     # opens the browser
netlify init                      # choose "Create & configure a new project"; build command: leave empty; publish directory: public
netlify env:set ANTHROPIC_API_KEY "sk-ant-..."   # paste the real key; never put it in the code
netlify deploy --prod
```

The last command prints the live address. Open it on a phone and try "See an example" first, then a real checklist and application.

If `netlify init` asks to link a Git repo, you can skip it; `netlify deploy --prod` uploads this folder directly.

A friendly address like `permits.flamingocounty.com` can be added later under the Netlify project's Domain settings, with one DNS record at the domain's registrar.

### Environment variables

| Name | Required | What it does |
|---|---|---|
| `ANTHROPIC_API_KEY` | Yes, for the AI parts | Your Anthropic API key. Without it, the checklist, the application, the packet and the demo still work, and the AI buttons say "coming soon". |
| `ANTHROPIC_MODEL` | No | Defaults to `claude-opus-5-5`. |
| `PRECHECK_EFFORT` | No | Defaults to `low` so answers come back fast (Netlify cuts a function off after about a minute). `medium` is more thorough but slower. |
| `PER_IP_PER_HOUR` | No | Rough limit of AI checks per visitor per hour. Default 20. |

### Before you share the link

- **Set a monthly spend limit** on the API key in the Anthropic Console. That is the real cap on cost.
- Expected cost: about $0.10 to $0.50 per paper check (a few photos or a short PDF), and a few cents per "describe your job" question. The application and packet cost nothing. Netlify's free plan is enough for a pilot.
- Try it locally first if you like: `npx netlify dev` then open http://localhost:8888.
- **Before showing the mayor:** open the live link on a phone, tap "See an example", and follow the 👈 arrow through one case in English and one in Spanish, all the way to the packet. Then fill out one real application and run one real "Check my papers" with a photo of any document to confirm the AI key works. The screens were tested in a simulated browser but not yet looked at on a real phone.

## How the AI check works (and its limits)

- The page shrinks photos in the browser, then sends them with the job answers, and the few details typed into the application (address, owner, contractor, license, description, value, size), to `/api/precheck`.
- The function builds the same checklist from `public/data.js`, sends it with the files to Claude (`claude-opus-5-5`, structured JSON output, server-side fallback on), and streams back one JSON answer. It also points out when a paper shows a different owner, address, contractor or license than what was typed, when two papers disagree with each other (even by one digit of the house number), and when a paper's notary part is blank.
- Limits: up to 6 files, PDFs under 3 MB each, about 3 MB total. Only photos and PDFs.
- Files are not saved by this site. They are sent to Anthropic's API for that one check.
- The AI only says what it sees. It can be wrong. It never approves anything. Only the City of Hialeah decides.

## Keeping the rules current

All city facts live in `public/data.js`, each with the source it came from. They were checked on **2026-12-09** against:

- City: Permit Requirements page — https://www.hialeahfl.gov/773/Permit-Requirements
- City: General Permit Requirements PDF — https://www.hialeahfl.gov/DocumentCenter/View/7553/Permit-Requirements
- City: How to Submit an Online Permit PDF — https://www.hialeahfl.gov/DocumentCenter/View/17425
- City: Permit Application PDF — https://www.hialeahfl.gov/DocumentCenter/View/3124/Permit-Application-PDF
- City: Building Permit Exemptions (HB 803, July 2026) — https://www.hialeahfl.gov/1221/Building-Permit-Exemptions-for-Residenti
- Florida Statutes 553.792 — https://m.flsenate.gov/Statutes/553.792
- City: Roofing Package (HVHZ roofing application, fee sheet, Owners Notification, roof-to-wall affidavit, inspections) — https://www.hialeahfl.gov/DocumentCenter/View/18631/Roofing-Package-Code-2023pdf
- City: Schedule an Inspection — https://www.hialeahfl.gov/208/Schedule-an-Inspection
- Florida Statutes 489.103 (owner-builder disclosure and rules) — https://m.flsenate.gov/statutes/489.103
- Florida Statutes 553.844 (roof-to-wall connections when re-roofing) — https://m.flsenate.gov/statutes/553.844

Re-check those pages every month or when the city announces changes, edit `data.js`, update `CHECKED_ON`, and run `netlify deploy --prod`.

### Known gaps to confirm with the city

- **Notice of Commencement threshold:** the city's web page says $5,000; the older PDF says $2,500. The site uses $5,000 and tells people in the $2,500–$5,000 range to ask.
- **Water heaters:** the city's checklist has no separate entry. The site says a plumbing permit is needed (plumbing is not covered by the small-job exemption) and suggests asking the Building Department what else to bring.
- **"2 copies":** the city's list is written for paper. Online, one upload per document appears to be what the portal expects.
- **Small-job exemption:** the site only mentions it and links the city's page. It never tells anyone they are exempt.
- **Roofs and the small-job exemption:** the city's exemption page doesn't mention roofs. The site says to ask before counting on it for a roof.
- **Which roof affidavits an owner-builder signs:** the Roofing Package's sheathing and roofing affidavits are written for the roofing contractor's qualifier. The site tells owner-builders to ask the city which ones they sign.
- **Roof-to-wall affidavit:** state law (553.844) requires roof-to-wall work on some homes when re-roofing. The site lists the affidavit for houses and tells people to ask which version fits.
- **No yearly limit on owner-builder permits:** neither the city nor state law sets one. The law does say the owner must appear in person to sign, and that selling within a year suggests the work wasn't for their own use.
- **Reinspection fees:** not yet read from the city's fee page.
- **Permit type and improvement names:** the app suggests the names printed on the city's paper form. The portal's own list of types may word them differently, so the packet says "pick the one that matches".

## Ideas for the pilot with the city

- City staff review the checklists once and mark anything outdated.
- The city accepts Flamingo County packets at intake (see "Sending it to the city for people").
- Fill the city's application PDF automatically from the answers, so people only print, sign and notarize.
- Add the city's own fee examples and a "what happens after you apply" timeline.
- Track (anonymously) which items are most often missing, to show where applications stall.
