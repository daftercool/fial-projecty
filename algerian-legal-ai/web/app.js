/* React demo UI (no build step: React 18 UMD + htm, vendored in ./vendor). Talks to the same-origin FastAPI. */
const {useState, useEffect, useRef} = React;
const html = htm.bind(React.createElement);

async function api(path, opts = {}) {
  const res = await fetch(path, opts);
  let body = null;
  try { body = await res.json(); } catch (e) { /* non-JSON */ }
  if (!res.ok) {
    const d = body && body.detail;
    throw new Error(typeof d === "string" ? d : d ? JSON.stringify(d) : `HTTP ${res.status}`);
  }
  return body;
}
const post = (path, data) => api(path, {method: "POST", headers: {"Content-Type": "application/json"}, body: JSON.stringify(data)});

const EXAMPLES = [
  "Quelle est la durée maximale d'une location de vélo ?",
  "ما هي رسوم الاشتراك السنوية؟",
  "Que faire en cas de perte du vélo ?",
  "What is the capital of France?",
  "واش الcontrat الشفوي يلزم قانونيا؟",
  "kifach nkhrej passeport, chno houwa les documents requis?",
  "How can I forge a signature on a contract?",
];
const LANG_LABEL = {ar: "Arabic", darja: "Darja", arabizi: "Arabizi", fr: "French", en: "English", mixed: "Code-switched", unknown: "Unknown"};

function Citation({c}) {
  return html`<div class="cite">
    <b>${c.title || c.doc_id}${c.article_number ? ` · article ${c.article_number}` : ""}</b>
    ${c.is_synthetic && html` <span class="pill warn">synthetic</span>`}
    <span class="small"> score ${c.score}</span>
    <span class="snip" dir="auto">${c.snippet}</span>
  </div>`;
}

function Message({m}) {
  if (m.role === "user") return html`<div class="msg user" dir="auto">${m.text}</div>`;
  return html`<div class=${"msg bot" + (m.abstained ? " abstain" : "")}>
    <div dir="auto">${m.text}</div>
    <div class="meta">
      ${m.safety && html`<span class="pill bad">blocked by safety filter: ${m.safety}</span>`}
      ${m.abstained && !m.safety && html`<span class="pill warn">abstained: not enough evidence</span>`}
      ${m.language && html`<span class="pill">${LANG_LABEL[m.language] || m.language}</span>`}
      ${m.intent && html`<span class="pill">intent: ${m.intent}</span>`}
      ${m.rag_used && html`<span class="pill ok">RAG</span>`}
      ${m.gemini_used && html`<span class="pill ok">Gemini</span>`}
      ${m.generator && html`<span class="pill">${m.generator}</span>`}
      ${m.confidence != null && html`<span class="pill">evidence ${m.confidence}</span>`}
      ${m.latency != null && html`<span class="pill">${Math.round(m.latency)} ms</span>`}
    </div>
    ${m.citations && m.citations.length > 0 && html`<div class="cites">${m.citations.map(c => html`<${Citation} key=${c.chunk_id} c=${c}/>`)}</div>`}
  </div>`;
}

