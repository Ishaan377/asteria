<h1 align="center">
  <img src="docs/gallery/asteria-landing.png" width="100%" alt="Asteria: find the gap behind the gap. A map of calculus traces the chain rule back to fractions.">
</h1>

<p align="center">
  Asteria turns your notes into a <strong>map of what depends on what</strong>, and uses a few questions to find the skill to practise first.
</p>

<p align="center">
  <strong><a href="https://asteria-study.vercel.app">Open Asteria</a></strong> or go straight to <strong><a href="https://asteria-study.vercel.app/try">the five-minute sample</a></strong>. The sample needs no account and uses no AI.
</p>

## Two students, one slope problem

What's the slope of the line through `(1, 2)` and `(9, 8)`? The line rises 6 units over a run of 8, so the answer is `6/8 = 3/4`.

Two students get it wrong for different reasons.

- `8/6 = 4/3` — One student divides the run by the rise. They need to revisit **slope**.
- `6/8 = 3/8` — The other sets up the slope correctly but halves only the numerator. They need to revisit **fractions**.

Asteria uses each answer and the student's confidence to choose the next question. Here's how the second student's session can play out.

<table>
  <tr>
    <td width="50%" valign="top">
      <a href="docs/gallery/asteria-diagnosis.png"><img src="docs/gallery/asteria-diagnosis.png" alt="Root Cause points to fractions and rules out reading graphs and rearranging equations."></a>
      <br><strong>Diagnosis</strong><br>
      The student simplifies only the top of the fraction.
    </td>
    <td width="50%" valign="top">
      <a href="docs/gallery/asteria-fixed.png"><img src="docs/gallery/asteria-fixed.png" alt="The student passes both fraction checks and answers a fresh slope question correctly."></a>
      <br><strong>Retest</strong><br>
      After practising fractions, the student solves a new slope problem.
    </td>
  </tr>
</table>

Once it is running, open `/try?topic=slope` to start on this exact question.

## Study with your own notes

Drop in a PDF or paste notes, say what they are for, and get a map. Explore the connections in 3D or switch to a list. Select a concept to see its prerequisites and the topics that build on it.

[![A subject page in Asteria. The map comes first, with Fractions marked as the gap to start with.](docs/gallery/asteria-subject.png)](docs/gallery/asteria-subject.png)

1. **Trace a mistake.** Open a concept and choose **Find out why I'm stuck** to start a Root Cause diagnosis. If you already have a worked solution, **Mistake X-ray** can trace a photo of your work to the first step that went wrong.
2. **Rebuild the missing skill.** Read a short lesson with a worked example and three checks. Page references say where in your notes it came from.
3. **Explain it back.** In **Teach-Back**, type or speak an explanation to Aster, a classmate who missed the lesson. He looks lost while you are still typing the sentence that doesn't hold up, and lights up once it does. Then he asks about the part you skipped, without giving the answer away. In **Find the Flaw**, spot the one planted mistake in someone else's solution.
4. **Check what sticks.** Quick checks revisit mastered concepts after 1, 3, 7 and 14 days. Review or delete recurring mix-ups in **Memory**, and plan study tasks and exam dates in **Planner**.

### Teach a friend who reacts

Explaining something to a friend works because you can see when you've lost them. Aster shows it while you're still typing, and goes back to listening the moment you change the sentence. It's a hint, never a mark.

![Aster looks lost as someone types that particles move from where there are few to where there are lots. They rewrite it, he lights up, and he asks whether it happens faster if the particles move quicker.](docs/gallery/aster-reacts.webp)

### Get ready for a test

Add a test to a subject and type what's on it, the way your teacher wrote it: topics, a page range, or both. Asteria drops the rest of the course and shows a map of only those topics and what they rest on, with how many are ready and where to start.

### See why an answer was wrong

When a question is about a line or a fraction, Asteria draws it from the question's own numbers, with your answer beside the right one: 3/8 is a visibly shorter bar than 6/8. In lessons you can move the picture yourself. Drag a point and watch the slope change, or divide only the top of a fraction and see it shrink. These drawings are worked out in code, not by an AI model.

[![A lesson on fractions. Dividing only the top makes the bar shorter.](docs/gallery/asteria-lesson.png)](docs/gallery/asteria-lesson.png)

### Medals you can't fake

Each subject has a ring with one tick per concept. A tick lights up only when your answers show you understand it. A quarter of the ring earns bronze, three fifths silver, and all of it gold. Gold subjects build one trophy. Everything you've won is under **Medals** in the sidebar.

### Run a classroom pilot

Create a pilot, review the two quizzes, and share the join code. Participants join as anonymous guests, give consent, take quiz A, study with Asteria, then take quiz B and rate the diagnosis. The results page shows which scores improved, stayed the same, or fell. The second quiz measures performance immediately after the session. Longer-term retention needs a later check.

## Run locally

Use Node.js 24 and npm. From the repository root, run:

```sh
npm ci
npm run dev
```

