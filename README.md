# Pessimistic Prism

A miserable little oracle: **80 generic predictions and 288 job-specific predictions across 24 professions**. Original rude, occasionally sweary, mildly gross comedy about minor inconveniences. No accounts, trackers, remote fonts, or runtime dependencies.

**Site address once Pages is enabled:** https://kinghaigy.github.io/pessimistic-prism/

## Meet the void

The page starts completely black. After 1.6 seconds, a prediction drifts into view; understated controls follow. Shake your phone, tap the darkness, or focus it and press Space/Enter for another. Repeated movement triggers a shake; a single bump does not. A short cooldown prevents a flurry of predictions.

After three user-requested predictions, the void asks for your profession. Choose one to mix targeted annoyances with the general pool, or decline. Each pool is shuffled and exhausted before repeating, with no immediate repeat across refills. Change or remove the profession using the footer. The choice and dismissal are saved only in this browser; blocked storage triggers a notice and choices work for the current visit.

iOS requires tapping **Enable shaking** before the browser can request motion permission. Other supported browsers listen automatically. HTTPS and device/browser support are required; permission denial, absent sensors, and desktops retain tap/keyboard controls. Hold on to your phone. Physical shaking sensitivity varies by device; automated checks use synthetic sensor events, not physical hardware.

The app respects reduced-motion preferences and uses native controls, a keyboard-accessible dialog, a labelled selector, and live announcements. Predictions are jokes, not advice.

## Run and maintain

Serve this directory over HTTP (ES modules don't work by opening `index.html` directly):

```sh
python3 -m http.server 4173 --bind 127.0.0.1
```

Open http://127.0.0.1:4173. Add predictions in `src/fortunes.js`; the profession picker populates automatically. Keep jokes original and about everyday absurdities rather than real harm.

Development checks require Node.js 22+, npm, and Python 3:

```sh
npm ci
npm test
npx playwright install --with-deps chromium
npm run test:browser
```

## Publish on GitHub Pages

The session that created this app could write repository contents but GitHub denied its request to enable Pages (`403 Resource not accessible by integration`). A repository administrator needs to complete this one-time setup:

1. Open **Settings > Pages** and select **GitHub Actions** as the source.
2. Open **Actions > Verify and publish > Run workflow**, select `main`, and run it.
3. Wait for the `deploy` job to finish, then open the site address above.

Pushes and pull requests run checks automatically. Deployment runs only when the workflow is manually triggered, after the checks pass. Only static app files are published. Relative paths support the repository subpath.

## Research and writing

All jokes are newly written, not copied from lists, forums, or the sources below. Research grounded some technical annoyances; the remaining trades use recognisable workplace situations rather than claiming exhaustive occupational research. External websites were unreachable during research, so these primary sources were read through public GitHub copies:

- [Moodle file submission source](https://github.com/moodle/moodle/blob/main/public/mod/assign/submission/file/lang/en/assignsubmission_file.php): accepted file types, file counts, and size limits informed teacher/student upload frustrations.
- [OpenPrinting CUPS overview](https://github.com/OpenPrinting/cups/blob/master/doc/help/overview.html): printer queues, jobs, drivers, and paper status informed printer/office jokes.
- [Klipper pressure advance](https://github.com/Klipper3d/klipper/blob/master/docs/Pressure_Advance.md): corner blobbing and tuning informed the engineer's long-print disappointment.
- [GitHub Desktop known issues](https://github.com/desktop/desktop/blob/development/docs/known-issues.md): authentication, permissions, certificates, and display quirks informed the IT/developer tone.
- [MDN motion permission](https://github.com/mdn/content/blob/main/files/en-us/web/api/devicemotionevent/requestpermission_static/index.md): permission must be requested during a user gesture, informing the explicit enable button and fallback.

Professions: teacher, electrician, plumber, carpenter, mechanic, builder, nurse, chef, barista, hospitality, retail, software developer, IT support, designer, office/admin, accountant, hairdresser, delivery driver, cleaner, engineer, photographer, student, gardener, and freelancer.
