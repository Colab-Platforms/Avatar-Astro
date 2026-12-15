import { forwardRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Flower2, User } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { GuruMessage } from "./types";
import GuruFeedback from "./GuruFeedback";

/** Turns **bold** into <strong> (used for the short section headings); everything else stays plain text. */
function Inline({ text }: { text: string }) {
  return (
    <>
      {text.split(/(\*\*[^*]+\*\*)/g).map((part, i) =>
        /^\*\*[^*]+\*\*$/.test(part) ? <strong key={i}>{part.slice(2, -2)}</strong> : <span key={i}>{part}</span>,
      )}
    </>
  );
}

/** Renders paragraphs (blank-line separated) and "- " bullet lists as real elements. */
function MessageText({ text }: { text: string }) {
  const blocks = text.split(/\n{2,}/).filter((b) => b.trim());
  return (
    <div className="space-y-2.5 break-words">
      {blocks.map((block, i) => {
        const lines = block.split("\n").filter((l) => l.trim());
        if (lines.length > 0 && lines.every((l) => /^\s*[-•*]\s+/.test(l))) {
          return (
            <ul key={i} className="list-disc space-y-1 pl-5">
              {lines.map((l, j) => <li key={j}><Inline text={l.replace(/^\s*[-•*]\s+/, "")} /></li>)}
            </ul>
          );
        }
        return <p key={i} className="whitespace-pre-line"><Inline text={block} /></p>;
      })}
    </div>
  );
}

const textOf = (m: GuruMessage): string => (typeof m.content === "string" ? m.content : m.content?.message || m.content?.guidance || "…");

/** A guide reply is written as short lines; each line becomes its own chat bubble, like a person texting. */
export const bubblesOf = (m: GuruMessage): string[] => {
  const text = textOf(m);
  if (m.role === "user" || m.error) return [text];
  const lines = text.split(/\n+/).map((l) => l.trim()).filter(Boolean);
  // A bulleted list stays together in one bubble.
  return lines.length > 1 && !lines.some((l) => /^[-•*]\s+/.test(l)) ? lines : [text];
};

interface GuruConversationProps {
  messages: GuruMessage[];
  loading: boolean;
  /** Name of the assigned guidance profile, shown in the typing indicator. */
  guruName?: string;
  onRetry?: (text: string) => void;
}

/**
 * The live conversation, rendered full-width in the center content column
 * (same place the welcome/cards/timeline live) — this is the ChatGPT/Claude
 * pattern: welcome screen OR conversation, never both, never split across
 * columns.
 */
const GuruConversation = forwardRef<HTMLDivElement, GuruConversationProps>(
  ({ messages, loading, guruName, onRetry }, bottomRef) => {
    const { t } = useTranslation();
    return (
    <div className="flex w-full flex-col gap-5 py-2">
      <AnimatePresence initial={false}>
        {messages.map((msg, i) => (
          <motion.div
            key={i}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25 }}
            className={`flex items-start gap-3 ${msg.role === "user" ? "flex-row-reverse" : ""}`}
          >
            <div
              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-base ${
                msg.role === "user"
                  ? "bg-card ring-1 ring-primary/25"
                  : "bg-gradient-to-br from-[#54202e]/40 to-[#54202e]/15 ring-1 ring-[#54202e]/30"
              }`}
            >
              {msg.role === "user" ? <User className="h-4 w-4 text-[#54202e]" aria-hidden="true" /> : <Flower2 className="h-4 w-4 text-[#54202e]" aria-hidden="true" />}
            </div>
            <div className={`flex min-w-0 flex-1 flex-col gap-2 ${msg.role === "user" ? "items-end" : "items-start"}`}>
              {bubblesOf(msg).map((line, j) => (
                <motion.div
                  key={j}
                  // Only the newest reply appears line by line; earlier ones (and a restored chat) show at once.
                  initial={i === messages.length - 1 ? { opacity: 0, y: 6 } : false}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.25, delay: j * 0.6 }}
                  className="flex max-w-[85%]"
                >
                <div
                  className={`rounded-2xl px-4 py-3 text-[15px] leading-relaxed ${
                    msg.role === "user"
                      ? "rounded-tr-sm bg-gradient-to-br from-[#54202e] to-[#54202e] text-[#FCEAE1]"
                      : "rounded-tl-sm border border-primary/15 bg-[#FFF8F3] text-[#45232a] shadow-[0_2px_16px_rgba(84,32,46,0.12)] [&_a]:text-[#54202e] [&_a]:underline [&_strong]:font-semibold [&_strong]:text-[#45232a] [&_em]:text-[#45232a] [&_blockquote]:border-l-2 [&_blockquote]:border-[#B96F58] [&_blockquote]:pl-3"
                  }`}
                >
                  <MessageText text={line} />
                  {j === bubblesOf(msg).length - 1 && msg.error && msg.retryText && onRetry && (
                    <button
                      type="button"
                      onClick={() => onRetry(msg.retryText as string)}
                      className="mt-2 rounded-full border border-[#FF9D4D]/40 px-3 py-1 text-sm text-[#FF9D4D] hover:bg-[#FF9D4D]/10"
                    >
                      {t("common.retry")}
                    </button>
                  )}
                </div>
                </motion.div>
              ))}
              {msg.role === "guru" && typeof msg.content !== "string" && msg.content.basis && (
                <GuruFeedback keys={msg.content.basis.keys ?? []} question={messages[i - 1]?.role === "user" ? textOf(messages[i - 1]) : ""} reply={textOf(msg)} />
              )}
            </div>
          </motion.div>
        ))}
      </AnimatePresence>

      {loading && (
        <div className="flex items-start gap-3" role="status" aria-live="polite" data-testid="guru-typing">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#54202e]/40 to-[#54202e]/15 text-base ring-1 ring-[#54202e]/30">
            <Flower2 className="h-4 w-4 text-[#54202e]" aria-hidden="true" />
          </div>
          <div className="flex items-center gap-1.5 rounded-2xl rounded-tl-sm border border-primary/15 bg-[#FFF8F3] px-4 py-3.5">
            <span className="mr-1 text-xs italic text-[#805B58]">{guruName ? t("guru.chat.typingNamed", { name: guruName }) : t("guru.chat.typing")}</span>
            {[0, 1, 2].map((d) => (
              <motion.span
                key={d}
                className="h-1.5 w-1.5 rounded-full bg-[#54202e]"
                animate={{ opacity: [0.3, 1, 0.3], y: [0, -3, 0] }}
                transition={{ duration: 0.9, repeat: Infinity, delay: d * 0.15 }}
              />
            ))}
          </div>
        </div>
      )}

      <div ref={bottomRef} />
    </div>
    );
  },
);

GuruConversation.displayName = "GuruConversation";

export default GuruConversation;
