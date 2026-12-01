# Pessimism Prism

A miserable little oracle: **80 generic predictions and 336 targeted predictions across 27 work and life categories**. Original rude, occasionally sweary, mildly gross comedy about minor inconveniences. No accounts, trackers, remote fonts, or runtime dependencies.

**Live:** https://kinghaigy.github.io/pessimistic-prism/

## Meet the void

The page opens with a small "Tap or shake" overlay which disappears on the first tap, click, keypress requesting a fortune, or recognised shake. After 1.6 seconds, a white triangle rises from the darkness amid bubbles, rotating from a blurred, distant shape into focus against the glass. Its final rotation stays within ±30 degrees of horizontal, with a slight retained 3D tilt. Shake gently, tap or click the darkness, or focus it and press Space/Enter for another. Two small movement impulses trigger a shake; a single bump does not. Movement accumulates across sensor samples so a gentler shake works even at high sampling rates. Bubbles start with the first movement impulse, building into foam while drifting upward and shifting opposite the phone's motion. They keep floating away after motion stops, independently of the triangle; taps also create floating bubbles. While shaking, the triangle stays submerged until 650 ms after the last movement impulse. Stronger motion creates more bubbles, with a cap of 240 at once to keep performance manageable. Rapid taps replace the pending fortune with the latest request.

Each recognised shake/movement during shaking, tap, or keyboard request renews a 30-second screen-awake window using Screen Wake Lock. It is released after inactivity or when the page is hidden. Browsers cannot directly reset the operating system's screen timeout; if Wake Lock is unsupported or denied, an accessible status explains that the device timeout still applies. Support and power-saving restrictions vary by browser.

After three user-requested predictions, the void asks for your misery sources. Choose as many work and life categories as apply; targeted predictions cycle through the selected sources. **Blend in general misery** is on by default for every combination, and can be switched off. Clear all restores general misery only; an empty selection always provides general predictions even if the blend is off. Each pool is shuffled and exhausted before repeating, with no immediate repeat across refills. The visible **Misery customisation** button reopens the full list at any time; long-press/right-click or P also works. Choices and dismissal are saved only in this browser, and earlier single-profession choices migrate automatically with general blending enabled. Blocked storage triggers an accessible announcement and choices work for the current visit.

Motion listeners are installed immediately at startup. Browsers without a permission gate can shake from the start, even before the first automatic fortune. iOS requires a user gesture and native permission approval: the first tap in the darkness requests permission, without an extra enable button. A website cannot bypass that restriction or request permission from a shake. Denials/errors are announced accessibly without adding visible UI; tap/keyboard remain available. HTTPS and device/browser support are required. Hold on to your phone. Physical shaking sensitivity varies by device; automated checks use synthetic sensor events, not physical hardware.

The app respects reduced-motion preferences and uses native controls, a keyboard-accessible dialog, a labelled selector, and live announcements. Predictions are jokes, not advice.

## Run and maintain

At the 240-bubble limit, new births wait for older bubbles to float away rather than replacing them mid-animation. Motion offsets apply immediately, without easing that can cancel out rapid alternating shakes.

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

Pages uses **GitHub Actions** as its source. Open **Actions > Verify and publish > Run workflow**, select `main`, and run it. Wait for the `deploy` job to finish, then open the site address above.

Pushes and pull requests run checks automatically. Deployment runs only when the workflow is manually triggered, after the checks pass. Only static app files are published. Relative paths support the repository subpath.

## Research and writing

All jokes are newly written, not copied from lists, forums, or the sources below. Research grounded some technical annoyances; the remaining trades use recognisable workplace situations rather than claiming exhaustive occupational research. External websites were unreachable during research, so these primary sources were read through public GitHub copies:

- [Moodle file submission source](https://github.com/moodle/moodle/blob/main/public/mod/assign/submission/file/lang/en/assignsubmission_file.php): accepted file types, file counts, and size limits informed teacher/student upload frustrations.
- [OpenPrinting CUPS overview](https://github.com/OpenPrinting/cups/blob/master/doc/help/overview.html): printer queues, jobs, drivers, and paper status informed printer/office jokes.
- [Klipper pressure advance](https://github.com/Klipper3d/klipper/blob/master/docs/Pressure_Advance.md): corner blobbing and tuning informed the engineer's long-print disappointment.
- [GitHub Desktop known issues](https://github.com/desktop/desktop/blob/development/docs/known-issues.md): authentication, permissions, certificates, and display quirks informed the IT/developer tone.
- [MDN motion permission](https://github.com/mdn/content/blob/main/files/en-us/web/api/devicemotionevent/requestpermission_static/index.md): permission must be requested during a user gesture, informing the explicit enable button and fallback.

### Work and life additions

Parent, Christmas with in-laws, and Farmer each add 16 original predictions. Farming is now separate from gardening; the existing gardener selection keeps its ID and content. Research for these additions used public project discussions after parenting, relationships, and agricultural-extension websites failed DNS resolution:

- [Baby Buddy timer context discussion](https://github.com/babybuddy/babybuddy/issues/575) describes juggling feeding, sleeping and tummy-time timers; this grounded the forgotten feeding-timer joke. Other parent situations (bedtime negotiations, lunchboxes, preferred cups) are original observational comedy.
- [Tandoor holiday menu planning](https://github.com/TandoorRecipes/recipes/issues/1144) describes Christmas meal components, dietary preferences and coordinating preparation times. This grounded competing oven requirements, side-dish timing and fridge-space misery. The in-law dialogue is invented, not attributed to the discussion.
- [farmOS asset timeline discussion](https://github.com/farmOS/farmOS/issues/308) describes tracking rain alongside plantings, animals and equipment. This grounded weather windows and farm record-keeping. The equipment and livestock mishaps are original everyday scenarios, not findings about their frequency.

Sources: teacher, electrician, plumber, carpenter, mechanic, builder, nurse, chef, barista, hospitality, retail, software developer, IT support, designer, office/admin, accountant, hairdresser, delivery driver, cleaner, engineer, photographer, student, gardener, parent, Christmas with in-laws, farmer, and freelancer.
