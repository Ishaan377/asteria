# How Asteria uses Adaption

Asteria's AI runs on Google Gemini. [Adaption](https://adaptionlabs.ai) hosts other models on other computers, answers quickly, and has three jobs here. The app works without it: with no key, everything falls back to Gemini alone.

| Job | Model | What it is sent |
| --- | --- | --- |
| **Being Aster.** His next question in Teach-Back, and his face while you are still typing | `gemma-4-31b-it` | The concept, its summary and what you said. Never your notes |
| **Standing in** when Gemini is slow, busy or out of free requests, for every other AI task: maps, questions, lessons, reports, Find the Flaw, Mistake X-ray | `qwen4-35b-a3b`, thinking before it writes | The same as Gemini would get: the notes or photo that task needs |
| **Double-checking** every answer key and planted mistake before a student sees it | `qwen4-35b-a3b`, then `deepseek-v4.1-flash-1017` and `glm-5.2` | The question and its options, without which one was marked |

The code is in [`lib/ai/adaption.ts`](../lib/ai/adaption.ts), [`client.ts`](../lib/ai/client.ts), [`glance.ts`](../lib/ai/glance.ts) and [`opinion.ts`](../lib/ai/opinion.ts). Adaption is asked to store nothing (`store: false`), and the [privacy page](../app/privacy/page.tsx) says what goes where.

## Why each job is there

**His face while you type.** Explaining something to a friend works because you can see them stop following. Aster looks lost as soon as a sentence is wrong, and lights up when it makes sense, before you press Send. Fix the sentence and he goes back to listening. It needs an answer in under a second, which is why it only exists with Adaption. It is a hint, never evidence: nothing about it is saved or changes the map, and it can be switched off beside the text box. The public sample does the same from a script, without AI.

**Standing in.** On the evening of 23 December, 33 of 42 requests to Gemini's free tier failed because it was overloaded or over a limit. Now the stand-in is asked as soon as Gemini fails, or after 6 seconds of silence (16 for a map), and the first good answer wins.

**Double-checking.** A wrong answer key is the worst thing a study app can do: it tells someone who is right that they are wrong. The checker works each question out first and only then looks at the options. If its answer isn't the marked one, a third model decides, and a question that loses is written again. If it finds two right answers, that is enough by itself. No model checks its own work. Questions that passed say "Answer double-checked".

## What we measured

On 23 and 24 December 2026, with the prompts the app sends. Everything here was written for the tests or by the AI. No student's words were used.

**Aster's questions**, on 24 explanations of concepts kept out of his instructions. The marks are given by [fixed rules](../experiments/teachback) that were written before any model was tried.

| `gemma-4-31b-it` | One short question | Probes the gap | Doesn't give the answer away | All five rules |
| --- | ---: | ---: | ---: | ---: |
| First instructions | 8 | 10 | 23 | 5 |
| Rewritten, with four examples of his voice | 22 | 15 | 24 | 13 |

The rules look for certain words, so they miss good questions that use others. Claude Code read all 24 and found none to take out.

**His face**, on 72 labelled explanations:

| The explanation is | Looks puzzled | Just listens | Lights up |
| --- | ---: | ---: | ---: |
| Wrong (22) | 20 | 2 | 0 |
| Thin (14) | 2 | 10 | 2 |
| Right (22) | 0 | 0 | 22 |
| Right, half typed (14) | 0 | 12 | 2 |

He never looked confused at someone who was right or simply hadn't finished. The middle answer took 0.7 seconds.

**The checkers**, on 41 good questions, 18 of the same with the right answer taken out, and 3 real mistakes that models made during these tests:

| | Good questions it agreed with | Missing right answer, noticed | Real mistakes, noticed |
| --- | ---: | ---: | ---: |
| `qwen4-35b-a3b` | 41 of 41 | 18 of 18 | 3 of 3 |
| `deepseek-v4.1-flash-1017` | 41 of 41 | 18 of 18 | 2 of 3 |
| `glm-5.2` | 41 of 41 | 18 of 18 | 2 of 3 |

