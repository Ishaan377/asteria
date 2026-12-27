# Asteria design system

Read this before changing any screen. Asteria is a study tool with one beautiful sky in it, not a stargazing app. Values here match `app/globals.css`; if they ever differ, the code wins and this file gets fixed.

## The two rules

1. **Night is where you look, daylight is where you work.** Midnight indigo appears where there is a map, in the sidebar, in the medal cabinet and on the landing page's showpieces. Everything a student reads, types or answers is on bright paper. The study screens (`.squared`) have faint exercise paper behind them, thinning out as it goes down.
2. **One tick per idea.** Progress is always a row of small ticks, one per concept (`Ticks`). Wrapped into a circle, the same ticks are the subject's medal (`Medal`). No rings, percentages or bars for understanding.

Keep space words out of the interface. It says concept, map, gap and test. "Star" appears only when telling someone to pick one on the map.

## Colour

| Token | Value | Use |
|---|---|---|
| `--paper` / `--card` | `#f3f4fc` / `#ffffff` | Page and panels |
| `--sand` / `--paper-2` | `#e9ebfa` / `#e6e8f7` | Quiet bands, soft buttons |
| `--line` | `#d3d7ee` | Hairline borders. Panels have a border, not a shadow |
| `--ink` / `--ink-2` / `--muted` | `#151a3d` / `#3c4270` / `#585e89` | Text, all above 4.5:1 on paper |
| `--night` / `--dusk` | `#0d1130` / `#151a45` | The sky, and the sidebar. Put `.on-night` on the container so buttons, ticks and focus rings adapt, and `.daylight` on a white card lying on it |
| `--indigo` | `#5157e6` | Electric periwinkle: the one primary action, links, the current step |
| `--mint` / `--m-green` | `#63e6be` / `#1fae86` | Understood, and nothing else |
| Shaky / gap / not tested | `#e9a93a` / `#d6457f` / `#9aa0c4` | Never alarm red |
| Small signs on paper | `--g-*`, `text-good`, `text-bad` | Darker versions that pass on white |
| Bronze, silver, gold | `.medal-disc`, `Trophy` | Only on something earned |

In the sky, state is never shown by colour alone: understood is a bright star with a full ring, shaky a half ring, a gap a dark disc with a lit rim, not tested a small plain star. `StarGlyph` draws the same marks on paper.

## Type

- Display: **Funnel Display** 600 to 700, tight tracking, for headings, names and numbers that matter.
- Body: **Funnel Sans**. Hindi: **Noto Sans Devanagari**. Readable-font option: **Atkinson Hyperlegible** (Settings).
- Handwriting: **Kalam**, for a student's own working on a drawn paper, and nowhere else.
- Fractions are set one number over another wherever maths is shown (`MathText`). It only touches text that is clearly maths, so 9/11 and 24/7 stay as written.
- Fonts are self-hosted. Sentence case everywhere. No small label above a heading: put the verb in the heading ("Start with Fractions").

## Shape and space

- Large panels 26 px, cards 18 to 22 px, buttons 12 px and at least 48 px tall (44 px for `.btn-sm`). No pill buttons.
- `.print-card` is the one result that matters on a screen. Its graduated top edge is the only ornament.
- Every tap target is at least 44 × 44 px. No sideways scrolling at 320, 390 or 1280 px.
- Learning screens share one centred column (`.learn-x`) and use both halves of it on a laptop, so little needs scrolling.
- A subject page opens on its map. Topics, notes and tests sit below it.

## Awards

- Medals come from the share of a subject's concepts that are understood: bronze at a quarter, silver at three fifths, gold at all of them (`lib/medals.ts`). They can slip back if a review goes badly.
- One trophy grows with the number of gold subjects: one, three, five.
- Until the first medal, the disc fills with bronze from the bottom, so progress towards it is visible from the first answer.
- Everything won is in the cabinet at **Medals** (`Cabinet`), with five "firsts" that name real learning moments (`lib/milestones.ts`). Elsewhere a medal is only the subject's own badge, and it shows once at the answer that earned it (`MedalEarned`). No points, streaks, confetti or leaderboards.
- A badge travels: opening a subject or the cabinet carries the same medal across to the new page (`Medal` with a `name`).

