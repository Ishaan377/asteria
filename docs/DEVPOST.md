# Asteria, as submitted to ForgeHacks December 2026

> Two students get the same question wrong for different reasons. Asteria finds the missing idea underneath, and helps you fix it from your own notes.

## The problem

Two students get the same slope question wrong. Both get a red cross, and both are told to revise slope.

One of them has slope upside down. The other understands slope perfectly. He just can't simplify 6/8, and he's about to spend all evening practising the wrong thing.

**When a topic won't go in, we think we didn't study it enough. Usually, that's not it.** Something underneath it is weak, and nobody noticed. You can study the top all week, and it still won't hold.

School subjects stack up like that. The chain rule rests on derivatives, which rest on tangents, which rest on slope, which rests on fractions. When a piece near the bottom is missing, the trouble shows up at the top, sometimes years later. In large long-term studies in the US and the UK, what children knew about fractions and division predicted how they did in maths five or six years later, even after allowing for IQ and family income ([Siegler and colleagues, 2012](https://pmc.ncbi.nlm.nih.gov/articles/PMC3444669)).

**Who it's for:** anyone studying on their own, with notes, a test coming up and nobody to ask "why don't I get this?"

## What it does

First, you drop in your notes. Asteria works out every idea in them and what each one rests on, and draws it as a map. It also adds what your notes take for granted. In our film, it put *fractions* underneath three pages of calculus.

Then there are five steps:

1. **Find the weak step.** Pick the topic you're stuck on. Asteria starts right there, at the top, with one question. Get it wrong, and it goes one step down, to what that topic rests on. Then another. Each question shows whether that step is strong or weak, until it finds where the trouble really starts.
2. **Fix it.** You get a short lesson on that one step. In the sample it comes with a picture you can play with: divide only the top of a fraction and watch the bar shrink.
3. **Teach it back.** Aster missed class. He follows along while you type, looks lost at the sentence that doesn't hold up, and lights up when you put it right. Then he writes it in his notebook, in your words, for you to read the night before the test.
4. **Spot the mistake.** Someone else's homework has the same slip in it. You find it.
5. **Try again.** Back to the topic you were stuck on, with new numbers. If it holds, your map lights up.

There's also Mistake X-ray (a photo of wrong working, traced to the first step that went wrong), a map for one particular test, quick checks after 1, 3, 7 and 14 days, a planner, and medals that only right answers can earn.

## Try it

- **[Take the guided tour](https://asteria-study.vercel.app/try?guide=on).** Three minutes, no account. Aster tells you what to press and why, and "Do it for me" presses it for you. The tour uses questions we wrote ourselves, with no AI, so it always works.
- [With your own notes and the real AI](https://asteria-study.vercel.app/login): start as a guest. No email needed.
- [Notes for the judges](https://github.com/Ishaan377/asteria/blob/main/docs/Asteria.pdf), a 12-page PDF: how it's built, the interface and its animations, the medals, and the small details.

## How it's built, and what the AI does

- **Google Gemini** reads the text of your notes and proposes the ideas and what rests on what. Our code throws out loops and invented page numbers, then lays out the map.
- **The diagnosis is code, not a chatbot.** Each wrong option gets its mix-up when the question is written. After that, marking and choosing the next step happen on the spot, with no AI call. That keeps it fast and nearly free to run.
- **Four models on Adaption** each have a job. Gemma 4 is Aster. It answers in about 0.7 seconds, which is what lets him react while you're still typing. It sees your explanation, never your notes. Qwen4 steps in when Gemini is busy, and checks answers. DeepSeek V4.1 and GLM 5.2 give the second opinions.
- **The drawings are arithmetic.** Bars and lines are worked out in code from the question's own numbers. If those don't agree with the marked answer, nothing is drawn.
- **A retest is really new.** The server remembers what it asked and refuses the same question, the same numbers in other words, or an answer you've just had.
- **Your notes stay yours.** The PDF is read in the browser and never uploaded. Each student can reach only their own rows in the database, and can delete everything at once.

It's Next.js, React and TypeScript on Vercel, with Three.js for the map and Aster, and Supabase for accounts and data.

## The AI gets marked too

AI sometimes writes a wrong answer key, and in a study app nothing is worse: it tells someone who is right that they're wrong. So a second AI solves every question first, without being told the answer. If they disagree, a third one decides, and a question that loses is written again.

We tested that on 27 December with 295 questions from three quick models. 27 had a wrong or ambiguous answer. The checkers threw out 24, missed 3, and didn't lose a single good question. [Every question, working and ruling](https://github.com/Ishaan377/asteria/tree/main/experiments/double-check) is in the repository, and you can try to beat the checker yourself on the home page.

## Who has used it

Three friends of ours, all third-year engineering students, spent days revising with Asteria before their semester-end exams. They told us it helped.

That's what three people say, not a measurement, so we don't claim a number. The way to get one is already built in: a quiz before, a quiz after, and a results page that shows everyone, including the students it didn't help. That's our next step.

It also holds up as a tool. The journey in our film is a real run with real AI, from the map to the retest, on a three-page PDF we wrote for it. 662 automated tests pass, along with full journeys on laptop and phone-sized screens. Shown 72 explanations, Aster never looked confused at someone who was right.

## Impact

- It saves the evening someone would have spent practising the wrong thing, and tells them something kinder and truer than "study harder".
- It runs in a browser, on a phone too, and switches off the 3D where a device can't manage it.
- It's cheap enough to give away: free tiers, saved answers, and marking without AI.
- A teacher can run a before-and-after study with a class from one join code.
- Aster is more than decoration. In a study of 8th-grade biology students, those who believed they were teaching a character spent more time learning, and learned more, than those learning for themselves. It helped the students who were behind the most ([Chase and colleagues, 2009](https://purl.stanford.edu/zm369yx3532)). We haven't tested that with Aster yet.

## What we added during the event

Asteria grew out of Backtrack, a prototype first made for Ryze Hacks 2026 and finished on 18 December. It already had subjects and notes, AI-built maps, the diagnosis engine, lessons, Teach-Back, Find the Flaw, spaced checks, Mistake X-ray, the planner, class pilots and accounts.

Since the kickoff on 20 December we built:

- a new name, a new design for every screen and a new landing page
- Aster, modelled and animated in code in 3D and 2D, and his notebook
- everything with Adaption: Aster's questions and his live face, the stand-in, the double-checks, and the tests of all three
- a new map engine, and the flights down to the gap and back up
- drawings made from a question's own numbers
- test maps, medals, a one-step start, a sample that runs the whole loop with a guided tour, and retests that never repeat

By line count, 58% of today's code was written during the event. [The full list, with files](https://github.com/Ishaan377/asteria/blob/main/docs/DECEMBER-2026.md).

## What went wrong on the way

- **The AI asked the same question twice.** While filming, the retest that should have proved the gap was fixed turned out to be the question that had found it. Then every new slope came out as 2. Both are refused now.
- **A lesson talked about its own instructions** instead of fractions. Now that gets sent back and written again.
- **Google's free tier filled up.** One evening, 33 of our 42 requests failed. That's why there's a stand-in.
- **A right doubt got overruled.** One question had two right answers, 2/6 and 1/3. One checker noticed, and the third opinion went against it. Now a checker that finds two right answers is believed.

## What it can't do yet

- The AI features are for people aged 18 and over, because Google's terms say so. The sample has no AI in it and is open to everyone.
- We've tested phone-sized screens, but few real phones.

## What's next

A real class, with the two quizzes and all the results, good or bad. Then a model host whose terms allow younger students, and more languages.

## AI tools we used

Two AI coding agents worked on this together. **Claude Code** wrote most of the code, tests and text under our direction. **GPT-6.3 Astra**, through Codex, was the second pair of hands and eyes. It built the home page's "The AI gets marked too" section from a brief, answered all 295 test questions without seeing the marks, composed the film's music in Python, and reviewed every cut of the film. Where the AIs disagreed about a test question, Claude Code ruled, and each ruling is recorded.

The voices in the film are synthetic: Pocket TTS by Kyutai, made from the CSTR VCTK Corpus, University of Edinburgh (CC BY 4.0). In the app, Aster writes instead of speaking.
