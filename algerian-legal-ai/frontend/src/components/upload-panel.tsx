"use client";

import Link from "next/link";
import { useRef, useState, type DragEvent } from "react";
import { Icon } from "@/components/icons";
import { usePreferences } from "@/components/providers";
import { api } from "@/lib/client";
import type { DocumentSummary } from "@/lib/types";

interface Job {
  id: number;
  name: string;
  state: "reading" | "indexing" | "ready" | "failed";
  detail: string | null;
  passages: number;
}

interface UploadPanelProps {
  uploads: DocumentSummary[];
  onAdded: (document: DocumentSummary) => void;
  onRemoved: (id: string) => void;
}

/** The visitor's own files: add, ask, read, remove. */
export function UploadPanel({ uploads, onAdded, onRemoved }: UploadPanelProps) {
  const { t } = usePreferences();
  const input = useRef<HTMLInputElement>(null);
  const counter = useRef(0);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [over, setOver] = useState(false);

  const add = async (file: File) => {
    const id = ++counter.current;
    const update = (change: Partial<Job>) => setJobs((list) => list.map((job) => (job.id === id ? { ...job, ...change } : job)));
    setJobs((list) => [{ id, name: file.name, state: "reading", detail: null, passages: 0 }, ...list]);
    try {
      const form = new FormData();
      form.append("file", file);
      const { filename } = await api<{ filename: string }>("/documents/upload", { method: "POST", body: form });
      update({ state: "indexing" });
      const result = await api<{ failed: Record<string, string>; documents: DocumentSummary[] }>("/documents/process", {
        method: "POST",
        body: JSON.stringify({ filenames: [filename], is_synthetic: false }),
      });
      const problem = Object.values(result.failed)[0];
      if (problem) throw new Error(problem);
      const [document] = result.documents;
      update({ state: "ready", passages: document.passageCount });
      onAdded(document);
    } catch (error) {
      update({ state: "failed", detail: error instanceof Error ? error.message : t.library.failed });
    }
  };

  const addAll = (files: FileList | null) => {
    for (const file of Array.from(files ?? []).slice(0, 10)) void add(file);
    if (input.current) input.current.value = "";
  };
  const drop = (event: DragEvent) => {
    event.preventDefault();
    setOver(false);
    addAll(event.dataTransfer.files);
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.35fr)] lg:gap-12">
      <div
        onDragOver={(event) => {
          event.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={drop}
        className={`flex min-h-52 flex-col items-start justify-end rounded-xl border-2 border-dashed p-6 transition-colors ${over ? "border-brand bg-brand-soft" : "border-line"}`}
      >
        <p className="text-lg font-semibold">{t.library.drop}</p>
        <p className="mb-5 mt-1 text-[0.875rem] text-ink-2">{t.library.formats}</p>
        <input ref={input} id="file" type="file" multiple accept=".pdf,.docx,.txt,.md" className="sr-only" onChange={(event) => addAll(event.target.files)} />
        <label htmlFor="file" className="btn btn-main cursor-pointer">
          <Icon name="plus" size={18} />
          {t.library.choose}
        </label>
      </div>

      <div>
        <p className="max-w-[56ch] text-ink-2">{t.library.yoursIntro}</p>
        <ul className="mt-4 divide-y divide-line" aria-live="polite">
          {jobs
            .filter((job) => job.state !== "ready" || !uploads.some((document) => document.filename === job.name))
            .map((job) => (
              <li key={job.id} className="flex flex-wrap items-baseline gap-x-4 gap-y-0.5 py-3.5">
                <span dir="auto" className="font-medium">{job.name}</span>
                <span className={`text-[0.875rem] ${job.state === "failed" ? "text-danger" : "text-ink-2"}`}>
                  {job.state === "reading" && `${t.library.reading}…`}
                  {job.state === "indexing" && `${t.library.indexing}…`}
                  {job.state === "ready" && t.library.ready(job.passages)}
                  {job.state === "failed" && job.detail}
                </span>
              </li>
            ))}
          {uploads.map((document) => (
            <UploadRow key={document.id} document={document} onRemoved={onRemoved} />
          ))}
        </ul>
      </div>
    </div>
  );
}

function UploadRow({ document, onRemoved }: { document: DocumentSummary; onRemoved: (id: string) => void }) {
  const { t } = usePreferences();
  const [asking, setAsking] = useState(false);
  const remove = async () => {
    await api(`/api/documents/${document.slug}`, { method: "DELETE" }).catch(() => undefined);
    onRemoved(document.id);
  };
  return (
    <li className="flex flex-wrap items-baseline gap-x-5 gap-y-1 py-3.5">
      <span className="min-w-0 flex-1 basis-56">
        <span dir="auto" className="block truncate font-medium">{document.filename}</span>
        <span className={`text-[0.875rem] ${document.status === "failed" ? "text-danger" : "text-ink-3"}`}>
          {document.status === "failed" ? document.error : t.library.ready(document.passageCount)}
        </span>
      </span>
      {asking ? (
        <span className="flex flex-wrap items-baseline gap-x-4 text-[0.875rem]">
          <span>{t.library.confirm}</span>
          <button type="button" className="link min-h-9 !text-danger" onClick={remove}>{t.library.remove}</button>
          <button type="button" className="link min-h-9" onClick={() => setAsking(false)}>{t.library.keep}</button>
        </span>
      ) : (
        <span className="flex items-baseline gap-x-4 text-[0.875rem]">
          {document.status === "ready" && (
            <>
              <Link href={`/?in=${document.slug}`} className="link min-h-9">{t.library.askAbout}</Link>
              <Link href={`/library/${document.slug}`} className="link min-h-9">{t.library.open}</Link>
            </>
          )}
          <button type="button" className="link min-h-9 !text-ink-2" onClick={() => setAsking(true)}>{t.library.remove}</button>
        </span>
      )}
    </li>
  );
}
