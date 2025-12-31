"use client";

import { FormEvent, useMemo, useRef, useState } from "react";

type AgentMessage = {
  id: string;
  role: "user" | "assistant" | "system";
  content: string;
  plan?: string[];
  followUps?: string[];
  createdAt: number;
};

const defaultObjective =
  "You are an AI agent that can research, plan, and synthesize insights for the user. Prioritize clarity, verification, and actionable next steps.";

const starterMessage: AgentMessage = {
  id: crypto.randomUUID(),
  role: "assistant",
  content:
    "Hi! I'm your autonomous teammate. Describe a goal or drop a task, and I will plan the steps, reason about trade–offs, and execute it with you.",
  createdAt: Date.now(),
  plan: [
    "Clarify the user's desired outcome",
    "Draft a concise plan of attack",
    "Work through the plan while exposing reasoning",
  ],
  followUps: [
    "Share context or constraints I should factor in",
    "Ask me to brainstorm alternatives or experiments",
  ],
};

export default function Home() {
  const [objective, setObjective] = useState(defaultObjective);
  const [tone, setTone] = useState("Operator");
  const [messages, setMessages] = useState<AgentMessage[]>([starterMessage]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const chatRef = useRef<HTMLDivElement>(null);

  const sortedMessages = useMemo(
    () => [...messages].sort((a, b) => a.createdAt - b.createdAt),
    [messages],
  );

  const scrollIntoView = () => {
    requestAnimationFrame(() => {
      chatRef.current?.scrollTo({
        top: chatRef.current.scrollHeight,
        behavior: "smooth",
      });
    });
  };

  const handleSubmit = async (evt: FormEvent<HTMLFormElement>) => {
    evt.preventDefault();
    if (!input.trim() || busy) return;
    setBusy(true);
    setError("");

    const userMessage: AgentMessage = {
      id: crypto.randomUUID(),
      role: "user",
      content: input.trim(),
      createdAt: Date.now(),
    };

    setMessages((prev) => [...prev, userMessage]);
    setInput("");
    scrollIntoView();

    try {
      const res = await fetch("/api/agent", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          objective,
          tone,
          history: [...sortedMessages, userMessage].map(
            ({ role, content, plan, followUps }) => ({
              role,
              content,
              plan,
              followUps,
            }),
          ),
        }),
      });

      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error ?? "Agent request failed");
      }

      const payload = (await res.json()) as {
        reply: string;
        plan?: string[];
        followUps?: string[];
      };

      const assistantMessage: AgentMessage = {
        id: crypto.randomUUID(),
        role: "assistant",
        content: payload.reply,
        plan: payload.plan?.length ? payload.plan : undefined,
        followUps: payload.followUps?.length ? payload.followUps : undefined,
        createdAt: Date.now(),
      };

      setMessages((prev) => [...prev, assistantMessage]);
    } catch (err) {
      console.error(err);
      setError(
        err instanceof Error
          ? err.message
          : "Unable to reach the agent right now.",
      );
    } finally {
      setBusy(false);
      scrollIntoView();
    }
  };

  return (
    <div className="flex min-h-screen w-full flex-col bg-slate-950 text-slate-100">
      <header className="border-b border-white/10 bg-slate-900/80 backdrop-blur">
        <div className="mx-auto flex w-full max-w-5xl flex-col gap-4 px-6 py-6 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-sm uppercase tracking-[0.25em] text-amber-300">
              Agentic Console
            </p>
            <h1 className="text-3xl font-bold">Adaptive AI Operator</h1>
            <p className="mt-2 max-w-xl text-sm text-slate-300">
              Configure an autonomous agent, feed it goals, and inspect its
              reasoning as it works through the queue.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <select
              className="rounded-lg border border-white/10 bg-slate-800 px-3 py-2 text-sm outline-none transition focus:border-amber-300 focus:ring-1 focus:ring-amber-300"
              value={tone}
              onChange={(event) => setTone(event.target.value)}
            >
              <option value="Operator">Operator</option>
              <option value="Strategist">Strategist</option>
              <option value="Researcher">Researcher</option>
              <option value="Product Manager">Product Manager</option>
            </select>
            <button
              type="button"
              className="rounded-lg border border-amber-300/50 bg-amber-300/10 px-3 py-2 text-sm font-medium text-amber-200 transition hover:bg-amber-300/20"
              onClick={() => {
                setMessages([starterMessage]);
                setError("");
              }}
            >
              Reset Session
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-6 px-6 py-8 pb-24">
        <section className="grid gap-6 lg:grid-cols-[1.15fr_0.85fr]">
          <div className="flex flex-col gap-4 rounded-2xl border border-white/10 bg-slate-900/80 p-6 shadow-xl shadow-black/40">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold text-amber-200">
                Mission Feed
              </h2>
              {busy && (
                <span className="flex items-center gap-2 text-xs text-slate-300">
                  <span className="h-2 w-2 animate-ping rounded-full bg-amber-300" />
                  Agent thinking
                </span>
              )}
            </div>
            <div
              ref={chatRef}
              className="scrollbar-thin flex h-[420px] flex-col gap-4 overflow-y-auto rounded-xl border border-white/5 bg-slate-950/60 p-4"
            >
              {sortedMessages.map((message) => (
                <article
                  key={message.id}
                  className="flex flex-col gap-2 rounded-xl border border-white/5 bg-slate-900/70 p-4 shadow-sm shadow-black/30"
                >
                  <header className="flex items-center justify-between text-xs uppercase tracking-[0.2em] text-slate-400">
                    <span>{message.role === "assistant" ? "Agent" : "User"}</span>
                    <time>
                      {new Date(message.createdAt).toLocaleTimeString([], {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </time>
                  </header>
                  <p className="whitespace-pre-wrap text-sm leading-6 text-slate-100">
                    {message.content}
                  </p>
                  {message.plan && (
                    <div className="rounded-lg border border-amber-200/30 bg-amber-200/5 p-3">
                      <p className="text-xs font-semibold uppercase tracking-[0.2em] text-amber-200">
                        Plan
                      </p>
                      <ul className="mt-2 space-y-2">
                        {message.plan.map((item, index) => (
                          <li key={index} className="flex gap-2 text-sm text-amber-50">
                            <span className="mt-0.5 h-2 w-2 flex-none rounded-full bg-amber-300" />
                            <span>{item}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {message.followUps && (
                    <div className="rounded-lg border border-sky-200/30 bg-sky-200/5 p-3">
                      <p className="text-xs font-semibold uppercase tracking-[0.2em] text-sky-200">
                        Suggested Next
                      </p>
                      <ul className="mt-2 space-y-1">
                        {message.followUps.map((item, index) => (
                          <li key={index} className="text-sm text-sky-50">
                            {item}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </article>
              ))}
            </div>
            <form className="flex flex-col gap-3" onSubmit={handleSubmit}>
              <textarea
                value={input}
                onChange={(event) => setInput(event.target.value)}
                placeholder="Ask the agent to reason through a problem, run an analysis, or generate a plan…"
                className="h-24 w-full resize-none rounded-xl border border-white/10 bg-slate-950/80 px-4 py-3 text-sm text-slate-100 outline-none transition focus:border-amber-300 focus:ring-1 focus:ring-amber-300"
              />
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="submit"
                  disabled={busy}
                  className="inline-flex items-center justify-center rounded-xl bg-amber-300 px-5 py-2 text-sm font-semibold text-slate-900 transition hover:bg-amber-200 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {busy ? "Thinking…" : "Deploy task"}
                </button>
                {error && (
                  <p className="text-sm font-medium text-rose-300">
                    {error}
                  </p>
                )}
              </div>
            </form>
          </div>
          <aside className="flex flex-col gap-4 rounded-2xl border border-white/10 bg-slate-900/80 p-6 shadow-xl shadow-black/40">
            <h2 className="text-lg font-semibold text-slate-200">
              Agent Briefing
            </h2>
            <label className="flex flex-col gap-2 text-sm">
              <span className="uppercase tracking-[0.2em] text-slate-400">
                Objective
              </span>
              <textarea
                value={objective}
                onChange={(event) => setObjective(event.target.value)}
                className="min-h-[160px] rounded-xl border border-white/10 bg-slate-950/60 px-4 py-3 text-sm text-slate-100 outline-none transition focus:border-amber-300 focus:ring-1 focus:ring-amber-300"
              />
            </label>
            <div className="rounded-xl border border-white/10 bg-slate-950/40 p-4 text-sm leading-6 text-slate-200">
              <p className="text-xs uppercase tracking-[0.3em] text-slate-400">
                Hints
              </p>
              <ul className="mt-3 space-y-2 text-sm text-slate-200">
                <li>Define success criteria to guide the agent plan.</li>
                <li>Switch the tone to adjust depth, pace, and assertiveness.</li>
                <li>
                  The agent surfaces reasoning artifacts (plan + follow-ups) with
                  every response.
                </li>
              </ul>
            </div>
          </aside>
        </section>
      </main>

      <footer className="border-t border-white/10 bg-slate-900/70">
        <div className="mx-auto flex w-full max-w-5xl flex-wrap items-center justify-between gap-2 px-6 py-4 text-xs text-slate-400">
          <p>
            Latest agent capable of research, synthesis, and planning. Provide an
            OpenAI API key to activate full reasoning.
          </p>
          <p className="font-semibold text-amber-200">
            Built for deployment on Vercel · agentic-e297db36
          </p>
        </div>
      </footer>
    </div>
  );
}
