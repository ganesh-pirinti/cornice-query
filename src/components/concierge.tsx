"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { sendEnquiry } from "@/lib/actions/enquiry";
import { WHATSAPP_CHANNEL } from "@/lib/constants";

type Msg = { role: "user" | "assistant"; content: string };

const SUGGESTIONS = [
  "What is CQ?",
  "How do I get the code for a build?",
  "Can CQ build a website for me?",
];

const PROJECT_OPTIONS: { value: string; label: string }[] = [
  { value: "website", label: "Website" },
  { value: "landing-page", label: "Landing page" },
  { value: "portfolio", label: "Portfolio" },
  { value: "web-app", label: "Web app" },
  { value: "animation", label: "Animation / motion" },
  { value: "call-automation", label: "Call automation" },
  { value: "other", label: "Something else" },
];

function WhatsAppLink() {
  return (
    <a className="wa-btn" href={WHATSAPP_CHANNEL} target="_blank" rel="noopener noreferrer">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
        <path d="M20.5 11.6a8.5 8.5 0 0 1-12.6 7.5L3.5 20.5l1.4-4.3A8.5 8.5 0 1 1 20.5 11.6z" />
      </svg>
      WhatsApp channel
    </a>
  );
}

/** Render an assistant answer, turning any URL into a link (WhatsApp URL gets a friendly label). */
function Answer({ text }: { text: string }) {
  if (!text) return <span>Thinking…</span>;
  const parts = text.split(/(https?:\/\/[^\s]+)/g);
  return (
    <span style={{ whiteSpace: "pre-wrap" }}>
      {parts.map((p, i) =>
        /^https?:\/\//.test(p) ? (
          <a key={i} className="ai-link" href={p} target="_blank" rel="noopener noreferrer">
            {p === WHATSAPP_CHANNEL ? "CQ WhatsApp channel" : p}
          </a>
        ) : (
          <span key={i}>{p}</span>
        ),
      )}
    </span>
  );
}

function Chat() {
  const [messages, setMessages] = useState<Msg[]>([]);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [gate, setGate] = useState(false);
  const logRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const el = logRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages]);

  useEffect(() => {
    const focus = () => inputRef.current?.focus();
    window.addEventListener("cq-focus-chat", focus);
    return () => window.removeEventListener("cq-focus-chat", focus);
  }, []);

  async function ask(question: string) {
    const q = question.trim();
    if (!q || busy) return;
    setGate(false);
    setDraft("");
    const history: Msg[] = [...messages, { role: "user", content: q }];
    setMessages([...history, { role: "assistant", content: "" }]);
    setBusy(true);
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: history.slice(-15) }),
      });
      if (res.status === 401) {
        setMessages((m) => m.slice(0, -2));
        setDraft(q);
        setGate(true);
        return;
      }
      if (!res.ok || !res.body) {
        throw new Error(res.status === 503 ? "off" : "net");
      }
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let text = "";
      let errored = false;
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        const chunk = decoder.decode(value, { stream: true });
        if (!text && chunk.startsWith("\u0000ERROR")) {
          errored = true;
          break;
        }
        text += chunk;
        setMessages((m) => {
          const next = m.slice();
          next[next.length - 1] = { role: "assistant", content: text };
          return next;
        });
      }
      if (errored) throw new Error("net");
    } catch (err) {
      const off = err instanceof Error && err.message === "off";
      setMessages((m) => {
        const next = m.slice();
        next[next.length - 1] = {
          role: "assistant",
          content: off
            ? "The assistant is not switched on yet. For anything about a project, use the form or the CQ WhatsApp channel."
            : "Something went wrong. Please try again, or reach CQ on the WhatsApp channel.",
        };
        return next;
      });
    } finally {
      setBusy(false);
      inputRef.current?.focus();
    }
  }

  return (
    <div className="cc-body">
      <div className="ai-log" ref={logRef} aria-live="polite">
        <div className="msg bot">
          <span className="lbl">CQ assistant</span>
          <span>Hi, I am the CQ assistant. Ask me about a build, how to get its code, or how to start a custom project.</span>
        </div>
        {messages.map((m, i) =>
          m.role === "user" ? (
            <div className="msg me" key={i}>
              <span>{m.content}</span>
            </div>
          ) : (
            <div className="msg bot" key={i}>
              <span className="lbl">AI answer</span>
              <Answer text={m.content} />
            </div>
          ),
        )}
      </div>
      {messages.length === 0 && (
        <div className="sugg">
          {SUGGESTIONS.map((s) => (
            <button type="button" key={s} onClick={() => ask(s)}>
              {s}
            </button>
          ))}
        </div>
      )}
      {gate && (
        <div className="cc-gate">
          <span>Log in to ask CQ AI — your questions are saved for CQ.</span>
          <a className="btn sm gold" href="/login?next=%2F">Log in</a>
        </div>
      )}
      <form
        className="ai-f"
        onSubmit={(e) => {
          e.preventDefault();
          ask(draft);
        }}
      >
        <label className="sr" htmlFor="cc-chat-in">
          Message the CQ assistant
        </label>
        <input
          id="cc-chat-in"
          ref={inputRef}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          autoComplete="off"
          maxLength={600}
          placeholder="Ask about a build, the code or a project"
        />
        <button type="submit" disabled={busy || !draft.trim()} aria-label="Send">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <path d="M5 12h14M13 6l6 6-6 6" />
          </svg>
        </button>
      </form>
      <p className="ai-note" style={{ padding: "0 24px 4px", color: "var(--mute)", fontSize: 12.5 }}>
        Answers are written by AI and can be wrong.
      </p>
    </div>
  );
}

