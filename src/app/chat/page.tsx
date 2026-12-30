"use client";

import {useAvailability,PlanningOptions} from "@/components/availability";
import { useState, useRef, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Loader2,
  Send,
  Sparkles,
  Bot,
  User,
  Globe,
  Shield,
  Utensils,
  Wallet,
  Compass,
  Crown,
  MessageCircle,
} from "lucide-react";
import Link from "next/link";

interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

interface MayaStatus {
  isPro: boolean;
  used: number;
  limit: number | null;
  remaining: number | null;
}

const QUICK_PROMPTS = [
  { icon: Globe, label: "Is Japan realistic in July?" },
  { icon: Shield, label: "What could go wrong in Thailand?" },
  { icon: Utensils, label: "Make my Italy plan less touristy" },
  { icon: Wallet, label: "Make Europe cheaper" },
];

function formatMessage(text: string) {
  const lines = text.split("\n");
  const elements: React.ReactNode[] = [];

  lines.forEach((line, i) => {
    const parts = line.split(/(\*\*[^*]+\*\*)/g);
    const processed = parts.map((part, j) => {
      if (part.startsWith("**") && part.endsWith("**")) {
        return (
          <strong key={j} className="font-semibold">
            {part.slice(2, -2)}
          </strong>
        );
      }
      return part;
    });

    if (line.startsWith("- ") || line.startsWith("• ")) {
      elements.push(
        <div key={i} className="flex gap-2 ml-1">
          <span className="text-primary/70 shrink-0">•</span>
          <span>
            {processed
              .slice(0)
              .map((p) => (typeof p === "string" ? p.replace(/^[-•]\s/, "") : p))}
          </span>
        </div>
      );
    } else if (line.trim() === "") {
      elements.push(<div key={i} className="h-2" />);
    } else {
      elements.push(<p key={i}>{processed}</p>);
    }
  });

  return elements;
}

