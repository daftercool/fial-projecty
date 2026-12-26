# Legal AI Algeria

Ask about Algerian law in Arabic, Darja, French or English, and read the article that answers.

The app holds nine laws word for word in Arabic and French (1,959 articles). It quotes the law instead of paraphrasing it, says which version of the text it is showing, and declines when the texts do not answer.

## Run it

```bash
npm install
npm run build
npm run start
```

`DATABASE_URL` must point to PostgreSQL. On first start the app creates its tables and loads the laws, which takes a second or two.

After changing `src/db/schema.ts`, run `npx drizzle-kit generate` and restart. The new migration is applied on start.

### Written answers (optional)

| Variable | Purpose |
| --- | --- |
| `GEMINI_API_KEY` | Turns on short written answers. Without it, the app quotes the articles. |
| `GEMINI_MODEL` | Model name. Defaults to `gemini-3.8-flash`. |

With a key, a question whose wording does not match the law is first turned into legal search terms, then answered from the articles found. The model may only use those articles, must cite them, and can decline. If the call fails, the app falls back to quoting. Requests ask Google not to store them.

## Where things are

| Path | What it does |
| --- | --- |
| `corpus/*.json` | The laws, one file each, with French and Arabic paired by article |
| `corpus/meaning.bin` | Small word vectors used to suggest topics |
| `src/lib/search/topics.ts` | The index: topics, their terms and their main articles |
| `src/lib/search/phrasing.ts` | Everyday wording that leads to each topic |
| `src/lib/summaries.ts` | Unofficial English summaries of the main articles |
| `src/lib/search/` | Language detection, stemming, matching and ranking |
| `src/lib/answer.ts` | Decides whether to answer, and composes the reply |
| `src/lib/ingest.ts` | Reads and splits uploaded files |

## Keeping the laws up to date

Laws change, and this copy does not update itself. Each file in `corpus/` records the last amendment it includes (`asOf`). When an article changes:

1. Edit its text in the JSON file, and set `status` and `amendedBy`.
2. If only one language has the new wording, set `staleSince` on the other one, for example `"26-01"`. The app then shows the current version and explains why.
3. Update its summary in `src/lib/summaries.ts` if it has one.
4. Restart the server. The index rebuilds when the files change.

## Checking search quality

```bash
DATABASE_URL=... npx tsx scripts/check-search.ts
```

`scripts/questions.json` lists questions with the article each should lead to. Add the ones people really ask, then add wording to `phrasing.ts` until they pass.

## API

`/docs` describes it, with a form that sends a real request. `POST /chat`, `POST /documents/upload`, `POST /documents/process` and `GET /health` keep the paths and fields of the first version.

## Privacy

There are no accounts. Each browser gets a random id, and its conversations and uploaded files are visible to that id only.

## Sources

Each law links to its sources in the Library. The texts come from the Journal officiel (joradp.dz), the Constitutional Court, the Secrétariat général du Gouvernement (through WIPO Lex and others) and the Constantine Bar, which publishes consolidated Arabic versions. They were extracted from PDF and HTML, so small transcription errors are possible. Only the Journal officiel is authentic.

`corpus/meaning.bin` is derived from [potion-multilingual-128M](https://huggingface.co/minishlab/potion-multilingual-128M) by MinishLab (MIT licence).
