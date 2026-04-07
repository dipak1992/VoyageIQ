"use client";

import { useState, useRef, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Loader2,
  Send,
  Sparkles,
  Lock,
  MapPin,
  Calendar,
  DollarSign,
  ChevronRight,
  Bot,
  User,
} from "lucide-react";
import Link from "next/link";
import type { TripResponse } from "@/types/trip";

interface ChatMessage {
  role: "user" | "assistant";
  content: string;
  trip?: TripResponse | null;
}

export default function ChatPage() {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      role: "assistant",
      content:
        "Hey there! I'm Maya, your personal travel assistant. Tell me where you'd like to go and I'll plan the perfect trip for you! Where are you dreaming of visiting? 🌍",
    },
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [isPremium, setIsPremium] = useState<boolean | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Scroll to bottom on new messages
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // Check premium status
  useEffect(() => {
    if (!authLoading && !user) {
      router.push("/auth/login");
      return;
    }
    if (user) {
      // Quick check by trying the chat endpoint
      fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: [{ role: "user", content: "hi" }] }),
      })
        .then((res) => {
          if (res.status === 403) {
            setIsPremium(false);
          } else {
            setIsPremium(true);
          }
        })
        .catch(() => setIsPremium(false));
    }
  }, [user, authLoading, router]);

  const sendMessage = async () => {
    const text = input.trim();
    if (!text || loading) return;

    const userMsg: ChatMessage = { role: "user", content: text };
    const newMessages = [...messages, userMsg];
    setMessages(newMessages);
    setInput("");
    setLoading(true);

    try {
      // Build Anthropic-format messages (skip initial Maya greeting)
      const apiMessages = newMessages
        .slice(1) // skip the hardcoded greeting
        .map((m) => ({
          role: m.role,
          content: m.content,
        }));

      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: apiMessages }),
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Something went wrong");
      }

      const data = await res.json();
      const assistantMsg: ChatMessage = {
        role: "assistant",
        content: data.reply,
        trip: data.trip || null,
      };
      setMessages((prev) => [...prev, assistantMsg]);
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

  if (authLoading || !user) {
    return (
      <div className="flex min-h-[calc(100vh-3.5rem)] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  // Premium gate
  if (isPremium === false) {
    return (
      <div className="flex min-h-[calc(100vh-3.5rem)] items-center justify-center px-4">
        <Card className="max-w-md w-full">
          <CardContent className="flex flex-col items-center p-8 text-center">
            <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-primary/10">
              <Lock className="h-8 w-8 text-primary" />
            </div>
            <h2 className="text-2xl font-bold">Meet Maya</h2>
            <p className="mt-2 text-muted-foreground">
              Maya is your AI travel assistant who plans trips through natural
              conversation. Available exclusively for premium members.
            </p>
            <div className="mt-4 space-y-2 text-left text-sm text-muted-foreground w-full">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-primary" />
                <span>Chat naturally to plan trips</span>
              </div>
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-primary" />
                <span>Get personalized recommendations</span>
              </div>
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-primary" />
                <span>Generate full itineraries via conversation</span>
              </div>
            </div>
            <Button className="mt-6 w-full" size="lg" disabled>
              Upgrade to Premium — Coming Soon
            </Button>
            <Link href="/dashboard" className="mt-3">
              <Button variant="ghost" size="sm">
                Use free trip planner instead
              </Button>
            </Link>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (isPremium === null) {
    return (
      <div className="flex min-h-[calc(100vh-3.5rem)] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="flex h-[calc(100vh-3.5rem)] flex-col">
      {/* Header */}
      <div className="border-b bg-background px-4 py-3">
        <div className="mx-auto flex max-w-3xl items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-br from-violet-500 to-pink-500 text-white font-bold text-sm">
            M
          </div>
          <div>
            <h1 className="font-semibold">Maya</h1>
            <p className="text-xs text-muted-foreground">
              AI Travel Assistant
            </p>
          </div>
          <Badge variant="secondary" className="ml-auto">
            Premium
          </Badge>
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-4 py-6">
        <div className="mx-auto max-w-3xl space-y-4">
          {messages.map((msg, i) => (
            <div key={i}>
              <div
                className={`flex items-start gap-3 ${
                  msg.role === "user" ? "flex-row-reverse" : ""
                }`}
              >
                {/* Avatar */}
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

                {/* Bubble */}
                <div
                  className={`max-w-[80%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                    msg.role === "user"
                      ? "bg-primary text-primary-foreground"
                      : "bg-muted"
                  }`}
                >
                  {msg.content}
                </div>
              </div>

              {/* Trip card inline */}
              {msg.trip && (
                <div className="ml-11 mt-3 space-y-3">
                  <div className="rounded-xl border bg-card p-4 shadow-sm">
                    <div className="mb-3 flex items-center gap-2">
                      <Sparkles className="h-4 w-4 text-primary" />
                      <span className="text-sm font-semibold">
                        Your Trip Plan
                      </span>
                      <Badge variant="outline" className="ml-auto text-xs">
                        {msg.trip.input.days} days ·{" "}
                        ${msg.trip.input.budget.toLocaleString()}
                      </Badge>
                    </div>

                    {msg.trip.destinations.map((dest) => (
                      <div
                        key={dest.destinationSlug}
                        className="mb-2 flex items-center justify-between rounded-lg border p-3 transition-colors hover:bg-muted/50"
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <Badge variant="secondary" className="text-xs">
                              #{dest.rank}
                            </Badge>
                            <span className="font-semibold">{dest.name}</span>
                          </div>
                          <div className="mt-1 flex items-center gap-3 text-xs text-muted-foreground">
                            <span className="flex items-center gap-1">
                              <MapPin className="h-3 w-3" />
                              {dest.country}
                            </span>
                            <span className="flex items-center gap-1">
                              <Calendar className="h-3 w-3" />
                              {dest.daysAllocated} days
                            </span>
                            <span className="flex items-center gap-1">
                              <DollarSign className="h-3 w-3" />$
                              {dest.estimatedTotal.realistic.toLocaleString()}
                            </span>
                          </div>
                        </div>
                        <span className="text-xs font-medium text-emerald-600">
                          {Math.round(dest.scores.tripFitScore * 100)}% fit
                        </span>
                      </div>
                    ))}

                    <Link href={`/trips/${msg.trip.id}`}>
                      <Button size="sm" className="mt-2 w-full">
                        View Full Itinerary
                        <ChevronRight className="ml-1 h-4 w-4" />
                      </Button>
                    </Link>
                  </div>
                </div>
              )}
            </div>
          ))}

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

      {/* Input */}
      <div className="border-t bg-background px-4 py-4">
        <div className="mx-auto flex max-w-3xl gap-2">
          <input
            ref={inputRef}
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && !e.shiftKey && sendMessage()}
            placeholder="Tell Maya where you want to go..."
            className="flex-1 rounded-full border bg-muted/50 px-4 py-2.5 text-sm outline-none transition-colors focus:border-primary focus:bg-background"
            disabled={loading}
          />
          <Button
            onClick={sendMessage}
            disabled={loading || !input.trim()}
            size="icon"
            className="h-10 w-10 shrink-0 rounded-full"
          >
            <Send className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </div>
  );
}