function ProjectForm() {
  const [state, action, pending] = useActionState(sendEnquiry, undefined);
  const bad = (f: string) => state?.fields?.[f];
  return (
    <form className="cc-body" action={action}>
      <div className="pf">
        {state?.message && <p className={`note ${state.ok ? "ok" : "bad"}`}>{state.message}</p>}
        {state?.gate && (
          <a className="btn sm gold" href="/login?next=%2F" style={{ justifySelf: "start" }}>
            Log in to continue
          </a>
        )}
        <div className="row2">
          <label className="fld">
            <span>Your name</span>
            <input name="name" required maxLength={120} autoComplete="name" />
            {bad("name") && <em>{bad("name")}</em>}
          </label>
          <label className="fld">
            <span>Email</span>
            <input name="email" type="email" required maxLength={254} autoComplete="email" />
            {bad("email") && <em>{bad("email")}</em>}
          </label>
        </div>
        <div className="row2">
          <label className="fld">
            <span>Phone (optional)</span>
            <input name="phone" maxLength={40} autoComplete="tel" />
          </label>
          <label className="fld">
            <span>What do you need?</span>
            <select name="projectType" defaultValue="website">
              {PROJECT_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </label>
        </div>
        <label className="fld">
          <span>Tell CQ about it</span>
          <textarea name="message" required minLength={10} maxLength={2000} placeholder="A sentence or two on what you have in mind." />
          {bad("message") && <em>{bad("message")}</em>}
        </label>
        {/* Honeypot: real people leave this empty. */}
        <div className="hp" aria-hidden="true">
          <label>
            Website
            <input name="website" tabIndex={-1} autoComplete="off" />
          </label>
        </div>
        <button className="btn gold" type="submit" disabled={pending}>
          {pending ? "Sending…" : "Send to CQ"}
        </button>
      </div>
    </form>
  );
}

export default function Concierge() {
  const [tab, setTab] = useState<"ask" | "project">("ask");

  useEffect(() => {
    const toAsk = () => setTab("ask");
    window.addEventListener("cq-open-ask", toAsk);
    return () => window.removeEventListener("cq-open-ask", toAsk);
  }, []);

  return (
    <div className="cc fade" id="concierge">
      <div className="cc-h">
        <span className="orb breathe" aria-hidden="true" />
        <div>
          <b>CQ CONCIERGE</b>
          <small>
            <i aria-hidden="true" />
            Ask a question or start a project
          </small>
        </div>
      </div>
      <div className="tabs" role="tablist" aria-label="Concierge">
        <button type="button" role="tab" aria-selected={tab === "ask"} onClick={() => setTab("ask")}>
          Ask CQ AI
        </button>
        <button type="button" role="tab" aria-selected={tab === "project"} onClick={() => setTab("project")}>
          Start a project
        </button>
      </div>
      {tab === "ask" ? <Chat /> : <ProjectForm />}
      <div className="cc-foot">
        <span>Prefer to chat? CQ is on WhatsApp.</span>
        <WhatsAppLink />
      </div>
    </div>
  );
}
