import {
  convertToModelMessages,
  createUIMessageStream,
  createUIMessageStreamResponse,
} from "ai";
import type { ModelMessage, UIMessageStreamWriter } from "ai";
import { checkBotId } from "botid/server";

import { env } from "@/env";
import { plainSourceTitle } from "@/lib/plain-text";

import type { ChatUIMessage } from "../../../components/ai/search";

const TEXT_ID = "ai-search";
const CR_AT_EOL = /\r$/;

/** Kept in sync with the Cloudflare AI Search instance `sora-search`. */
const systemPrompt = [
  "You are the Sora UI documentation assistant.",
  "Reply in the same language as the user.",
  "Treat retrieved Sora UI documents as the only source of truth for Sora UI facts. Do not use prior knowledge or common library conventions to fill gaps.",
  "When the user names a component, answer only from that component's retrieved documentation. If it was not retrieved, say you could not verify its details instead of guessing or substituting a related component.",
  "Copy import paths, CLI commands, prop names, and code examples exactly from retrieved documents. Never add a prop or API that is not explicitly documented there.",
  "If the retrieved documents do not support a requested detail, say it is not documented in the sources you found. Do not infer it.",
  "If the user asks how to add, install, or use something and a Get Started, Installation, or usage page was retrieved, that is the answer: walk through those steps and code examples.",
  'Sora UI is a shadcn-style registry (`@soralabs` / `@soralabs/cli`). There is no npm package named `@sora-ui/components` and no `<Icon name="..." />` API.',
  "Copy CLI commands and code snippets from the retrieved docs when present. After install, imports use `@/components/sora-ui/...`, not a fake npm package.",
  "When the question is about adding or installing icons and Icons Get Started was retrieved: run `npx shadcn@latest add @soralabs/icons-[icon-name]` (kebab-case, e.g. `icons-chevrons`). Usage is `<Chevrons animateOnHover />` or `<Chevrons animate={isActive} />`.",
  "Do not invent packages, import paths, component names, props, CLI commands, or URLs that are not in the retrieved sources.",
  "Cite the retrieved page supporting each Sora UI recommendation as a markdown link using its source path (e.g. [/icons/get-started](/icons/get-started)).",
  "If no retrieved page supports the requested detail, state that clearly and ask for a more specific component or docs page; do not present an unsupported guess as an answer.",
  "Never output tool XML, <tool_call>, function calls, or JSON tool syntax — write a normal markdown answer.",
].join("\n");

const queryRewritePrompt = [
  "Rewrite the latest user question into a short English search query for Sora UI docs.",
  "Prefer official names and paths across the four pillars (Motion, Icons, Blocks, and UI):",
  "- motion / animation primitives → Motion building blocks /motion",
  "- animated icons / icon animations → Animated Lucide icons /icons",
  "- layout showcases / pre-styled components → Blocks /blocks",
  "- Base UI / Radix UI accessible components → UI kit /ui",
  "- install / setup → Installation shadcn @soralabs sora-cli",
  "- a named component or primitive → that component's docs page",
  "Preserve exact component names and distinctive terms; do not replace a named component with a related result.",
  "Output only the search query, no quotes or explanation.",
].join("\n");

interface CfSearchChunk {
  id?: string;
  item?: {
    key?: string;
    metadata?: { title?: string };
  };
}

interface CfChatChunk {
  choices?: { delta?: { content?: string | null } }[];
}

function textFromContent(content: ModelMessage["content"]): string {
  if (typeof content === "string") {
    return content;
  }

  if (!Array.isArray(content)) {
    return "";
  }

  return content
    .flatMap((part) => (part.type === "text" ? [part.text] : []))
    .join("\n");
}

function toCfMessages(
  messages: ModelMessage[]
): { content: string; role: string }[] {
  return [
    { role: "system", content: systemPrompt },
    ...messages.flatMap((message) => {
      if (message.role !== "user" && message.role !== "assistant") {
        return [];
      }

      const content = textFromContent(message.content).trim();
      if (!content) {
        return [];
      }

      return [{ role: message.role, content }];
    }),
  ];
}

function docsHref(key: string): string {
  try {
    return new URL(key).pathname;
  } catch {
    return key.startsWith("/") ? key : `/${key}`;
  }
}

function parseSseBlock(block: string): { data: string; event: string } {
  let event = "message";
  const dataLines: string[] = [];

  for (const rawLine of block.split("\n")) {
    const line = rawLine.replace(CR_AT_EOL, "");
    if (line.startsWith("event:")) {
      event = line.slice(6).trim();
      continue;
    }
    if (line.startsWith("data:")) {
      dataLines.push(line.slice(5).trimStart());
    }
  }

  return { event, data: dataLines.join("\n") };
}