## Getting around

- One frame for the app and the public sample (`components/shell/Frame.tsx`): a sidebar on a laptop, a dock of four plus **More** on a phone. Account sits at the foot of it, Settings just above.
- Tabs are views of one page, so Back never steps through them (`TabLink`, `lib/tabs.ts`). From the sample, one Back leaves for the page before it. Signed in, Home is a dashboard, so one Back returns there. A lesson, a question or a subject is a real page and keeps its step.
- Behind the sidebar, rows of tiny logo stars drift past each other at 45 degrees (`StarRows`, tuned in `components/shell/stars.ts`). A phone gets the same night in its dock and in the **More** sheet, with stars a third smaller and the same gaps between them (`FINE`), and they glow for a moment where a finger lands. The open tab has no box: it is the stars under it, lit, and the light slides with the highlight, down the sidebar or along the dock. The slide starts with the tap, before the new page is drawn, so a slow phone doesn't lose it. Around the cursor they light in three rings, always dimmer than the tab. Resting stars are only just lighter than the sidebar, they go almost dark behind words, and they stand still when motion is turned down. Every colour is a lighter shade of the sidebar, never white.
- The logo goes to the dashboard once signed in, and to the front page from the sample.
- On the learning screens the sidebar shrinks to icons and the dock steps aside, so the work has the room.
- The map's own tools sit on the map. A concept's panel lies over its right side, or rises from the bottom on a phone, so opening one never resizes the sky.
- One recommended step per concept. The rest wait under "Other ways to study it".

## Paper on a dark desk

- What a person or an AI has written appears on paper: squared sheets, Kalam for handwriting, a circle or a cross in pen. It lies on the night colour, a degree or two off straight, and is stamped, not badged (`.xray`, `.chk-sheet`, `.pad`).
- Aster's notebook (`Notebook`) is wired along the top, so pages flip up and over. A new page writes itself word by word, once, at the moment he has understood (`WritesItDown`). The words are always the student's.
- A first that is new since the last visit goes from its dashed outline to the real thing and throws a few square sparks (`Firsts`). It never happens twice.

## Settings

- A choice shows what it does. Aster's picture is the real Aster, who changes over in the middle of what he is doing and wonders what happened. The meteors fly behind a small Asteria, and switching them on sends one across the page itself.
- It takes effect at once and is kept on the device. There is no Save button.
- Words on the left, the control on the right, on every row.
- If something can't be chosen here, the line under it says why: no 3D in this browser, or motion is turned down.

## Aster

The classmate who missed the lesson: curious, shy, and never quite aware of what is going on around him. The student teaches him in Teach-Back, and he waves from the front page. He is a close friend, so he is never sarcastic and never disappointed.

