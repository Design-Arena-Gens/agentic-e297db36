import { NextResponse } from "next/server";
import OpenAI from "openai";

type HistoryEntry = {
  role: "user" | "assistant" | "system";
  content: string;
  plan?: string[];
  followUps?: string[];
};

type AgentPayload = {
  objective?: string;
  tone?: string;
  history?: HistoryEntry[];
};

const agentClient =
  process.env.OPENAI_API_KEY != null && process.env.OPENAI_API_KEY !== ""
    ? new OpenAI({
        apiKey: process.env.OPENAI_API_KEY,
      })
    : null;

const FALLBACK_ACTIONS = [
  "Clarify expected deliverables and constraints",
  "Map the problem into sub-steps that can be verified",
  "Execute each step methodically while documenting rationale",
];

function fallbackReply(entry: HistoryEntry | undefined, objective: string) {
  const userContent = entry?.content.trim() ?? "No user prompt received yet.";
  const plan = [
    ...FALLBACK_ACTIONS,
    "Summarise progress and highlight residual risks or assumptions",
  ];
  const followUps = [
    "Provide an OpenAI API key to unlock full autonomous reasoning.",
    "Share data sources or constraints that influence the next iteration.",
  ];
  const reply =
    `Operating in offline heuristic mode.\n\n` +
    `**Objective**\n${objective}\n\n` +
    `**Current Focus**\n${userContent}\n\n` +
    `I'll begin by aligning on the constraints, then decompose the task into verifiable steps.` +
    ` Once tools are available, I can deepen the analysis.`;

  return { reply, plan, followUps };
}

const MODEL = process.env.OPENAI_MODEL ?? "gpt-4o-mini";

export async function POST(request: Request) {
  const { objective, tone, history }: AgentPayload = await request.json();

  if (!history || history.length === 0) {
    return NextResponse.json(
      {
        error: "History is required for the agent to respond.",
      },
      { status: 400 },
    );
  }

  const lastUser = [...history]
    .reverse()
    .find((item) => item.role === "user");

  if (!agentClient) {
    return NextResponse.json(
      fallbackReply(
        lastUser,
        objective ??
          "Act as an agentic teammate who proposes plans, tests hypotheses, and communicates transparently.",
      ),
    );
  }

  try {
    const systemTone = tone ?? "Operator";
    const systemPrompt = [
      "You are an autonomous execution agent embedded inside a collaborative console.",
      "For every exchange you MUST return JSON with keys `reply`, `plan`, and `followUps`.",
      "The `plan` array should hold 2-5 concrete, verifiable steps the user could audit.",
      "The `followUps` array should contain proactive suggestions or clarifying questions.",
      "Adopt the tone set by the user. Be explicit about assumptions, mitigation steps, and risks.",
      "Avoid emojis and markdown tables. Use concise markdown paragraphs and bullet lists when needed.",
    ].join(" ");

    const formattedHistory = history.slice(-12).map((item) => {
      const annotations: string[] = [];
      if (item.plan?.length) {
        annotations.push(
          `Plan: ${item.plan.map((step, idx) => `${idx + 1}. ${step}`).join(" ")}`,
        );
      }
      if (item.followUps?.length) {
        annotations.push(`FollowUps: ${item.followUps.join(" | ")}`);
      }
      const content =
        annotations.length > 0
          ? `${item.content}\n\n${annotations.join("\n")}`
          : item.content;
      return {
        role: item.role,
        content,
      };
    });

    const completion = await agentClient.chat.completions.create({
      model: MODEL,
      temperature: 0.4,
      messages: [
        {
          role: "system",
          content: systemPrompt,
        },
        {
          role: "system",
          content: `Agent brief: ${objective ?? "No explicit objective supplied."}`,
        },
        {
          role: "system",
          content: `Persona: ${systemTone}`,
        },
        ...formattedHistory,
      ],
      response_format: { type: "json_object" },
    });

    const raw = completion.choices[0]?.message?.content ?? "";
    const parsed = JSON.parse(raw) as {
      reply?: string;
      plan?: unknown;
      followUps?: unknown;
    };

    const reply =
      typeof parsed.reply === "string" && parsed.reply.trim().length > 0
        ? parsed.reply.trim()
        : "No reply generated.";
    const plan = Array.isArray(parsed.plan)
      ? parsed.plan
          .map((item) => (typeof item === "string" ? item.trim() : ""))
          .filter(Boolean)
      : undefined;
    const followUps = Array.isArray(parsed.followUps)
      ? parsed.followUps
          .map((item) => (typeof item === "string" ? item.trim() : ""))
          .filter(Boolean)
      : undefined;

    return NextResponse.json({
      reply,
      plan,
      followUps,
    });
  } catch (error) {
    console.error("Agent error", error);
    return NextResponse.json(
      {
        error: "Agent failed to produce a response. Check server logs.",
      },
      { status: 500 },
    );
  }
}