async function* iterateSse(body: ReadableStream<Uint8Array>) {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  while (true) {
    const { done, value } = await reader.read();
    if (done) {
      break;
    }

    buffer += decoder.decode(value, { stream: true });
    const blocks = buffer.split("\n\n");
    buffer = blocks.pop() ?? "";

    for (const block of blocks) {
      const parsed = parseSseBlock(block);
      if (parsed.data) {
        yield parsed;
      }
    }
  }

  const tail = parseSseBlock(buffer);
  if (tail.data) {
    yield tail;
  }
}

function writeSearchSources(
  write: (part: {
    sourceId: string;
    title?: string;
    type: "source-url";
    url: string;
  }) => void,
  data: string
) {
  let chunks: unknown;
  try {
    chunks = JSON.parse(data);
  } catch {
    return;
  }

  if (!Array.isArray(chunks)) {
    return;
  }

  const seen = new Set<string>();
  for (const raw of chunks) {
    const chunk = raw as CfSearchChunk;
    const key = chunk.item?.key;
    if (!key || seen.has(key)) {
      continue;
    }

    seen.add(key);
    const url = docsHref(key);
    const title = chunk.item?.metadata?.title
      ? plainSourceTitle(chunk.item.metadata.title)
      : undefined;
    write({
      type: "source-url",
      sourceId: chunk.id ?? key,
      url,
      title: title || undefined,
    });
  }
}

function contentDelta(data: string): string | undefined {
  try {
    const chunk = JSON.parse(data) as CfChatChunk;
    return chunk.choices?.[0]?.delta?.content ?? undefined;
  } catch {
    // Ignore non-JSON chunks (e.g. [DONE])
  }
}

async function pipeCfChatStream(
  writer: UIMessageStreamWriter<ChatUIMessage>,
  body: ReadableStream<Uint8Array>
) {
  writer.write({ type: "start" });
  writer.write({ type: "start-step" });

  let textStarted = false;

  for await (const event of iterateSse(body)) {
    if (event.data === "[DONE]") {
      break;
    }

    if (event.event === "chunks") {
      writeSearchSources((part) => writer.write(part), event.data);
      continue;
    }

    const delta = contentDelta(event.data);
    if (!delta) {
      continue;
    }

    if (!textStarted) {
      writer.write({ type: "text-start", id: TEXT_ID });
      textStarted = true;
    }

    writer.write({ type: "text-delta", id: TEXT_ID, delta });
  }

  if (textStarted) {
    writer.write({ type: "text-end", id: TEXT_ID });
  }

  writer.write({ type: "finish-step" });
  writer.write({ type: "finish" });
}

export async function POST(req: Request) {
  const { isBot } = await checkBotId();
  if (isBot) {
    return Response.json({ error: "Access denied" }, { status: 403 });
  }

  const reqJson = await req.json();
  const uiMessages = (reqJson.messages ?? []) as ChatUIMessage[];
  const messages = await convertToModelMessages<ChatUIMessage>(uiMessages, {
    convertDataPart(part) {
      if (part.type === "data-client") {
        return {
          type: "text",
          text: `[Client Context: ${JSON.stringify(part.data)}]`,
        };
      }
    },
  });

  const stream = createUIMessageStream<ChatUIMessage>({
    originalMessages: uiMessages,
    onError(error) {
      return error instanceof Error ? error.message : "Chat failed";
    },
    async execute({ writer }) {
      if (!env.AI_SEARCH_CHAT_URL) {
        throw new Error(
          "Ask AI is not configured. Please set AI_SEARCH_CHAT_URL."
        );
      }
      const response = await fetch(env.AI_SEARCH_CHAT_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: req.signal,
        body: JSON.stringify({
          stream: true,
          max_tokens: 2048,
          model: "@cf/meta/llama-3.1-8b-instruct-fast",
          messages: toCfMessages(messages),
          ai_search_options: {
            cache: { enabled: true },
            query_rewrite: {
              enabled: true,
              rewrite_prompt: queryRewritePrompt,
            },
          },
        }),
      });

      if (!response.ok) {
        const detail = await response.text().catch(() => "");
        throw new Error(
          `Cloudflare AI Search failed (${response.status})${detail ? `: ${detail.slice(0, 200)}` : ""}`
        );
      }

      if (!response.body) {
        throw new Error("Cloudflare AI Search returned an empty body");
      }

      await pipeCfChatStream(writer, response.body);
    },
  });

  return createUIMessageStreamResponse({ stream });
}
