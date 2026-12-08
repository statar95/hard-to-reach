"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import type { Mutual, Target, TargetStatus } from "@/lib/types";

const json = (body: unknown) => ({
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(body),
});

const btn = "rounded-md px-2.5 py-1 text-xs font-medium transition-colors disabled:opacity-40";
const primary = `${btn} bg-neutral-100 text-neutral-900 hover:bg-white`;
const ghost = `${btn} border border-neutral-700 text-neutral-300 hover:border-neutral-500 hover:text-neutral-100`;

// ---------------------------------------------------------------------------

export function App({ targets, mock }: { targets: Target[]; mock: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState<Set<string>>(new Set());
  const [open, setOpen] = useState<string | null>(targets.find((t) => t.status === "has_mutuals")?.id ?? null);
  const [asking, setAsking] = useState<{ target: Target; mutual: Mutual } | null>(null);

  async function lookup(ids: string[]) {
    // One at a time: the server spaces out Unipile calls, so parallel requests would only queue.
    for (const id of ids) {
      setBusy((b) => new Set(b).add(id));
      await fetch(`/api/targets/${id}/lookup`, { method: "POST" });
      setBusy((b) => {
        const n = new Set(b);
        n.delete(id);
        return n;
      });
      router.refresh();
    }
  }

  return (
    <div className="space-y-6">
      <Funnel targets={targets} />
      <AddTargets
        mock={mock}
        onAdded={(ids) => {
          router.refresh();
          void lookup(ids);
        }}
      />
      {targets.length === 0 ? (
        <p className="py-10 text-center text-sm text-neutral-500">No targets yet. Paste a LinkedIn profile URL above.</p>
      ) : (
        <ul className="divide-y divide-neutral-800 rounded-lg border border-neutral-800">
          {targets.map((t) => (
            <TargetRow
              key={t.id}
              target={t}
              open={open === t.id}
              busy={busy.has(t.id)}
              onToggle={() => setOpen(open === t.id ? null : t.id)}
              onLookup={() => lookup([t.id])}
              onAsk={(mutual) => setAsking({ target: t, mutual })}
            />
          ))}
        </ul>
      )}
      {asking && (
        <AskModal
          {...asking}
          mock={mock}
          onClose={() => setAsking(null)}
          onDone={() => {
            setAsking(null);
            router.refresh();
          }}
        />
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------

function Funnel({ targets }: { targets: Target[] }) {
  const count = (...s: TargetStatus[]) => targets.filter((t) => s.includes(t.status)).length;
  const steps = [
    { label: "Targets", n: targets.length },
    { label: "With mutuals", n: count("has_mutuals", "asked", "introduced", "declined") },
    { label: "Asked", n: count("asked", "introduced", "declined") },
    { label: "Introduced", n: count("introduced") },
  ];
  const side = [
    { label: "No mutuals", n: count("no_mutuals") },
    { label: "Declined", n: count("declined") },
  ];
  return (
    <div className="flex items-end gap-2">
      {steps.map((s, i) => (
        <div key={s.label} className="flex items-end gap-2">
          {i > 0 && <span className="pb-2 text-neutral-700">→</span>}
          <div>
            <div className="text-2xl font-semibold tabular-nums text-neutral-100">{s.n}</div>
            <div className="text-xs text-neutral-500">{s.label}</div>
          </div>
        </div>
      ))}
      <div className="ml-auto flex gap-4 text-right">
        {side.map((s) => (
          <div key={s.label}>
            <div className="text-lg tabular-nums text-neutral-400">{s.n}</div>
            <div className="text-xs text-neutral-600">{s.label}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------

function AddTargets({ mock, onAdded }: { mock: boolean; onAdded: (ids: string[]) => void }) {
  const [urls, setUrls] = useState("");
  const [msg, setMsg] = useState<string | null>(null);

  async function add(body: { urls?: string; csv?: string }) {
    setMsg(null);
    const res = await fetch("/api/targets", { method: "POST", ...json(body) });
    const data = await res.json();
    if (!res.ok) return setMsg(data.error ?? "Something went wrong");
    setMsg(data.added ? `Added ${data.added}. Finding mutuals…` : "Nothing new to add (duplicates or not profile URLs).");
    setUrls("");
    if (data.ids?.length) onAdded(data.ids);
  }

  async function upload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (file) await add({ csv: await file.text() });
    e.target.value = "";
  }

  return (
    <div className="space-y-2 rounded-lg border border-neutral-800 p-3">
      <textarea
        value={urls}
        onChange={(e) => setUrls(e.target.value)}
        rows={2}
        placeholder={mock ? "https://example.com/in/someone-new  (mock mode: any /in/ URL works)" : "https://www.linkedin.com/in/…  one per line"}
        className="w-full resize-y rounded-md border border-neutral-800 bg-neutral-900 px-3 py-2 text-sm outline-none placeholder:text-neutral-600 focus:border-neutral-600"
      />
      <div className="flex items-center gap-2">
        <button className={primary} disabled={!urls.trim()} onClick={() => add({ urls })}>
          Add targets
        </button>
        <label className={`${ghost} cursor-pointer`}>
          Upload CSV
          <input type="file" accept=".csv,text/csv" className="hidden" onChange={upload} />
        </label>
        <span className="text-xs text-neutral-600">CSV columns: name, linkedin_url, note</span>
        {msg && <span className="ml-auto text-xs text-neutral-400">{msg}</span>}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------

const STATUS: Record<TargetStatus, { label: string; cls: string }> = {
  new: { label: "Not looked up", cls: "bg-neutral-800 text-neutral-400" },
  no_mutuals: { label: "No mutuals found", cls: "bg-neutral-800 text-neutral-500" },
  has_mutuals: { label: "Ready to ask", cls: "bg-sky-500/15 text-sky-300" },
  asked: { label: "Asked", cls: "bg-amber-500/15 text-amber-300" },
  introduced: { label: "Introduced", cls: "bg-emerald-500/15 text-emerald-300" },
  declined: { label: "Declined", cls: "bg-rose-500/15 text-rose-300" },
  error: { label: "Lookup failed", cls: "bg-rose-500/15 text-rose-300" },
};

function TargetRow(props: {
  target: Target;
  open: boolean;
  busy: boolean;
  onToggle: () => void;
  onLookup: () => void;
  onAsk: (m: Mutual) => void;
}) {
  const { target: t, open, busy } = props;
  const router = useRouter();
  const asked = t.mutuals.find((m) => m.provider_id === t.asked_mutual_id);
  const status = STATUS[t.status];
  const label = busy ? "Finding mutuals…" : asked ? `${status.label} ${t.status === "asked" ? asked.name : `via ${asked.name}`}` : status.label;

  async function setStatus(status: TargetStatus) {
    await fetch(`/api/targets/${t.id}`, { method: "PATCH", ...json({ status }) });
    router.refresh();
  }
  async function remove() {
    if (!confirm(`Remove ${t.name || t.linkedin_url}?`)) return;
    await fetch(`/api/targets/${t.id}`, { method: "DELETE" });
    router.refresh();
  }

  return (
    <li>
      <button onClick={props.onToggle} className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-neutral-900/60">
        <Avatar name={t.name || "?"} url={t.avatar_url} />
        <div className="min-w-0 flex-1">
          <div className="truncate text-sm font-medium text-neutral-100">{t.name || t.linkedin_url}</div>
          <div className="truncate text-xs text-neutral-500">{t.headline ?? t.linkedin_url}</div>
        </div>
        {t.mutuals.length > 0 && <span className="text-xs text-neutral-500">{t.mutuals.length} mutual{t.mutuals.length === 1 ? "" : "s"}</span>}
        <span className={`rounded px-1.5 py-0.5 text-[11px] font-medium ${busy ? STATUS.new.cls : status.cls}`}>{label}</span>
        <span className="w-3 text-neutral-600">{open ? "▾" : "▸"}</span>
      </button>

      {open && (
        <div className="space-y-3 border-t border-neutral-900 bg-neutral-900/30 px-4 py-3">
          {t.note && <p className="text-xs text-neutral-400">Why: {t.note}</p>}
          {t.error && <p className="text-xs text-rose-400">{t.error}</p>}

          {t.mutuals.length > 0 ? (
            <ol className="space-y-1">
              {t.mutuals.map((m, i) => (
                <li key={m.provider_id} className="flex items-center gap-3 rounded-md px-2 py-2 hover:bg-neutral-900">
                  <span className="w-4 text-right text-xs tabular-nums text-neutral-600">{i + 1}</span>
                  <Avatar name={m.name} url={m.avatar_url} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 text-sm text-neutral-100">
                      {m.profile_url ? (
                        <a href={m.profile_url} target="_blank" rel="noreferrer" className="hover:underline">
                          {m.name}
                        </a>
                      ) : (
                        m.name
                      )}
                      {m.provider_id === t.asked_mutual_id && <span className="text-[11px] text-amber-300">asked</span>}
                    </div>
                    <div className="truncate text-xs text-neutral-500">{m.headline}</div>
                    <div className="text-xs text-neutral-400">
                      <Warmth score={m.closeness.score} /> {m.closeness.reason}
                    </div>
                  </div>
                  <button className={i === 0 && t.status === "has_mutuals" ? primary : ghost} onClick={() => props.onAsk(m)}>
                    Ask for intro
                  </button>
                </li>
              ))}
            </ol>
          ) : (
            t.status !== "new" && !busy && <p className="text-sm text-neutral-500">Nobody in your 1st-degree network is connected to them.</p>
          )}

          <div className="flex flex-wrap items-center gap-2 pt-1">
            {t.status === "asked" && (
              <>
                <button className={ghost} onClick={() => setStatus("introduced")}>Mark introduced</button>
                <button className={ghost} onClick={() => setStatus("declined")}>Mark declined</button>
              </>
            )}
            {(t.status === "declined" || t.status === "introduced") && (
              <button className={ghost} onClick={() => setStatus("has_mutuals")}>Reopen</button>
            )}
            <button className={ghost} disabled={busy} onClick={props.onLookup}>
              {t.looked_up_at ? "Look up again" : "Find mutuals"}
            </button>
            <a href={t.linkedin_url} target="_blank" rel="noreferrer" className="text-xs text-neutral-500 hover:text-neutral-300">
              Profile ↗
            </a>
            <button onClick={remove} className="ml-auto text-xs text-neutral-600 hover:text-rose-400">
              Remove
            </button>
          </div>
        </div>
      )}
    </li>
  );
}

function Warmth({ score }: { score: number }) {
  const cls = score >= 60 ? "bg-emerald-400" : score >= 30 ? "bg-amber-400" : score > 0 ? "bg-neutral-500" : "bg-neutral-700";
  return <span className={`mr-1 inline-block h-1.5 w-1.5 -translate-y-px rounded-full ${cls}`} title={`closeness ${Math.max(0, score)}/100`} />;
}

function Avatar({ name, url }: { name: string; url: string | null }) {
  if (url) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={url} alt="" className="h-8 w-8 shrink-0 rounded-full object-cover" />;
  }
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("");
  let h = 0;
  for (const c of name) h = (h * 31 + c.charCodeAt(0)) % 360;
  return (
    <span
      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold text-neutral-900"
      style={{ background: `hsl(${h} 45% 70%)` }}
    >
      {initials || "?"}
    </span>
  );
}

// ---------------------------------------------------------------------------

function AskModal(props: { target: Target; mutual: Mutual; mock: boolean; onClose: () => void; onDone: () => void }) {
  const { target, mutual } = props;
  const [text, setText] = useState("");
  const [source, setSource] = useState("");
  const [state, setState] = useState<"drafting" | "ready" | "sending" | "copied">("drafting");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    fetch("/api/draft", { method: "POST", ...json({ targetId: target.id, mutualId: mutual.provider_id }) })
      .then((r) => r.json())
      .then((d) => {
        if (!live) return;
        setText(d.text ?? "");
        setSource(d.source ?? "");
        setState("ready");
      })
      .catch(() => {
        setError("Could not draft. Write it yourself below.");
        setState("ready");
      });
    return () => {
      live = false;
    };
  }, [target.id, mutual.provider_id]);

  async function record(via: "linkedin" | "copy") {
    setError(null);
    setState("sending");
    const res = await fetch("/api/send", { method: "POST", ...json({ targetId: target.id, mutualId: mutual.provider_id, text, via }) });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(data.error ?? "Send failed");
      return setState("ready");
    }
    props.onDone();
  }

  async function copy() {
    await navigator.clipboard.writeText(text);
    setState("copied");
  }

  return (
    <div className="fixed inset-0 z-10 flex items-center justify-center bg-black/60 p-4" onClick={props.onClose}>
      <div className="w-full max-w-xl space-y-3 rounded-lg border border-neutral-800 bg-neutral-950 p-4" onClick={(e) => e.stopPropagation()}>
        <div>
          <h2 className="text-sm font-semibold text-neutral-100">
            Ask {mutual.name} to introduce you to {target.name}
          </h2>
          <p className="text-xs text-neutral-500">{mutual.closeness.reason}</p>
        </div>
        <textarea
          value={state === "drafting" ? "Drafting…" : text}
          disabled={state === "drafting"}
          onChange={(e) => setText(e.target.value)}
          rows={14}
          className="w-full rounded-md border border-neutral-800 bg-neutral-900 px-3 py-2 text-sm leading-relaxed outline-none focus:border-neutral-600"
        />
        {error && <p className="text-xs text-rose-400">{error}</p>}
        <div className="flex items-center gap-2">
          <button className={primary} disabled={(state !== "ready" && state !== "copied") || !text.trim()} onClick={() => record("linkedin")}>
            {state === "sending" ? "Sending…" : props.mock ? "Send (simulated)" : "Send on LinkedIn"}
          </button>
          <button className={ghost} disabled={state === "drafting" || !text.trim()} onClick={copy}>
            {state === "copied" ? "Copied" : "Copy"}
          </button>
          {state === "copied" && (
            <button className={ghost} onClick={() => record("copy")}>
              I sent it myself
            </button>
          )}
          <span className="ml-auto text-[11px] text-neutral-600">{source && `draft: ${source}`}</span>
          <button className="text-xs text-neutral-500 hover:text-neutral-300" onClick={props.onClose}>
            Cancel
          </button>
        </div>
        <p className="text-[11px] text-neutral-600">Nothing is sent until you click Send. Edit freely first.</p>
      </div>
    </div>
  );
}
