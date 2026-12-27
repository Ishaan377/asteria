# Double-checking answer keys

Asteria's questions are written by AI, and a wrong answer key would tell a student who is right that they are wrong. Before one is shown, another model works it out without being told which option was marked. This folder measures how well a model does that job.

```bash
npm run eval:double-check -- --model <model id> --live      # 31 requests to Adaption, two questions in each
npx vitest run experiments                                  # checks on the questions
```

It needs `ADAPTION_API_KEY` in the environment. The instructions are the ones the app sends, from `lib/ai/prompts/opinion.ts`.

## Questions

`questions.json` has 62, each with its true answer:

- **41 good ones.** Most come from the public sample, which has no AI in it. The rest were written by Gemini. Claude Code worked through all of them.
- **18 of those with the right answer taken out,** so the checker should say "none".
- **3 real mistakes** that models made while we were testing them: a question without its right answer, a wrong key, and a question with two right answers.

## Results, 24 December 2026

| | Good questions it agreed with | Missing right answer, noticed | Real mistakes, noticed |
| --- | ---: | ---: | ---: |
| `qwen4-35b-a3b` | 41 of 41 | 18 of 18 | 3 of 3 |
| `deepseek-v4.1-flash-1017` | 41 of 41 | 18 of 18 | 2 of 3 |
| `glm-5.2` | 41 of 41 | 18 of 18 | 2 of 3 |

The one that two of them missed has two right answers written differently, `4x/sqrt(4x^2 + 9)` and `8x/(2sqrt(4x^2 + 9))`. They found a match and stopped looking, even when told not to. Questions written by Gemini go to Qwen, which caught it. The stand-in's own go to the other two, so that kind of mistake can still get through there.

What this can't say: how a checker does on university material, or on questions where the notes disagree with the textbook. The app keeps a question when it can't be checked, and then doesn't show the "double-checked" mark.
