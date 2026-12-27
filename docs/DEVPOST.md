# Asteria, as submitted to ForgeHacks December 2026

## Inspiration

When a topic won't go in, we tell ourselves we didn't study it enough. So we study it again, and it still won't hold.

Usually the topic isn't the problem. Something underneath it is weak, and nobody noticed. Take the slope of the line through (1, 2) and (9, 8):

$$ \text{slope} = \frac{8 - 2}{9 - 1} = \frac{6}{8} = \frac{3}{4} $$

One student writes \\( \frac{8}{6} \\). They have slope upside down. Another gets as far as \\( \frac{6}{8} \\) and then writes \\( \frac{3}{8} \\). They understand slope perfectly, and can't simplify a fraction. Both get the same red cross and the same advice: revise slope. Only one of them should.

We wanted something that could tell them apart.

## What it does

You drop in your notes, and Asteria draws a map of every idea in them and what each one rests on. Then there are five steps:

1. **Find the weak step.** It starts at the top, with the topic you're stuck on, and asks one question. Get it wrong, and it goes one step down. Then another, until it finds where the trouble starts.
2. **Fix it** with a short lesson on just that step.
3. **Teach it back** to Aster, a classmate who missed class. He looks lost while you're still typing the sentence that's wrong, and lights up when you put it right.
4. **Spot the mistake** in someone else's homework.
5. **Try again,** back at the top, with new numbers.

**[Take the 3-minute guided tour](https://asteria-study.vercel.app/try?guide=on).** No account needed. Aster tells you what to press.

Three friends of ours, all third-year engineering students, spent days revising with it before their semester-end exams. They told us it helped. We haven't measured scores yet.

## How we built it

- **The diagnosis is code, not a chatbot.** Every wrong option is written with the mix-up behind it. After that, a small engine walks down the map of prerequisites by itself. No AI call to mark an answer, so there's no wait.
- **Five AIs, each with a job.** Google Gemini writes the maps, questions and lessons. On Adaption, Gemma 4 plays Aster, Qwen4 steps in when Gemini is slow and checks answers, and DeepSeek V4.1 and GLM 5.2 give second opinions.
- **The AIs mark each other.** A second AI solves a question without being told the marked answer. If they disagree, a third decides, and a question that loses is written again.
- **Everything around it:** Next.js, React, TypeScript, Three.js, Supabase and Vercel.
- **Aster began as a pencil sketch.** Neither of us can draw. Many versions later, he's a 3D character built entirely from code.

Asteria grew out of Backtrack, a prototype finished on 18 December. During the event we added the new design, Aster, the 3D map and flights, everything with Adaption, the medals, the guided tour and more. [The full list](https://github.com/Ishaan377/asteria/blob/main/docs/DECEMBER-2026.md).

**AI tools:** Claude Code wrote most of the code, tests and text under our direction. GPT-6.3 Astra built the home page's checker, answered our 295 test questions independently, and composed the film's music. The film's voices are synthetic: Pocket TTS by Kyutai, from the CSTR VCTK Corpus (CC BY 4.0).

## Challenges we ran into

- **AI gets answers wrong.** In our own test of 295 AI-written questions, 27 had a bad answer key. A study app that marks a right answer wrong is worse than none, and that's why the AIs check each other.
- **The AI kept repeating itself.** A retest gave back the very question that had found the gap. Then every new slope came out as 2. Now the server refuses a repeat, the same numbers in other words, or an answer you've just had.
- **Google's free tier filled up.** One evening, 33 of our 42 requests failed. Now a stand-in is asked after 6 seconds of silence, and the first good answer wins.
- **Drawing Aster.** See the sketch in our PDF.

## Accomplishments that we're proud of

- The checkers caught \\( \frac{24}{27} \\) of the bad answer keys, missed 3, and didn't throw out a single one of the 268 good questions.
- Aster reacts in about 0.7 seconds. Shown 72 explanations, he never looked confused at someone who was right.
- Medals can't be earned by clicking around. Every tick comes from an answer that showed you understood something.
- 662 automated tests pass, along with full journeys on laptop and phone-sized screens.

## What we learned

- "Study harder" is often the wrong advice. The useful question is "which step is weak?"
- Use AI to write, and plain code to decide. It's faster, cheaper and easier to trust.
- One AI's word isn't enough. Models from different companies rarely make the same mistake.
- A character who looks confused can teach you more than a page that says "incorrect".

## What's next for Asteria

- **Measure it.** A quiz before and a quiz after with a real class is already built in. We'll publish every result, including the students it didn't help.
- **Open it to younger students.** The AI features are 18+ today because of Google's terms, so we need a model host that allows it.
- **More languages and more real phones.** The interface already works in English and Hindi.
