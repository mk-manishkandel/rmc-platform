"use client";

import { useEffect, useRef, useState } from "react";
import { Download, FileText, LoaderCircle } from "lucide-react";
import { formatBytes, goToLogin } from "@/lib/client";

type Kind = "pdf" | "image" | "docx" | "text" | "other";
type Loaded = { blob: Blob; url: string; name: string; kind: Kind };

const DOCX =
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

function kindOf(mime: string, name: string): Kind {
  const ext = name.split(".").pop()?.toLowerCase() ?? "";
  if (mime === "application/pdf" || ext === "pdf") return "pdf";
  if (mime.startsWith("image/")) return "image";
  if (mime === DOCX || ext === "docx") return "docx";
  if (mime.startsWith("text/") || ["txt", "csv", "tex"].includes(ext))
    return "text";
  return "other";
}

/** File name from Content-Disposition (RFC 5987 `filename*` first). */
function fileName(header: string | null, fallback: string): string {
  if (!header) return fallback;
  const star = header.match(/filename\*=(?:UTF-8|utf-8)''([^;]+)/);
  if (star) return decodeURIComponent(star[1]);
  const plain = header.match(/filename="?([^";]+)"?/);
  return plain ? plain[1] : fallback;
}

export function FileViewer({
  submissionId,
  fileId,
}: {
  submissionId: number;
  fileId: number;
}) {
  const src = `/api/v1/submissions/${submissionId}/files/${fileId}/download`;
  const [file, setFile] = useState<Loaded | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let url = "";
    fetch(src, { credentials: "same-origin" })
      .then(async (r) => {
        if (r.status === 401 || r.status === 403) return goToLogin();
        if (!r.ok) {
          setError(
            r.status === 404
              ? "This file was not found, or you do not have access to it."
              : `The file could not be loaded (${r.status}).`,
          );
          return;
        }
        const blob = await r.blob();
        const name = fileName(
          r.headers.get("Content-Disposition"),
          `file-${fileId}`,
        );
        url = URL.createObjectURL(blob);
        setFile({ blob, url, name, kind: kindOf(blob.type, name) });
        document.title = `${name} · BIC RMC`;
      })
      .catch(() => setError("The file could not be loaded. Please try again."));
    return () => {
      if (url) URL.revokeObjectURL(url);
    };
  }, [src, fileId]);

  return (
    <div className="flex min-h-screen flex-col bg-slate-100">
      <header className="flex items-center gap-3 border-b border-slate-200 bg-white px-4 py-3 sm:px-6">
        <FileText className="size-5 shrink-0 text-slate-400" aria-hidden />
        <div className="min-w-0">
          <h1 className="truncate text-sm font-semibold text-slate-900">
            {file?.name ?? "Loading…"}
          </h1>
          {file && (
            <p className="text-xs text-slate-500">
              {formatBytes(file.blob.size)}
            </p>
          )}
        </div>
        {file && (
          <a
            href={src}
            className="ml-auto inline-flex shrink-0 items-center gap-2 rounded-md border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <Download className="size-4" aria-hidden /> Download
          </a>
        )}
      </header>
      <main className="flex flex-1 flex-col">
        {error ? (
          <Message>{error}</Message>
        ) : !file ? (
          <Message>
            <LoaderCircle className="mx-auto mb-3 size-6 animate-spin text-slate-400" />
            Opening the file…
          </Message>
        ) : file.kind === "pdf" ? (
          <PdfView blob={file.blob} src={src} />
        ) : file.kind === "image" ? (
          <div className="p-6 text-center">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={file.url}
              alt={file.name}
              className="mx-auto max-w-full bg-white shadow"
            />
          </div>
        ) : file.kind === "docx" ? (
          <DocxView blob={file.blob} name={file.name} src={src} />
        ) : file.kind === "text" ? (
          <TextView blob={file.blob} />
        ) : (
          <Message>
            This file type can&apos;t be shown in the browser.{" "}
            <a href={src} className="text-brand-700 underline">
              Download it
            </a>{" "}
            to open it.
          </Message>
        )}
      </main>
    </div>
  );
}

function Message({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto mt-24 max-w-md px-6 text-center text-sm text-slate-600">
      {children}
    </div>
  );
}

function TextView({ blob }: { blob: Blob }) {
  const [text, setText] = useState("");
  useEffect(() => {
    blob.text().then(setText);
  }, [blob]);
  return (
    <pre className="mx-auto my-6 w-full max-w-4xl overflow-x-auto rounded-lg bg-white p-6 text-sm whitespace-pre-wrap text-slate-800 shadow">
      {text}
    </pre>
  );
}

/**
 * Word files are drawn into a sandboxed frame (no scripts), so links or anything
 * else inside an uploaded document cannot run code on this site.
 */