export default function ChatPage() {
  return useAvailability().photo ? <AvailablePage/> : <PlanningOptions feature="Travel chat"/>;
}
function AvailablePage() {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      role: "assistant",
      content:
        "Hey! I'm Maya, your trip reality-check assistant. Ask me whether a trip is realistic, what could go wrong, how to make it cheaper or easier, what to book first, or how to fix an itinerary. Where are you headed?",
    },
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState<MayaStatus | null>(null);
  const [statusLoading, setStatusLoading] = useState(true);
  const [limitReached, setLimitReached] = useState(false);
  const [prefilledPrompt, setPrefilledPrompt] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  useEffect(() => {
    if (prefilledPrompt) return;
    const prompt = searchParams.get("prompt");
    if (prompt) {
      setInput(prompt);
      setPrefilledPrompt(true);
    }
  }, [prefilledPrompt, searchParams]);

  // Fetch Maya usage status
  useEffect(() => {
    if (!authLoading && !user) {
      router.replace("/auth/login?redirect=/chat");
      return;
    }
    if (user) {
      fetch("/api/chat/status")
        .then((res) => res.json())
        .then((data) => {
          setStatus(data);
          if (!data.isPro && data.remaining === 0) {
            setLimitReached(true);
          }
        })
        .catch(() => {})
        .finally(() => setStatusLoading(false));
    }
  }, [user, authLoading, router]);

  const sendMessage = async (text?: string) => {
    const msgText = (text || input).trim();
    if (!msgText || loading || limitReached) return;

    const userMsg: ChatMessage = { role: "user", content: msgText };
    const newMessages = [...messages, userMsg];
    setMessages(newMessages);
    setInput("");
    setLoading(true);

    try {
      const apiMessages = newMessages
        .slice(1)
        .map((m) => ({ role: m.role, content: m.content }));

      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: apiMessages }),
      });

      if (res.status === 403) {
        const err = await res.json();
        if (err.error === "limit_reached") {
          setLimitReached(true);
          setStatus((prev) =>
            prev ? { ...prev, used: err.used, remaining: 0 } : prev
          );
          setMessages((prev) => [
            ...prev,
            {
              role: "assistant",
              content:
                "You've used all your free Maya messages this month! Review plans for more conversations with me. I'd love to keep helping you plan your adventures! \uD83D\uDE0A",
            },
          ]);
          return;
        }
      }

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || err.message || "Something went wrong");
      }

      const data = await res.json();
      setMessages((prev) => [
        ...prev,
        { role: "assistant", content: data.reply },
      ]);

      // Update usage status from response
      if (data.maya) {
        setStatus({
          isPro: data.maya.isPro,
          used: data.maya.used,
          limit: data.maya.limit,
          remaining: data.maya.limit ? data.maya.limit - data.maya.used : null,
        });
      }
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content:
            err instanceof Error
              ? err.message
              : "Sorry, something went wrong. Try again!",
        },
      ]);
    } finally {
      setLoading(false);
      inputRef.current?.focus();
    }
  };

  if (authLoading || !user || statusLoading) {
    return (
      <div className="flex min-h-[calc(100vh-3.5rem)] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  const showQuickPrompts = messages.length === 1 && !limitReached;
  const isPro = status?.isPro ?? false;

  return (
    <div className="flex h-[calc(100vh-3.5rem)] flex-col">
      {/* Header */}
      <div className="border-b bg-background px-4 py-3">
        <div className="mx-auto flex max-w-3xl items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-br from-violet-500 to-pink-500 text-white font-bold text-sm">
            <Compass className="h-5 w-5" />
          </div>
          <div>
            <h1 className="font-semibold">Maya</h1>
            <p className="text-xs text-muted-foreground">Trip reality-check assistant</p>
          </div>
          <div className="ml-auto flex items-center gap-2">
            {/* Usage indicator for free users */}
            {!isPro && status && (
              <div className="flex items-center gap-1.5">
                <div className="flex gap-0.5">
                  {Array.from({ length: status.limit ?? 5 }).map((_, i) => (
                    <div
                      key={i}
                      className={`h-2 w-2 rounded-full transition-colors ${
                        i < status.used
                          ? "bg-violet-500"
                          : "bg-slate-200"
                      }`}
                    />
                  ))}
                </div>
                <span className="text-xs text-muted-foreground">
                  {status.remaining}/{status.limit}
                </span>
              </div>
            )}
            <Badge
              variant={isPro ? "default" : "secondary"}
              className={
                isPro
                  ? "bg-gradient-to-r from-violet-600 to-pink-600 border-0"
                  : ""
              }
            >
              {isPro ? (
                <>
                  <Crown className="mr-1 h-3 w-3" />
                  Pro
                </>
              ) : (
                "Free"
              )}
            </Badge>
          </div>
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-4 py-6">
        <div className="mx-auto max-w-3xl space-y-4">
          {messages.map((msg, i) => (
            <div
              key={i}
              className={`flex items-start gap-3 ${
                msg.role === "user" ? "flex-row-reverse" : ""
              }`}
            >
              <div
                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-white text-xs font-bold ${
                  msg.role === "assistant"
                    ? "bg-gradient-to-br from-violet-500 to-pink-500"
                    : "bg-slate-700"
                }`}
              >
                {msg.role === "assistant" ? (
                  <Bot className="h-4 w-4" />
                ) : (
                  <User className="h-4 w-4" />
                )}
              </div>

              <div
                className={`max-w-[80%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                  msg.role === "user"
                    ? "bg-primary text-primary-foreground"
                    : "bg-muted"
                }`}
              >
                {msg.role === "assistant"
                  ? formatMessage(msg.content)
                  : msg.content}
              </div>
            </div>
          ))}

          {/* Quick prompts on initial state */}
          {showQuickPrompts && !loading && (
            <div className="ml-11 grid grid-cols-1 sm:grid-cols-2 gap-2">
              {QUICK_PROMPTS.map((prompt) => (
                <button
                  key={prompt.label}
                  onClick={() => sendMessage(prompt.label)}
                  className="flex items-center gap-2 rounded-xl border border-line bg-white px-3 py-2.5 text-left text-sm text-slate-700 transition-all hover:border-primary/30 hover:bg-primary/5"
                >
                  <prompt.icon className="h-4 w-4 text-primary/70 shrink-0" />
                  <span>{prompt.label}</span>
                </button>
              ))}
            </div>
          )}

          {loading && (
            <div className="flex items-start gap-3">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-violet-500 to-pink-500 text-white">
                <Bot className="h-4 w-4" />
              </div>
              <div className="rounded-2xl bg-muted px-4 py-3">
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Maya is thinking...
                </div>
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>
      </div>

      {/* Soft Paywall — shows when free limit reached */}
      {limitReached && !isPro && (
        <div className="border-t bg-gradient-to-r from-violet-50 to-pink-50 px-4 py-5">
          <div className="mx-auto max-w-3xl">
            <Card className="border-violet-200 bg-white/80 backdrop-blur">
              <CardContent className="flex flex-col sm:flex-row items-center gap-4 p-4">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-violet-100 to-pink-100">
                  <MessageCircle className="h-6 w-6 text-violet-600" />
                </div>
                <div className="flex-1 text-center sm:text-left">
                  <p className="font-semibold text-ink">
                    You&apos;ve used all 5 free messages this month
                  </p>
                  <p className="text-sm text-muted-foreground">
                    Check your message allowance and account options.
                  </p>
                </div>
                <Link href="/pricing">
                  <Button className="bg-gradient-to-r from-violet-600 to-pink-600 hover:from-sea hover:to-pink-700 shrink-0">
                    <Sparkles className="mr-2 h-4 w-4" />
                    Review plans
                  </Button>
                </Link>
              </CardContent>
            </Card>
          </div>
        </div>
      )}

      {/* Input */}
      {!limitReached && (
        <div className="border-t bg-background px-4 py-4">
          <div className="mx-auto flex max-w-3xl gap-2">
            <input
              ref={inputRef}
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) =>
                e.key === "Enter" && !e.shiftKey && sendMessage()
              }
              placeholder="Ask Maya anything about travel..."
              className="flex-1 rounded-full border bg-muted/50 px-4 py-2.5 text-sm outline-none transition-colors focus:border-primary focus:bg-background"
              disabled={loading}
            />
            <Button
              onClick={() => sendMessage()}
              disabled={loading || !input.trim()}
              size="icon"
              className="h-10 w-10 shrink-0 rounded-full"
            >
              <Send className="h-4 w-4" />
            </Button>
          </div>
          {/* Remaining messages hint for free users */}
          {!isPro && status && status.remaining !== null && status.remaining > 0 && status.remaining <= 3 && (
            <p className="mx-auto max-w-3xl mt-1.5 text-center text-xs text-muted-foreground">
              {status.remaining} free {status.remaining === 1 ? "message" : "messages"} remaining this month ·{" "}
              <Link href="/pricing" className="text-violet-600 hover:underline">
                Review plans
              </Link>
            </p>
          )}
        </div>
      )}
    </div>
  );
}