- **Drawn like a sign, not a painting.** Flat colour, one darker tone where something needs an edge, no outlines, no gradients, no gloss. He is made of balls and tubes. If a detail doesn't tell a joke or carry a feeling, it goes. The jokes: the pencil he can't find is in his hair, his glasses are taped, his socks don't match and one lace is undone.
- **Two versions, one actor.** `components/classmate/actor.ts` works out every movement; the drawing (`Flat`) and the 3D model (`solid.ts`) only follow it, from the same measurements (`build.ts`). Change a pose once and both change. `Classmate` picks 3D for a device that can run it well and goes back to the drawing if it drops frames. A student who chose 2D or 3D in Settings gets that instead, wherever he appears.
- **Feelings come from the answer.** The AI (or the sample's script) says how he took the last explanation: curious, puzzled, surprised or got it. He thinks while he waits, and beams only when it was right.
- **He reacts while they are still typing**, after a full stop or a pause: lost at something wrong, delighted when it makes sense, otherwise just listening. A line under the box says the same in words. Change the sentence and he goes back to listening. If he isn't sure, he shows nothing: looking confused at someone who is right would be worse than no reaction. It is a hint, never a mark, and can be switched off beside the box.
- On a phone the keyboard covers him, so his head looks over the top of the text box while someone types (`.peek`). The box never moves for it.
- His loose curl bends into a question mark when he is unsure and an exclamation mark when he is startled. The star over his head is only for "I get it".
- He never sits still and never fidgets for attention: breathing, blinking, now and then pushing his glasses up. With motion turned down he only changes pose.
- `/dev/classmate` shows him pose by pose, `/dev/classmate/sheet?film=think,gotit` the way between two.

## Trust, said quietly

- A question whose answer a second AI worked out by itself carries **Answer double-checked** on its label line: small, muted, with an indigo tick. It is a fact about the question, not a reward, so it never moves or grows. When the check couldn't be made, nothing is shown.
- Wherever someone's words, notes or photos go to an AI, the line beside the form names the companies that may read them. It comes from what is switched on (`useAIHelpers`), so it is always true.
- Waiting says what is really happening: asking another AI, a second AI checking, next in line.

## Drawings that teach

- After an answer, a question about a line or a fraction is drawn from its own numbers, with the student's wrong answer beside the right one (`figureFor` in `lib/maths.ts`, `AnswerFigure`). It gives the answer away, so it never shows before one.
- A lesson whose worked example has two points or a fraction gets a version to push around (`Play`): drag the points, or divide the top, the bottom or both. It works for lessons the AI wrote too, and uses no AI itself.
- If the numbers don't agree with the marked answer, nothing is drawn.

## The landing page's three showpieces

Each one is there because it works the way the product does. Don't add a fourth.

| Piece | The idea it carries |
|---|---|
| X-ray slider (`Xray`) | Two papers with the same red cross need different help |
| Exploded topic (`Stack`) | A hard topic rests on others, and a missing one at the bottom makes the rest wobble |
| Departures board (`Board`) | The same holds in any subject |

Under them, the four tiles are working pieces of the product, not pictures of it. `/dev/poster` draws the picture used for shared links.

## Components to reuse

| Need | Use |
|---|---|
| Primary / secondary / quiet button | `.btn-primary`, `.btn-ghost`, `.btn-soft` |
| Two to four options | `components/ui/Segmented.tsx` (sliding highlight; the leading edge moves first). In Settings with the `.pick` classes |
| On/off setting | `Switch` and `SwitchRow` in `components/settings/SwitchRow.tsx` (the knob squashes on its way over) |
| Something a student can choose on this device | `choose()` and `readPrefs()` in `lib/prefs.ts`. Listed in `MARKS`, it is back before the first paint |
| A delete that can't be undone | `components/ui/HoldButton.tsx` (1.5 s hold, drains back if released) |
| Icon that changes state | `.icon-swap` + `.pop-icon` (crossfade with scale and blur) |
| Success on a check or to-do | `pulse()` from `components/ui/motion-client.ts` |
| Result reveal | `.reveal` (mask wipe from the top) |
| Concept map | `Map3D` (never `Map3DInner` directly: it holds the WebGL check and the list fallback) |
| A link from one concept to another | `components/travel/TravelLink.tsx` inside a `StudyProvider`. It stays an ordinary link; the flight only covers the wait |
| A drawn, still map | `components/map/MiniMap.tsx` |
| Progress | `components/ui/Ticks.tsx`, `components/awards/Medal.tsx` |
| A button on the sky | `.sky-btn` |
| Maths in text, a fraction by itself | `components/ui/MathText.tsx`, `components/ui/Frac.tsx` |
| Following the scroll | `components/landing/useProgress.ts` (glides after the page, never takes over the wheel). Give every part of a scene the same share of the scroll, about a screen each |
| When a to-do is due | `DueDay` in `components/planner/Countdown.tsx`: says "Overdue", "Today" or "Tomorrow" |
| Map sounds on/off | `components/ui/SoundToggle.tsx` |

## Motion

- One easing curve: `--swift` (`cubic-bezier(0.23, 1, 0.32, 1)`). UI animations stay under 300 ms; dialogs and sheets may take up to 500 ms.
- Animate `transform` and `opacity` only, with named properties. **Never `transition-all`.**
- Buttons press to `scale(0.97)`. Hover effects only under `(hover: hover) and (pointer: fine)`. **No `hover:scale` on cards**, no looping pulses.
- The more often something is used, the less it animates. Keyboard actions don't animate.
- Popovers grow from their trigger; dialogs stay centred.
- A star opens where it stands: the view closes in on the point that was clicked, its prerequisites fly in from their own places, and closing it retraces the same path (`move` in `components/map/sky/view.ts`). Nothing is rearranged while one is open.
- Dragging past the edge of the map gives a little and springs back.
- On the landing page only, one star at a time strains towards the mouse and its own links act as springy reins: tight when stretched, slack when not, swinging when let go (`components/map/sky/reins.ts`, tuned in `FEEL`). The stars it is tied to give a few pixels at the very end of a hard pull, and nothing past them moves, so the map always keeps its shape. A mouse rushing past catches nothing. Maps people work on stay still under the pointer.
- The light in the medal case follows the mouse and drifts back to its place when the mouse leaves (`Lamp`). It is the only light that does.
- Now and then a small pixel meteor shoots across the plain paper behind a page, from the right down to the left at about 34 degrees (`Meteors`, tuned in `components/shell/meteor-rules.ts`): a head of two square pixels on a long line one pixel thin, a third to three fifths of the page long. Each has its own speed, all of them quick and speeding up, and it is gone in about a second. Always a shade of indigo, never the same one twice running. One comes every 45 to 60 seconds, wherever the student has been in between, and about every half hour it is a storm. On a phone the pixels are finer and the tail shorter. They stay behind everything, and away from lessons, questions and quick checks, where nothing should move behind someone who is thinking. Settings can switch them off. Never make them thicker, brighter or more frequent.
- Things that only slide or fade are handed to the graphics chip (`element.animate`, or a CSS transition of `transform` and `opacity`), all at once if there are many. A storm of forty then costs the page about as much as one meteor. Redrawing a canvas every frame is for what has to react, like the stars under the pointer.
- The flight between two concepts is the one long movement in the app: 0.9 to 1.5 seconds along the real prerequisite links, never past 3.2 seconds, with Skip and Escape. It never delays a page; the page loads underneath. A new activity on the same concept, or a move with no route, gets only a small named note.
- Sound is off until the student turns it on. Four quiet cues, none of them needed to understand anything.
- Every movement respects reduced motion (the device setting and the in-app switch). Only progress that carries meaning, such as the hold-to-confirm fill, keeps its timing.

## Not here

- No greeting headline on Home, no emoji as icons (use `lucide-react` at 16 to 20 px), no glassmorphism, no gradient text, no stock illustrations of people, and never real student names or photos (pilot participants are P1, P2, …).
- Gradients only where something is really lit or metal: the sky, the horizon on the landing page, medals and the trophy.

## Words

- Plain second person: "You're nearly there with fractions", not "Fractions is nearly there". Never put a verb straight after a concept's name.
- Only a confirmed gap is called a "root cause". A slip or an unsure answer is named as such.
- Claim only what the student's own answers show. Never invent results or numbers; the pilot section reports every run, including the ones that didn't improve.
- Say AI can be wrong where AI output appears.

Mix-ups are named in a sentence that starts with a verb: "Adds the two resistances as if they were in series." Never "the student": the person reading it is the student.

## Waiting

- The card that started the work shows how it is going, in place, until the result opens. It never disappears half-way.
- Say what is happening ("Working out what depends on what…"), never a percentage nobody measured.
- If the AI fails, the way on is on the same card: try again, or practise from the map without AI.

## Accessibility

- Skip link, visible focus rings (3 px, periwinkle, white on night), native `<dialog>` for modals.
- No sideways scrolling at 320, 390 or 1280 px.
- The map has a full list view, used automatically without WebGL. With reduced motion, the full map opens as the list, previews hold still, and links go straight to the next screen.
- Every star is a real button: Tab reaches the map, arrow keys move between stars, Enter opens one, Escape goes back.
- Names never overlap each other or cover a star, and step aside for a lit route where they can (`components/map/labels.ts`).
- English / Hindi through `t("English", "हिन्दी")` from `useLang()`.

## Checks before calling a screen done

1. `npx vitest run`, `npx tsc --noEmit`, `npx eslint app components lib`, `npx next build`.
2. Look at the screen at 320, 390 and 1280 px: no overflow, no two-line buttons, contrast passes, every target 44 px, no text under 12 px.
3. Try it with reduced motion on.
