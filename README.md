# CertTrack

A mobile-first web app that tracks how close I am to earning my IT and software certifications.

**Live demo:** https://YOUR-USERNAME.github.io/cert-tracker/?demo=1

## Features
- **Certs:** 32 certifications (12 of them free) with price, estimated study hours, 1-5 star difficulty, filters, official links and a readiness score
- **Cards:** Anki-style decks with spaced repetition (a simplified SM-2), your own cards and decks, backup and restore
- **Study:** video series and reading for each cert, with a checklist
- **Accounts:** sign in, create an account, forgot password. Each person's progress is encrypted with their password on this device (see [SECURITY.md](SECURITY.md))
- **Student deals:** tick "I'm a student" to see each vendor's student offer, with the student price used in sorting and fees left
- **Sort by price** low to high (the default) or high to low, and a **Free only** price filter
- Installable on a phone and works offline (the videos and links still need internet)

## Readiness score
40% study hours logged, 30% resources checked off, 30% flashcards learned (interval of 3+ days). Passed counts as 100%.
This is a study-progress estimate, not a prediction of passing.

## Built with
Plain HTML, CSS and JavaScript. No build step and no dependencies. Data stays in your browser (localStorage).

## Run it
    python3 -m http.server 8000     # then open http://localhost:8000
    node --test tests/*.test.js     # run the tests

## Put the live demo on GitHub Pages
1. Create a new **public** repository named `cert-tracker`.
2. Upload everything in this folder (on github.com: **Add file > Upload files**, drag in the files and folders).
3. Go to **Settings > Pages**. Under **Build and deployment**, choose **Deploy from a branch**, then `main` and `/ (root)`. Save.
4. After a minute or two the site is at `https://YOUR-USERNAME.github.io/cert-tracker/`.
5. Replace `YOUR-USERNAME` in the demo link above.

`?demo=1` shows sample progress without signing in, and is stored separately from your real data.

Progress saved before accounts existed is offered to the first account you create, then the old unencrypted copy is removed.

## Add it to your phone
- **iPhone (Safari):** Share > Add to Home Screen
- **Android (Chrome):** menu > Add to Home screen / Install app

## Updating the catalog
Certs, links, starter cards and student offers (`STUDENT`) live in `js/data.js`. Prices are US list prices checked in December 2026.
Study hours and star ratings are estimates.