The one that two of them missed has two right answers written differently, `4x/sqrt(4x^2 + 9)` and `8x/(2sqrt(4x^2 + 9))`. They found a match and stopped looking, even when told not to. Questions written by Gemini go to Qwen, which caught it. The stand-in's own go to the other two, so that kind of mistake can still get through there. A check takes about 0.7 seconds.

**A larger test, in the wild**, on 27 December. Three quick models (Gemma 4, Qwen4 and DeepSeek V4.1) each wrote about a hundred questions with the app's own prompt, on 50 school topics from fractions to osmosis. The checkers then sat them exactly as they do in the app. To find the truth, GPT-6.3 Astra, from a company with no part in either job, worked out all 295 without seeing the marks. Claude Code, the AI that wrote most of this app, ruled on the 29 where anyone disagreed.

| 295 questions | |
| --- | ---: |
| Had a wrong or ambiguous answer key | 27 |
| Doubted by the second AI | 25 of those 27 |
| Thrown out after the third opinion | 24 of those 27 |
| Good questions doubted or thrown out | 0 of 268 |

So about one hurried question in eleven would have told a student something false, and nearly all of them are stopped. The two that nobody noticed are a price rise said to push the price further up, and a lever whose pivot is at one end. In the third, the checker saw that 2/6 and 1/3 are the same answer, and was overruled.

That last one changed a rule. A checker that finds two right answers is now believed without a third opinion: in both tests it was right every time, and it is the kind of mistake the others tend to miss. On these same questions the new rule stops 25, but a rule chosen after seeing the answers needs new questions to prove itself. Two more questions were arguable, and count as good here: whether O(3n²) may be marked wrong when O(n²) is right, and whether a balanced equation has to be in lowest terms. [Every question, working and ruling](../experiments/double-check/results) is in the repository.

**The stand-in's own writing**, every question worked through by Claude Code:

| | Wrong or ambiguous answer keys |
| --- | ---: |
| Three quick models, answering straight away | 3 of 34 |
| `qwen4-35b-a3b`, thinking first | 0 of 38 |

All three bad keys had passed the format checks. That is why the stand-in thinks first, and why there is a checker at all.

**With Google unreachable**, a local copy went through the whole loop on two sets of notes (a physics PDF, and pasted biology on a phone screen): map, diagnosis, lesson, Teach-Back, report and Find the Flaw, with no errors. Maps took about 3 seconds, question sets 2 to 6 including the check, lessons 3 to 4. Claude Code worked through the 13 biology questions, and all were right.

## What we learned

- Adaption keeps to length limits by stopping mid-word. We ask for a number of words, leave room to finish the sentence, and shorten what is still too long at a full stop.
- One account gets 25 requests a minute, shared by every model and every student. Aster's live face and the double-checks give way first. If nobody else can answer, the app waits for the next minute and says so instead of failing.
- All of this testing cost well under one credit.

## What we left out

**Training our own Aster.** Adaption's AutoScientist can train a model from examples, and [93 examples](../experiments/teachback) are ready for it. The result is a file to download: their API runs only their hosted models, so using it in the app would need a GPU server of our own. The hosted model with better instructions already does the job.

## What this doesn't show

These are small tests, and the reading was done by Claude Code, which also built most of the app, not by a teacher. They say the AI behaves, not that anyone learns more.

## Try it

Set `ADAPTION_API_KEY` in `.env.local`. `ADAPTION_MODEL` and `ADAPTION_STAND_IN_MODEL` change the models.

```sh
npm run eval:teachback -- adaption --model gemma-4-31b-it --live      # Aster's questions
npm run eval:teachback -- faces --model gemma-4-31b-it --live         # his face
npm run eval:double-check -- --model qwen4-35b-a3b --live             # the checker
node experiments/double-check/wild.mjs write --live                   # 300 new questions, then check --live, then score
```

To see the app without Google, start it with `GOOGLE_GEMINI_BASE_URL=http://127.0.0.1:9`.