Open [localhost:3000/try](http://localhost:3000/try). The calculus demo uses [built-in questions, lessons and a scripted classmate](lib/demo), so you can walk the whole loop, from diagnosis to lesson, Teach-Back, Find the Flaw and a fresh retest, without an account, database or API key. Nothing in it calls an AI model.

To be certain a local run can't reach hosted services, whatever `.env.local` holds, use `node scripts/dev-sandbox.mjs 3210` instead.

### Run everything, with accounts, on your own computer

```sh
npm run dev:local
```

This starts a real Postgres with this project's own tables and security rules ([PGlite](https://pglite.dev), in memory), a small stand-in for Supabase sign-in in front of it, and the app. Nothing hosted is touched and there is nothing to set up. Add `-- --fake-ai` to answer with a local stand-in instead of Gemini, or `-- --keep` to keep the data between runs.

### Enable uploads, saved progress and AI features

1. Create a Supabase project. Enable email/password sign-in and anonymous sign-ins for guest and pilot sessions. Email confirmation can stay enabled.
2. Copy [`.env.example`](.env.example) to `.env.local` in the repository root. In PowerShell, run `Copy-Item .env.example .env.local`. On macOS or Linux, run `cp .env.example .env.local`.
3. Fill in the following values. Keep `.env.local` out of Git.

| Variable | What to use |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Public anon key for the same project |
| `SUPABASE_SERVICE_ROLE_KEY` | Server-only service role key |
| `SUPABASE_DB_URL` | Postgres session pooler connection string for the database setup script |
| `GEMINI_API_KEY` | Server-side API key from [Google AI Studio](https://aistudio.google.com/) |
| `ADAPTION_API_KEY` | Optional, server-side key from [Adaption](https://adaptionlabs.ai/app/settings?tab=api_keys). Aster reacts while you type, answers are double-checked, and the app keeps working when Gemini is busy |

Apply the migrations in order to the new database, then run the row-level security checks. The checks roll back their test data.

```sh
node scripts/db-apply.mjs supabase/migrations/0001_init.sql supabase/migrations/0002_v3.sql supabase/migrations/0003_grants.sql
node scripts/db-apply.mjs supabase/tests/rls.sql
```

Restart `npm run dev`, open [localhost:3000/login](http://localhost:3000/login), and start as a guest or make an account. Drop in some notes to build your first map. `/api/health` says whether accounts, the database and the AI are working.

## How it works

Asteria uses Next.js 16 App Router, React 19, TypeScript and Tailwind CSS 4. Vercel hosts the app. Supabase provides authentication and Postgres.

| Area | Implementation |
| --- | --- |
| [Notes](lib/pdf) and [concept graph](lib/graph) | PDF.js extracts text in the browser. Gemini proposes concepts and prerequisites. The graph code computes dependencies and layout for the Three.js map. |
| [Diagnosis](lib/rootcause/engine.ts) | Each wrong option carries a misconception label. The engine grades against a fixed key and chooses the next question locally, so each answer needs no extra model call. |
| [Constellation](components/map/sky) and [travel](components/travel) | One Three.js engine draws the preview, the full map and the flight between concepts. The flight follows real prerequisite links while the next page loads underneath. |
| [AI requests](lib/ai) | Gemini comes first. When it is slow, busy or out of free requests, a model on [Adaption](docs/ADAPTION.md) is asked beside it, and the first valid answer wins. Zod validates structured responses. The app caches results and limits daily requests. |
| [Double-checked answers](lib/ai/opinion.ts) | Another model works out each AI-written question without being told the marked answer. If they disagree, a third decides, and a question that loses is written again. [How we chose the models, with results](docs/ADAPTION.md). |
| [Drawings](lib/maths.ts) | A small parser reads points and fractions out of a question or worked example. If its numbers don't agree with the marked answer, nothing is drawn. |
| [Review schedule](lib/retention.ts) and [pilot scoring](lib/pilot.ts) | TypeScript functions schedule reviews and score matched quizzes against answer keys. |

### Data and privacy

A PDF is read in the browser: only its text is saved, and the file is never uploaded. Row-level security lets each account read only its own rows, and [Account](app/app/account) deletes everything at once. The [privacy page](app/privacy/page.tsx) says the same in plain words. Asteria sends relevant note text to Gemini for generation, which Google allows only for people aged 18 and over; the sample has no AI in it and is open to anyone. If `ADAPTION_API_KEY` and `ADAPTION_MODEL` are set, Teach-Back questions go to Adaption first, with the concept name, its summary and the conversation, never the notes. The screen names the model that wrote each question. An optional OpenRouter backup requires `OPENROUTER_API_KEY` and user opt-in. Pilot copies include extracted text, so check the notes for personal details before sharing a pilot.

### Development checks

| Command | Purpose |
| --- | --- |
| `npm test` | Run the Vitest suite |
| `npm run lint` | Run ESLint |
| `npm run build` | Create a production build |
| `npm start` | Serve the production build locally |
| `npm run dev:local` | Run the app with accounts and a database, all on this computer |
| `npm run eval:teachback` | Score Teach-Back questions on held-out cases ([details](experiments/teachback/README.md)) |

---

First built for the **AI in Education** track at **Ryze Hacks 2026**, and extended for **ForgeHacks December 2026**. [What was added for ForgeHacks](docs/DECEMBER-2026.md). Claude Code assisted the team with implementation and testing.
