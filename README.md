<img src="https://raw.githubusercontent.com/luissalve/luissalve/main/assets/miami.jpg" width="100%" alt="A sound wave merges into the Miami skyline, reflected in the water at night.">

<h1 align="center">AI Engineering Cookbook</h1>

<p align="center">
  <strong>Four independent examples in Python and TypeScript</strong><br>
  <a href="./eval-harness/">Evaluation</a> &nbsp;·&nbsp;
  <a href="./mcp-server-boilerplate/">MCP</a> &nbsp;·&nbsp;
  <a href="./rag-pgvector/">Retrieval</a> &nbsp;·&nbsp;
  <a href="./voice-agent-skeleton/">Voice</a>
</p>

These Python and TypeScript examples explore how to evaluate AI responses, preserve context during retrieval and validate tool inputs. The exercises make failure modes visible, including incomplete answers that pass a keyword check.

## Try three recipes in your browser

[**Open the interactive cookbook**](https://luissalve.github.io/ai-engineering-cookbook/)

[![Three editable responses with their expected terms and current scores](./docs/preview.png)](https://luissalve.github.io/ai-engineering-cookbook/)

- **Evaluation** — Edit one of the three canned answers and switch between matching any term and matching all terms. The original scorer accepts any term.
- **Chunking** — Change the size and overlap of adjacent passages. The highlighted sentence shows which instructions survive a split.
- **MCP tool** — Enter a city name or clear the field to exercise the `echo_upper` validation rule.

These browser examples run locally in JavaScript. They use sample data and do not call a model, connect to a database or start an MCP server.

<details>
<summary><strong>Run the browser logic tests</strong></summary>

With Node.js 20 or later and Python 3.9 or later on your path, run the following command from the repository root.

```sh
node --test demo-tests/recipes.test.mjs
```

The tests compare the evaluation fixtures with the Python harness, check Unicode offsets and exercise invalid inputs. To view the demo locally, run `python -m http.server 8000 --bind 127.0.0.1 --directory docs` and open [localhost](http://127.0.0.1:8000/).

</details>

## Run your first evaluation

With Python 3.9 or later, run these commands in a terminal.

```sh
git clone https://github.com/luissalve/ai-engineering-cookbook.git
cd ai-engineering-cookbook
python eval-harness/eval.py
```

The [evaluation loop](./eval-harness/eval.py) prints each input, the fixed response and the expected terms. The last line should read `Result: 3/3 passed (100%)`.

**What does a pass mean?** The scorer accepts any one expected term, ignoring case. In the summary example, a response containing only `pgvector` passes even if it omits `Postgres`. Try changing `any` to `all` in `score()` and see what happens to the case with three alternative refusal phrases.

<details>
<summary><strong>Run the six Python tests</strong></summary>

Use a virtual environment at the repository root.

```sh
python -m pip install -r eval-harness/requirements-dev.txt
python -m pytest -q eval-harness/tests/test_eval.py
```

The [tests](./eval-harness/tests/test_eval.py) cover matching, a deliberate mismatch and the printed report. The demo itself only prints a summary, so use the tests when you need a failing exit status.

</details>

## Explore the other recipes

### [MCP tool server](./mcp-server-boilerplate/) · `TypeScript`

Send `{"text":"Miami"}` to `echo_upper` and the server returns `MIAMI`. An empty string produces a validation error. Follow the [Zod schema and handler](./mcp-server-boilerplate/src/server.ts) to see what happens before the tool runs.

<details>
<summary><strong>Start the server locally</strong></summary>

With Node.js 20 or later, start at the repository root.

```sh
cd mcp-server-boilerplate
npm install
npm run build
npm start
```

The server waits for a Model Context Protocol (MCP) client on standard input and output. To connect a client, have it launch `node` with the absolute path to `dist/server.js` as its argument.

</details>

### [Passage retrieval](./rag-pgvector/) · `Python` `PostgreSQL`

The [chunking function](./rag-pgvector/rag.py) normalizes whitespace and splits text into 400-character windows. Each window starts 320 characters after the last one, so adjacent passages share 80 characters.

<img src="./assets/chunk-overlap.svg" width="100%" alt="In a 600-character document, the first chunk spans offsets 0 to 400 and the second 320 to 600, with exclusive end offsets. They share 80 characters.">

Each result includes its source, chunk index and cosine distance. The example uses synthetic eight-dimensional vectors to demonstrate storage and retrieval. Use a trained embedding model to evaluate relevance.

<details>
<summary><strong>Prepare a local pgvector database</strong></summary>

Use a disposable PostgreSQL database with pgvector installed. Run the setup SQL at the top of [rag.py](./rag-pgvector/rag.py) to enable the extension and create the `chunks` table with a `vector(8)` column. Set `DATABASE_URL` in your shell, then run these commands from the repository root.

```sh
python -m pip install psycopg2-binary
python rag-pgvector/rag.py
```

Each run inserts the sample document again.

</details>

### [Voice webhooks](./voice-agent-skeleton/) · `Python` `FastAPI`

The [FastAPI app](./voice-agent-skeleton/main.py) returns TwiML for an incoming Twilio call and has a separate endpoint for requesting a signed ElevenLabs URL. You can check `GET /health` locally without either provider.

<details>
<summary><strong>Check the app without making a call</strong></summary>

Start at the repository root.

```sh
cd voice-agent-skeleton
python -m pip install fastapi uvicorn httpx
python -m uvicorn main:app --host 127.0.0.1 --port 8000
```

Open `http://127.0.0.1:8000/health` and expect `{"status":"ok"}`. Stop the server with Ctrl+C.

</details>

Keep this example local. The signature check is a placeholder and the WebSocket handler for `/media-stream` is missing.

## Related project

[Multi-Agent MCP](https://github.com/luissalve/multi-agent-mcp) shows how an optional research step passes notes to a writer through a separate MCP server.

---

[**Luis Monsalve**](https://github.com/luissalve) &nbsp;·&nbsp; [LinkedIn](https://www.linkedin.com/in/luissalve/) &nbsp;·&nbsp; [NovAIFlow](https://novaiflow.com/) &nbsp;·&nbsp; [MIT License](./LICENSE)
