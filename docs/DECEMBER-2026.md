# What was added for ForgeHacks December 2026

Asteria was called Backtrack until 22 December 2026, and it existed before the hackathon started. This page separates that earlier work from what was built for it.

## Before the kickoff

- The product itself: subjects, notes and PDF import, AI-built concept maps, the Root Cause diagnosis engine, lessons, Teach-Back, Find the Flaw, spaced reviews, Mistake X-ray, planner, classroom pilots, accounts and the database.
- A public sample at `/try` with a diagnosis, a short lesson and a retest.
- The first map-first subject page, and a 3D map drawn with `react-force-graph-3d`.
- An earlier Constellation concept and prototype. Its idea carries over; its code was not copied.

## Added for ForgeHacks

| What | Where |
| --- | --- |
| The name Asteria and a new visual design for every screen, including the logo, landing page, Home and learning screens | `app/globals.css`, `components/landing`, `components/dashboard`, [DESIGN.md](../DESIGN.md) |
| Test maps: type what is on a test and get a map of only those topics and what they rest on. Matching runs in the browser, without AI | `lib/testmap.ts`, `components/tests` |
| Medals for each subject, a trophy, and firsts for real learning moments, kept in one cabinet and earned only from answers | `lib/medals.ts`, `lib/milestones.ts`, `components/awards`, `app/app/medals` |
| Drawings made from a question's own numbers: a wrong answer beside the right one, and lessons whose picture can be dragged. Worked out in code, without AI | `lib/maths.ts`, `components/learn/Figure.tsx`, `components/learn/Play.tsx` |
| One frame for the app and the sample, with a sidebar on a laptop and a dock on a phone | `components/shell/Frame.tsx` |
| Landing page showpieces: the X-ray slider, the exploded topic and the departures board | `components/landing` |
| A new map engine: star shapes that show mastery without relying on colour, a layout that keeps links off other concepts, names that don't collide, a close view with prerequisites and dependents in orbit, and full keyboard control | `components/map/sky`, `lib/graph/constellation.ts`, `lib/graph/system.ts`, `components/map/labels.ts` |
| The flight between concepts along the real prerequisite route, back to the gap and up again for the retest | `components/travel`, `lib/travel.ts`, `lib/graph/route.ts` |
| Four synthesized sound cues, off by default | `lib/sound.ts` |
| The sample now runs the whole loop: diagnosis, lesson, Teach-Back, Find the Flaw, retest and map. Mastery comes from the same scoring rules as the main app | `app/try`, `components/try`, `lib/demo` |
| Subject page: the map first, with topics behind one disclosure | `components/subjects` |
| Adaption beside Gemini, with three jobs: Aster's questions and his face while you type, a stand-in when Google is slow or out of free requests, and a second AI that works out every answer key before a student sees it | [docs/ADAPTION.md](ADAPTION.md), `lib/ai/adaption.ts`, `lib/ai/glance.ts`, `lib/ai/opinion.ts` |
| Tests of those models that anyone can repeat: Aster's questions on concepts kept out of his instructions, his face on 72 explanations, and the checker on 62 questions | `experiments` |
| One-step start: drop in notes on Home, say what they are for, and get the map. A PDF is read in the browser and never uploaded | `components/upload/FirstNotes.tsx`, `components/upload/notes.ts` |
| Account pages: keep a guest's work with an email, change a name or password, delete everything at once. A plain-words privacy page, and pages for missing links and errors | `app/auth`, `components/settings`, `app/privacy`, `components/shell/Lost.tsx` |
| Waiting less for the AI: a slow model keeps going while the next one is asked beside it, and the next concept's questions are fetched while you answer | `lib/ai/client.ts`, `components/learn/questions.ts` |
| AI text tidied before anyone sees it: x^2 set as x², mix-ups written to the student, worked examples split into steps, one planted mistake per round | `lib/ai/wording.ts`, `lib/maths.ts`, `lib/ai/prompts` |
| A local mode that switches off every hosted service, and one that runs the whole app with a real Postgres and accounts on one computer | `scripts/dev-sandbox.mjs`, `scripts/dev-local.mjs`, `scripts/local` |
| Aster, the classmate you teach: a character in 3D and 2D, modelled and animated in code, who reacts to each explanation. Both versions follow one movement engine, and each device gets the one it can run | `components/classmate`, `lib/mood.ts` |
| A sidebar of drifting stars, where the open tab is the stars under it, lit, and the same in finer stars along the bottom of a phone. Now and then a pixel meteor crosses the plain paper behind a page | `components/shell/StarRows.tsx`, `components/shell/Meteors.tsx` |
| "The AI gets marked too": visitors judge questions an AI wrote, then see what a second AI made of them. Built on real recorded answers | `components/landing/Checker.tsx`, `lib/demo/checker.ts` |
| Aster's notebook: when an explanation gets through to him, he writes it down in the student's own words, on a pad whose pages flip over. It is kept with the medals | `lib/notebook.ts`, `components/awards/Notebook.tsx` |
| Two more firsts, for coming full circle and for five taught concepts, and a new one lights up the first time it is seen | `lib/milestones.ts`, `components/awards/Firsts.tsx` |
| A retest that asks something new. The server remembers which questions came up on a map and refuses a repeat, the same numbers in other words, or an answer the student just had. Lessons that talk about themselves instead of the concept are refused as well | `lib/rootcause/asked.ts`, `lib/ai/schemas.ts` |
| A guided run through the sample, for anyone new. Aster rings the next thing to press, says why in a sentence, and can press it for you. It reads the page itself, so it still makes sense after a detour or a reload | `components/try/Guide.tsx`, `lib/demo/guide.ts` |
| A test of 295 AI-written questions, with every answer and ruling recorded | `experiments/double-check/wild.mjs`, [docs/ADAPTION.md](ADAPTION.md) |
| Settings that show what they do: Aster in 2D or 3D, meteors on or off, with a live picture of each | `components/settings/LookPanel.tsx`, `lib/prefs.ts` |
| Table permissions as a migration, so a new Supabase project works, and a health page | `supabase/migrations/0003_grants.sql`, `app/api/health` |

## What has and hasn't been shown

- The sample's classmate follows a script. It is not an AI model, and the page says so.
- With live Gemini, on 22 December: two sets of notes (a physics PDF and pasted biology) went through the whole loop, from map to retest, on a local copy. Claude Code worked through the 13 different main questions from one run, and each was marked correctly. Mistake X-ray found the wrong line in one made-up photo of working. That is a small sample, checked by the AI that helped build the app.
- Gemini's free tier was overloaded for part of that evening. Some answers took 10 to 20 seconds.
- With live Adaption, on 23 and 24 December: the whole loop ran on a local copy with Google unreachable, on the same two sets of notes. Nine models were tried for three jobs, and [the results](ADAPTION.md) include what went wrong. No model has been trained.
- On 27 December, three quick models wrote 295 questions. 27 had a wrong or ambiguous answer key; the checkers threw out 24 of them and none of the good ones.
- Three friends of the team, all third-year engineering students, revised with it for days before their semester-end exams and said it helped. No scores were measured, so this is what they told us, not evidence about learning in general.

AI tools used while building: Claude Code, for implementation, writing and testing. GPT-6.3 Astra, through Codex, built the landing page's checker section from a brief, worked out the answers for the 295-question test, and composed and reviewed the music of the demo video.
