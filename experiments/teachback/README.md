# Teach Back questions: can a customized model ask better ones?

In Teach Back, a student explains a concept to a classmate who missed the lesson. The classmate's reply should be one short question that makes the student notice what is wrong or missing, without giving the answer. This folder measures how often a model does that, before and after customization.

**Status: no AI model has been trained or scored yet.** Only the offline baselines below have been run.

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
| person: written by hand | 24/24 | 24/24 | 24/24 | 24/24 | 24/24 | 24/24 |

What to keep in mind when reading results:

- The rules look for words, so an unusual but good question can fail and a clumsy one can pass. Read the saved replies as well as the totals.
- The hand-written row is 24/24 by design. The rules were widened until they accepted all of those questions, before any model was scored. Changing them after seeing a model's replies would make the comparison unfair.
- 24 cases is a small set. A difference of one or two cases is noise.

## When credits are confirmed

1. Score the uncustomized model on the held-out cases and keep the file.
2. Upload `data/train.jsonl`, mapping `prompt` and `completion`, and run one small job.
3. Confirm how the result is served. The public docs describe downloading a trained adapter and don't mention calling it through the chat API, so this needs an answer before the app can use it.
4. Score the customized model on the same cases and run `compare`.

The app keeps working either way: Teach Back falls back to Gemini, and the screen names whichever model wrote the question.