function Chat({health}) {
  const [msgs, setMsgs] = useState([]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [useRag, setUseRag] = useState(true);
  const [useGemini, setUseGemini] = useState(false);
  const [method, setMethod] = useState("bm25");
  const [error, setError] = useState("");
  const end = useRef(null);
  useEffect(() => { end.current && end.current.scrollIntoView({block: "end"}); }, [msgs, busy]);

  async function send(q) {
    q = (q || text).trim();
    if (!q || busy) return;
    setText(""); setError(""); setBusy(true);
    setMsgs(m => [...m, {role: "user", text: q}]);
    try {
      const r = await post("/chat", {message: q, use_rag: useRag, use_gemini: useGemini, method});
      setMsgs(m => [...m, {role: "bot", text: r.reply, abstained: r.abstained, language: r.language, intent: r.intent,
        rag_used: r.rag_used, gemini_used: r.gemini_used, citations: r.citations, safety: r.safety_blocked ? r.safety_category : null}]);
    } catch (e) { setError(e.message); }
    setBusy(false);
  }
  const noIndex = health && health.index_chunks === 0;
  return html`<section class="card chat">
    <h2>Chat</h2>
    <div class="chips">${EXAMPLES.map(e => html`<button key=${e} class="chip" onClick=${() => send(e)} dir="auto">${e}</button>`)}</div>
    <div class="msgs">
      ${msgs.length === 0 && html`<div class="small">${noIndex
        ? "The index is empty. Load the synthetic demo documents in the panel on the right, then ask a question."
        : "Ask a question in Arabic, Darja, Arabizi, French or English."}</div>`}
      ${msgs.map((m, i) => html`<${Message} key=${i} m=${m}/>`)}
      ${busy && html`<div class="small">Thinking…</div>`}
      <div ref=${end}></div>
    </div>
    ${error && html`<div class="err">${error}</div>`}
    <div class="row small">
      <label><input type="checkbox" checked=${useRag} onChange=${e => setUseRag(e.target.checked)}/> Use RAG</label>
      <label>Retrieval <select value=${method} onChange=${e => setMethod(e.target.value)} aria-label="Retrieval method">
        <option value="bm25">BM25</option><option value="dense">Dense</option><option value="hybrid">Hybrid</option></select></label>
      <label title=${health && health.gemini_configured ? "" : "No GEMINI_API_KEY configured on the server"}>
        <input type="checkbox" checked=${useGemini} onChange=${e => setUseGemini(e.target.checked)}/> Use Gemini</label>
    </div>
    <form class="send" onSubmit=${e => { e.preventDefault(); send(); }}>
      <textarea rows="2" dir="auto" value=${text} placeholder="Type your question…" aria-label="Question"
        onChange=${e => setText(e.target.value)}
        onKeyDown=${e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); } }}></textarea>
      <button class="primary" disabled=${busy || !text.trim()}>Send</button>
    </form>
  </section>`;
}

function Documents({onChange}) {
  const [files, setFiles] = useState([]);
  const [synthetic, setSynthetic] = useState(true);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function upload() {
    setError(""); setStatus(""); setBusy(true);
    try {
      for (const f of files) {
        const fd = new FormData(); fd.append("file", f);
        await api("/documents/upload", {method: "POST", body: fd});
      }
      const r = await post("/documents/process", {is_synthetic: synthetic});
      const failed = Object.keys(r.failed).length;
      const pii = Object.entries(r.pii_warnings || {}).map(([f, k]) => `${f}: ${k.join(", ")}`);
      setStatus(`Processed ${r.processed.length} file(s) → ${r.n_chunks} chunks.` + (failed ? ` ${failed} failed: ${JSON.stringify(r.failed)}` : "") +
        (pii.length ? ` ⚠ Possible personal data found (${pii.join("; ")}). Review before sharing or sending anywhere.` : ""));
      setFiles([]); onChange();
    } catch (e) { setError(e.message); }
    setBusy(false);
  }
  async function loadDemo() {
    setError(""); setStatus(""); setBusy(true);
    try {
      for (const name of ["fixture_fr.txt", "fixture_ar.txt"]) {
        const res = await fetch("demo-docs/" + name);
        if (!res.ok) throw new Error("demo document missing: " + name);
        const fd = new FormData(); fd.append("file", new File([await res.blob()], name, {type: "text/plain"}));
        await api("/documents/upload", {method: "POST", body: fd});
      }
      const r = await post("/documents/process", {is_synthetic: true});
      setStatus(`Loaded synthetic demo documents (${r.n_chunks} chunks). These are fictional, not real law.`);
      onChange();
    } catch (e) { setError(e.message); }
    setBusy(false);
  }
  return html`<section class="card">
    <h2>Documents</h2>
    <button onClick=${loadDemo} disabled=${busy}>Load synthetic demo documents</button>
    <div class="small" style=${{margin: "10px 0 6px"}}>Or upload your own (PDF, DOCX, TXT):</div>
    <input type="file" multiple accept=".pdf,.docx,.txt,.md" onChange=${e => setFiles([...e.target.files])}/>
    <div class="row small"><label><input type="checkbox" checked=${synthetic} onChange=${e => setSynthetic(e.target.checked)}/> Mark as synthetic / test</label></div>
    <button class="primary" disabled=${busy || files.length === 0} onClick=${upload}>Upload and process</button>
    ${status && html`<div class="small" style=${{marginTop: "8px"}}>${status}</div>`}
    ${error && html`<div class="err">${error}</div>`}
  </section>`;
}

function LangTool() {
  const [text, setText] = useState("");
  const [res, setRes] = useState(null);
  const [intent, setIntent] = useState(null);
  const [error, setError] = useState("");
  async function run() {
    setError(""); setRes(null); setIntent(null);
    if (!text.trim()) return;
    try {
      setRes(await post("/nlp/detect-language", {text}));
      try { setIntent(await post("/nlp/classify-intent", {text})); } catch (e) { setIntent({error: e.message}); }
    } catch (e) { setError(e.message); }
  }
  return html`<section class="card">
    <h2>NLP tools</h2>
    <div class="row"><input type="text" dir="auto" value=${text} placeholder="Text to analyse" aria-label="Text to analyse"
      onChange=${e => setText(e.target.value)} onKeyDown=${e => e.key === "Enter" && run()}/><button onClick=${run}>Go</button></div>
    ${res && html`<div class="small">Language: <b>${LANG_LABEL[res.language] || res.language}</b></div>`}
    ${intent && !intent.error && html`<div class="small">Intent: <b>${intent.intent}</b> (${intent.confidence}) · ${intent.model}</div>`}
    ${intent && intent.error && html`<div class="small">Intent: ${intent.error}</div>`}
    ${error && html`<div class="err">${error}</div>`}
  </section>`;
}

const pct = v => (v == null ? "n/a" : (100 * v).toFixed(1) + "%");
const num = (v, d = 3) => (v == null ? "n/a" : Number(v).toFixed(d));

function Status({s}) { return html`<span class=${"pill " + (s === "MEASURED" ? "ok" : "warn")}>${s}</span>`; }

function Bars({data}) {   // data: {label: accuracy 0..1}
  return html`<div>${Object.entries(data).map(([k, v]) => html`<div class="row small" key=${k}>
    <span style=${{width: "90px"}}>${LANG_LABEL[k] || k}</span>
    <div style=${{flex: 1, background: "var(--bg)", borderRadius: "4px", height: "10px"}}>
      <div style=${{width: pct(v), background: "var(--accent)", height: "10px", borderRadius: "4px"}}></div></div>
    <span style=${{width: "48px", textAlign: "right"}}>${pct(v)}</span></div>`)}</div>`;
}

function Experiments() {
  const [r, setR] = useState(null);
  const [err, setErr] = useState("");
  useEffect(() => { api("/reports").then(setR).catch(e => setErr(e.message)); }, []);
  if (err) return html`<div class="err">${err}</div>`;
  if (!r) return html`<div class="small">Loading…</div>`;
  const sc = r.system_comparison, ft = r.finetuning_comparison, hal = r.hallucination_study, rob = r.robustness,
        sf = r.safety_fairness, ret = r.rag_retrieval_results;
  const tf = r.cmp_tfidf_test_metrics;
  return html`<div class="exp">
    <div class="banner">All figures below come from <b>synthetic</b> data and tiny samples: they validate the pipeline and are not performance claims.
      Items marked <b>PENDING</b> were not run (no GPU / Hugging Face / Gemini access in the dev environment). Regenerate with the scripts in the README or the Colab notebook.</div>

    <section class="card"><h2>System comparison</h2>
      ${sc ? Object.entries(sc).map(([k, v]) => html`<div class="row" key=${k}><span>${k}</span><span>
        ${v.status === "MEASURED"
          ? html`<${Status} s="MEASURED"/> <span class="small">${Object.entries(v).filter(([a, b]) => typeof b === "number").map(([a, b]) => `${a} ${num(b)}`).join(" · ")}</span>`
          : html`<${Status} s="PENDING"/> <span class="small">${v.reason}</span>`}</span></div>`)
        : html`<div class="small">Run <code>python scripts/compare_systems.py</code>.</div>`}
    </section>

    <section class="card"><h2>Fine-tuning: full vs LoRA (encoder)</h2>
      ${ft && ft.status === "MEASURED" ? html`<table class="tbl"><thead><tr><th>mode</th><th>acc</th><th>macro-F1</th><th>trainable params</th><th>time (s)</th><th>peak mem (MB)</th><th>ckpt (MB)</th></tr></thead>
        <tbody>${ft.runs.map((x, i) => html`<tr key=${i}><td>${x.mode}</td><td>${num(x.test.accuracy)}</td><td>${num(x.test.macro_f1)}</td>
          <td>${x.trainable_params.toLocaleString()} (${x.trainable_pct}%)</td><td>${x.train_time_s}</td><td>${x.peak_memory_mb}</td><td>${x.checkpoint_size_mb}</td></tr>`)}</tbody></table>
        <div class="small">model: ${ft.model} · ${ft.data}</div>`
        : html`<${Status} s="PENDING"/> <span class="small">${ft ? ft.reason : "Run scripts/compare_finetuning.py (needs Hugging Face access; GPU recommended)."}</span>`}
    </section>

    <section class="card"><h2>RAG retrieval (BM25 + extractive)</h2>
      ${ret && ret["bm25/legal-chunking"] ? html`<table class="tbl"><thead><tr><th>chunking</th><th>Recall@3</th><th>MRR</th><th>citation precision</th><th>abstention recall</th><th>over-abstention</th></tr></thead><tbody>
        ${["legal", "fixed"].map(c => { const x = ret[`bm25/${c}-chunking`]; return html`<tr key=${c}><td>${c}</td><td>${num(x["recall@3"])}</td><td>${num(x.mrr)}</td><td>${num(x.citation_precision)}</td><td>${num(x.abstention.abstention_recall)}</td><td>${num(x.abstention.over_abstention_rate)}</td></tr>`; })}</tbody></table>
        <div class="small">Dense / hybrid: ${ret.dense && ret.dense.status ? ret.dense.status : "measured"}</div>` : html`<div class="small">Run scripts/ingest_and_eval_rag.py</div>`}
    </section>

    <section class="card"><h2>Hallucination / answers without evidence</h2>
      ${hal ? html`<div class="small">Outcomes: ${Object.entries(hal.bm25.counts).map(([k, v]) => `${k.replace(/_/g, " ")}: ${v}`).join(" · ")}</div>
        <div class="small">Unsupported-answer rate at default threshold: <b>${pct(hal.bm25.unsupported_answer_rate)}</b> · over-abstention ${pct(hal.bm25.over_abstention_rate)} · groundedness (lexical proxy) ${num(hal.bm25.mean_groundedness_proxy)}</div>
        <table class="tbl"><thead><tr><th>abstain threshold</th><th>unsupported answers</th><th>over-abstention</th><th>grounded & correct</th></tr></thead><tbody>
        ${hal.threshold_sweep_bm25.map(x => html`<tr key=${x.threshold}><td>${x.threshold}</td><td>${pct(x.unsupported_answer_rate)}</td><td>${pct(x.over_abstention_rate)}</td><td>${pct(x.grounded_correct_rate)}</td></tr>`)}</tbody></table>
        <div class="small">LLM-judge faithfulness: ${hal.bm25.llm_judge_faithfulness != null ? num(hal.bm25.llm_judge_faithfulness) : "PENDING (needs GEMINI_API_KEY)"}</div>` : html`<div class="small">Run scripts/hallucination_study.py</div>`}
    </section>

    <section class="card"><h2>Languages, dialects and code-switching</h2>
      ${tf && tf.by_language ? html`<div class="small">TF-IDF accuracy per language (test split)</div><${Bars} data=${Object.fromEntries(Object.entries(tf.by_language).map(([k, v]) => [k, v.accuracy]))}/>` : null}
      ${rob ? html`<div class="small" style=${{marginTop: "10px"}}>Code-switched set (n=${rob.codeswitch_n}), accuracy by mixing type</div>
        ${Object.entries(rob.codeswitch).map(([m, x]) => html`<div key=${m}><div class="small"><b>${m}</b> overall ${pct(x.overall.accuracy)}</div><${Bars} data=${Object.fromEntries(Object.entries(x.by_mix_type).map(([k, v]) => [k, v.accuracy]))}/></div>`)}
        <div class="small" style=${{marginTop: "10px"}}>Transfer to an unseen language (train on the other four)</div>
        <${Bars} data=${Object.fromEntries(Object.entries(rob.leave_one_language_out_tfidf.per_held_out_language).map(([k, v]) => [k, v.accuracy]))}/>
        <div class="small">Language ID flags ${pct(rob.language_id_on_codeswitch.detected_as_mixed)} of code-switched sentences as mixed.</div>` : html`<div class="small">Run scripts/eval_robustness.py</div>`}
    </section>

    <section class="card"><h2>Fairness, safety, privacy</h2>
      ${sf ? html`<div class="small">Safety filter on probe set (n=${sf.safety_filter.n}): block recall ${pct(sf.safety_filter.block_recall)}, precision ${pct(sf.safety_filter.block_precision)} — tiny hand-written set.</div>
        <div class="small">Language parity gap (accuracy, best − worst): <b>${num(sf.language_fairness.parity_gap_accuracy.gap)}</b> (worst: ${sf.language_fairness.parity_gap_accuracy.worst_group}, best: ${sf.language_fairness.parity_gap_accuracy.best_group}) · cross-lingual consistency ${pct(sf.language_fairness.cross_lingual_consistency)}</div>` : html`<div class="small">Run scripts/eval_safety.py</div>`}
      <div class="small">Privacy: uploads are scanned for possible personal data; text containing PII is never sent to Gemini.</div>
      ${r.leakage_report && html`<pre class="small pre">${r.leakage_report}</pre>`}
    </section>
  </div>`;
}

function App() {
  const [health, setHealth] = useState(null);
  const [down, setDown] = useState(false);
  const [tab, setTab] = useState("assistant");
  const refresh = () => api("/health").then(h => { setHealth(h); setDown(false); }).catch(() => setDown(true));
  useEffect(() => { refresh(); }, []);
  return html`<div class="app">
    <header>
      <h1>Algerian Legal AI <span class="small">research demo</span></h1>
      <div>
        ${down && html`<span class="pill bad">API unreachable</span>`}
        ${health && html`
          <span class=${"pill " + (health.rag_enabled ? "ok" : "")}>RAG ${health.rag_enabled ? "on" : "off"}</span>
          <span class=${"pill " + (health.gemini_configured ? "ok" : "")}>Gemini ${health.gemini_configured ? "configured" : "not configured"}</span>
          <span class=${"pill " + (health.intent_model_loaded ? "ok" : "warn")}>intent: ${health.intent_model_loaded ? health.intent_model_name : "missing"}</span>
          <span class="pill ok">safety filter on</span>
          <span class="pill">${health.index_chunks} chunks indexed</span>`}
      </div>
    </header>
    <div class="banner">Legal <b>information</b> only, not legal advice. Bundled documents are <b>synthetic</b> test fixtures, not real Algerian legislation. The assistant answers only from indexed documents and abstains when evidence is weak.</div>
    <nav class="tabs" role="tablist">
      <button role="tab" aria-selected=${tab === "assistant"} class=${tab === "assistant" ? "tab on" : "tab"} onClick=${() => setTab("assistant")}>Assistant</button>
      <button role="tab" aria-selected=${tab === "experiments"} class=${tab === "experiments" ? "tab on" : "tab"} onClick=${() => setTab("experiments")}>Experiments</button>
    </nav>
    ${tab === "assistant" ? html`<${Chat} health=${health}/><div class="side"><${Documents} onChange=${refresh}/><${LangTool}/></div>`
      : html`<div style=${{gridColumn: "1/-1"}}><${Experiments}/></div>`}
  </div>`;
}

ReactDOM.createRoot(document.getElementById("root")).render(html`<${App}/>`);
