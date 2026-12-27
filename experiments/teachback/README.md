# Teach Back questions: how well does a model play the classmate?

In Teach Back, a student explains a concept to a classmate who missed the lesson. The classmate's reply should be one short question that makes the student notice what is wrong or missing, without giving the answer. This folder measures how often a model does that. The second test, `faces`, measures how well it reads an explanation that isn't finished.

**Status:** scored with live models on 23 and 24 December 2026. The app uses `gemma-4-31b-it` on Adaption. No model has been trained. [How it fits into the app](../../docs/ADAPTION.md).

## Run it

```bash
npm run eval:teachback                 # offline baselines: no key, no network
npm run eval:teachback -- data         # rewrite data/train.jsonl and data/held-out.jsonl
npx vitest run experiments             # checks on the data and the scorer
```

Live runs send 24 requests, one per held-out case. They need the key in the environment and the `--live` flag. A failed request is recorded as failed, and no other provider answers in its place. Each saved row keeps the model name the provider returned.

```bash
npm run eval:teachback -- adaption --model <model id> --live
npm run eval:teachback -- gemini --model <model id> --live
npm run eval:teachback -- compare results/<before>.json results/<after>.json
npm run eval:teachback -- faces --model <model id> --live      # 72 requests to Adaption
```

## Data

Everything here was written for this project. None of it comes from students or from Asteria's database.

- **Training:** 93 examples across 23 concepts: mix-ups, half answers and sound explanations, each with the question a good classmate would ask.
- **Held out:** 24 cases across 6 other concepts (slope, photosynthesis, Newton's first law, supply and demand, recursion, Moon phases). A test fails if a held-out concept is named in the training rows.
- **Prompt:** the one the app sends, imported from `lib/ai/prompts/teachback.ts`. In the training file the system and user text are joined, because the dataset format has one prompt column.

Adaption's guide asks for at least 1,000 effective rows for this kind of training, counting its own augmentation. 93 rows are therefore a seed that depends on that augmentation.

## Scoring

Each reply gets five yes or no marks by rule: valid JSON, one short question, on topic, probes the gap, no answer given. "All five" is the headline number.

| Answered by | valid JSON | one short question | on topic | probes the gap | no answer given | all five |
|---|---:|---:|---:|---:|---:|---:|
| generic: "Can you give me an example?" | 24/24 | 24/24 | 0/24 | 0/24 | 24/24 | 0/24 |
| template: "Why does … work like that?" | 24/24 | 24/24 | 12/24 | 5/24 | 24/24 | 5/24 |
| tutor: states the answer | 24/24 | 24/24 | 24/24 | 2/24 | 14/24 | 0/24 |
| person: reference questions, written by Claude Code | 24/24 | 24/24 | 24/24 | 24/24 | 24/24 | 24/24 |
| `gemma-4-31b-it`, first instructions | 24/24 | 8/24 | 20/24 | 10/24 | 23/24 | 5/24 |
| **`gemma-4-31b-it`, the instructions in the app** | 24/24 | 22/24 | 22/24 | 15/24 | 24/24 | 13/24 |

With the first instructions, four other models passed all five rules 1 to 4 times (`deepseek-v4.1-flash-1017` 1, `glm-5.2` 3, `glm-5.3-flash` 3, `qwen4-35b-a3b` 4). They rambled, asked several questions at once, and hinted at the answer. The new instructions name those habits and give four examples of his voice from the training concepts. The held-out replies had been read by then, so the second score is not from a first look at these cases, but none of them was used as an example.

What to keep in mind when reading results:

- The rules look for words, so an unusual but good question can fail and a clumsy one can pass. Read the saved replies as well as the totals.
- The reference row is 24/24 by design. The rules were widened until they accepted all of those questions, before any model was scored. Changing them after seeing a model's replies would make the comparison unfair.
- 24 cases is a small set. A difference of one or two cases is noise.

## If we ever train one

The training file is ready, with the mood and the question for each example. We haven't used it, because Adaption's training returns a file to download and their API runs only their hosted models. Using a trained one in the app would need a server with a GPU.

1. Upload `data/train.jsonl`, mapping `prompt` and `completion`. Ask for the estimate first.
2. Decide where the result would run.
3. Score it on the same cases and run `compare`.