function DocxView({
  blob,
  name,
  src,
}: {
  blob: Blob;
  name: string;
  src: string;
}) {
  const frame = useRef<HTMLIFrameElement>(null);
  const [state, setState] = useState<"loading" | "done" | "failed">("loading");

  useEffect(() => {
    const el = frame.current;
    const doc = el?.contentDocument;
    if (!el || !doc) return;
    doc.open();
    doc.write("<!doctype html><html><head></head><body></body></html>");
    doc.close();
    const ownStyles = () => {
      const style = doc.createElement("style");
      style.textContent =
        "body{margin:0;background:#f1f5f9}" +
        ".docx-wrapper{background:#f1f5f9!important;padding:24px 8px!important}" +
        ".docx-wrapper>section.docx{box-shadow:0 1px 3px rgba(0,0,0,.15)!important;" +
        "margin:0 auto 24px!important;max-width:100%}";
      doc.head.appendChild(style);
    };
    let observer: ResizeObserver | undefined;
    import("docx-preview")
      .then(({ renderAsync }) =>
        renderAsync(blob, doc.body, doc.head, {
          inWrapper: true,
          breakPages: true,
          ignoreLastRenderedPageBreak: false,
          renderHeaders: true,
          renderFooters: true,
          renderFootnotes: true,
          useBase64URL: true,
        }),
      )
      .then(() => {
        ownStyles();
        const fit = () => {
          el.style.height = `${doc.documentElement.scrollHeight}px`;
        };
        fit();
        observer = new ResizeObserver(fit);
        observer.observe(doc.body);
        setState("done");
      })
      .catch(() => setState("failed"));
    return () => observer?.disconnect();
  }, [blob]);

  return (
    <>
      {state === "loading" && <Message>Preparing the document…</Message>}
      {state === "failed" && (
        <Message>
          This document could not be shown.{" "}
          <a href={src} className="text-brand-700 underline">
            Download it
          </a>{" "}
          to open it in Word.
        </Message>
      )}
      <iframe
        ref={frame}
        title={name}
        sandbox="allow-same-origin"
        className="w-full border-0"
        style={{ display: state === "failed" ? "none" : "block" }}
      />
    </>
  );
}

/**
 * PDFs are drawn page by page with pdf.js: this works on phones too (their browsers
 * usually cannot show a PDF inside a page) and never runs scripts in the PDF.
 */
function PdfView({ blob, src }: { blob: Blob; src: string }) {
  const box = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<"loading" | "done" | "failed">("loading");
  const [pages, setPages] = useState(0);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    let cancelled = false;
    let destroy: (() => void) | undefined;
    (async () => {
      const pdfjs = await import("pdfjs-dist");
      pdfjs.GlobalWorkerOptions.workerSrc = new URL(
        "pdfjs-dist/build/pdf.worker.min.mjs",
        import.meta.url,
      ).toString();
      const task = pdfjs.getDocument({
        data: new Uint8Array(await blob.arrayBuffer()),
      });
      destroy = () => void task.destroy();
      const pdf = await task.promise;
      if (cancelled) return;
      setPages(pdf.numPages);
      const width = Math.min(el.clientWidth - 16, 900);
      const ratio = window.devicePixelRatio || 1;
      for (let n = 1; n <= pdf.numPages && !cancelled; n++) {
        const page = await pdf.getPage(n);
        const base = page.getViewport({ scale: 1 });
        const viewport = page.getViewport({
          scale: (width / base.width) * ratio,
        });
        const canvas = document.createElement("canvas");
        canvas.width = viewport.width;
        canvas.height = viewport.height;
        canvas.style.width = `${viewport.width / ratio}px`;
        canvas.style.height = `${viewport.height / ratio}px`;
        canvas.className = "mx-auto mb-6 block bg-white shadow";
        canvas.setAttribute("aria-label", `Page ${n}`);
        el.appendChild(canvas);
        await page.render({ canvas, viewport }).promise;
        if (n === 1) setState("done");
      }
    })().catch(() => {
      if (!cancelled) setState("failed");
    });
    return () => {
      cancelled = true;
      destroy?.();
      el.replaceChildren();
    };
  }, [blob]);

  return (
    <>
      {state === "loading" && <Message>Preparing the document…</Message>}
      {state === "failed" && (
        <Message>
          This PDF could not be shown.{" "}
          <a href={src} className="text-brand-700 underline">
            Download it
          </a>{" "}
          to open it.
        </Message>
      )}
      {pages > 1 && (
        <p className="pt-4 text-center text-xs text-slate-500">{pages} pages</p>
      )}
      <div ref={box} className="px-2 py-6" />
    </>
  );
}
