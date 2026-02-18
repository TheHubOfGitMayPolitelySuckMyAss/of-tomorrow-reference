"use client";

import { useState, useRef, useEffect, useCallback, useTransition } from "react";
import { createClient } from "@supabase/supabase-js";
import {
  MessageSquare,
  Plus,
  Send,
  Trash2,
  Search,
  Loader2,
  Bot,
  User,
  Pencil,
  Check,
  X,
  ChevronRight,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import {
  type ChatSession,
  type ChatMessage,
  type ProjectContext,
  listSessions,
  createSession,
  updateSessionTitle,
  deleteSession,
  getMessages,
  addMessage,
  getProjectContext,
  searchEntities,
  createEntityFromChat,
  createEdgeFromChat,
} from "./actions";

interface ChatClientProps {
  initialSessions: ChatSession[];
  initialContext: ProjectContext;
  supabaseUrl: string;
  supabaseKey: string;
  companyId: string;
}

export function ChatClient({
  initialSessions,
  initialContext,
  supabaseUrl,
  supabaseKey,
  companyId,
}: ChatClientProps) {
  const [sessions, setSessions] = useState<ChatSession[]>(initialSessions);
  const [activeSessionId, setActiveSessionId] = useState<string | null>(
    initialSessions[0]?.id ?? null
  );
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<
    Array<{ id: string; name: string; shortId: string | null; status: string | null; templateName: string }>
  >([]);
  const [isSearching, setIsSearching] = useState(false);
  const [context] = useState<ProjectContext>(initialContext);
  const [editingSessionId, setEditingSessionId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [showContext, setShowContext] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  // Load messages when session changes
  useEffect(() => {
    if (!activeSessionId) {
      setMessages([]);
      return;
    }
    startTransition(async () => {
      const msgs = await getMessages(activeSessionId);
      setMessages(msgs);
    });
  }, [activeSessionId]);

  // Scroll to bottom when messages change
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // Real-time subscription for messages
  useEffect(() => {
    if (!activeSessionId || !supabaseUrl || !supabaseKey) return;

    const client = createClient(supabaseUrl, supabaseKey);
    const channel = client
      .channel(`chat-messages-${activeSessionId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "chat_messages",
          filter: `session_id=eq.${activeSessionId}`,
        },
        (payload) => {
          const newMsg = payload.new as ChatMessage;
          setMessages((prev) => {
            if (prev.some((m) => m.id === newMsg.id)) return prev;
            return [...prev, newMsg];
          });
        }
      )
      .subscribe();

    return () => {
      client.removeChannel(channel);
    };
  }, [activeSessionId, supabaseUrl, supabaseKey]);

  const handleCreateSession = useCallback(async () => {
    const session = await createSession();
    setSessions((prev) => [session, ...prev]);
    setActiveSessionId(session.id);
    setMessages([]);
    inputRef.current?.focus();
  }, []);

  const handleDeleteSession = useCallback(
    async (sessionId: string) => {
      await deleteSession(sessionId);
      setSessions((prev) => prev.filter((s) => s.id !== sessionId));
      if (activeSessionId === sessionId) {
        setActiveSessionId(null);
        setMessages([]);
      }
    },
    [activeSessionId]
  );

  const handleRenameSession = useCallback(
    async (sessionId: string) => {
      if (!editTitle.trim()) return;
      await updateSessionTitle(sessionId, editTitle.trim());
      setSessions((prev) =>
        prev.map((s) =>
          s.id === sessionId ? { ...s, title: editTitle.trim() } : s
        )
      );
      setEditingSessionId(null);
    },
    [editTitle]
  );

  const handleSendMessage = useCallback(async () => {
    if (!input.trim() || !activeSessionId || isLoading) return;

    const userContent = input.trim();
    setInput("");
    setIsLoading(true);

    try {
      // Save user message
      const userMsg = await addMessage(activeSessionId, "user", userContent);
      setMessages((prev) => [...prev, userMsg]);

      // Generate assistant response
      const response = await generateResponse(userContent, messages, context);

      // Save assistant message
      const assistantMsg = await addMessage(
        activeSessionId,
        "assistant",
        response.content,
        response.metadata
      );
      setMessages((prev) => [...prev, assistantMsg]);

      // Auto-title on first message
      if (messages.length === 0) {
        const title =
          userContent.length > 50
            ? userContent.slice(0, 47) + "..."
            : userContent;
        await updateSessionTitle(activeSessionId, title);
        setSessions((prev) =>
          prev.map((s) =>
            s.id === activeSessionId ? { ...s, title, updated_at: Date.now() } : s
          )
        );
      }
    } catch (err) {
      const errorMsg = await addMessage(
        activeSessionId,
        "assistant",
        `Error: ${err instanceof Error ? err.message : "Something went wrong"}`,
        { error: true }
      );
      setMessages((prev) => [...prev, errorMsg]);
    } finally {
      setIsLoading(false);
    }
  }, [input, activeSessionId, isLoading, messages, context]);

  const handleSearch = useCallback(async () => {
    if (!searchQuery.trim()) {
      setSearchResults([]);
      return;
    }
    setIsSearching(true);
    try {
      const results = await searchEntities(searchQuery.trim());
      setSearchResults(results);
    } catch {
      setSearchResults([]);
    } finally {
      setIsSearching(false);
    }
  }, [searchQuery]);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        handleSendMessage();
      }
    },
    [handleSendMessage]
  );

  const formatTime = (ts: number) => {
    const d = new Date(ts);
    return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  };

  const formatDate = (ts: number) => {
    const d = new Date(ts);
    const now = new Date();
    if (d.toDateString() === now.toDateString()) return "Today";
    const yesterday = new Date(now);
    yesterday.setDate(yesterday.getDate() - 1);
    if (d.toDateString() === yesterday.toDateString()) return "Yesterday";
    return d.toLocaleDateString([], { month: "short", day: "numeric" });
  };

  return (
    <div className="flex h-[calc(100vh-6rem)] -m-4">
      {/* Session Sidebar */}
      <div
        className={`border-r bg-muted/30 flex flex-col transition-all ${
          sidebarCollapsed ? "w-0 overflow-hidden" : "w-72"
        }`}
      >
        <div className="p-3 border-b flex items-center justify-between">
          <h2 className="text-sm font-semibold">Chats</h2>
          <Button size="icon-xs" variant="ghost" onClick={handleCreateSession}>
            <Plus className="h-4 w-4" />
          </Button>
        </div>

        <div className="flex-1 overflow-y-auto">
          {sessions.length === 0 ? (
            <div className="p-4 text-sm text-muted-foreground text-center">
              No chat sessions yet.
              <br />
              <button
                onClick={handleCreateSession}
                className="text-primary hover:underline mt-1 inline-block"
              >
                Start a new chat
              </button>
            </div>
          ) : (
            <div className="p-1">
              {sessions.map((session) => (
                <div
                  key={session.id}
                  className={`group flex items-center gap-2 rounded-md px-3 py-2 text-sm cursor-pointer transition-colors ${
                    activeSessionId === session.id
                      ? "bg-accent text-accent-foreground"
                      : "hover:bg-accent/50"
                  }`}
                  onClick={() => {
                    if (editingSessionId !== session.id) {
                      setActiveSessionId(session.id);
                    }
                  }}
                >
                  <MessageSquare className="h-4 w-4 shrink-0 text-muted-foreground" />
                  {editingSessionId === session.id ? (
                    <div className="flex-1 flex items-center gap-1">
                      <Input
                        value={editTitle}
                        onChange={(e) => setEditTitle(e.target.value)}
                        className="h-6 text-xs"
                        onKeyDown={(e) => {
                          if (e.key === "Enter") handleRenameSession(session.id);
                          if (e.key === "Escape") setEditingSessionId(null);
                        }}
                        autoFocus
                        onClick={(e) => e.stopPropagation()}
                      />
                      <Button
                        size="icon-xs"
                        variant="ghost"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleRenameSession(session.id);
                        }}
                      >
                        <Check className="h-3 w-3" />
                      </Button>
                      <Button
                        size="icon-xs"
                        variant="ghost"
                        onClick={(e) => {
                          e.stopPropagation();
                          setEditingSessionId(null);
                        }}
                      >
                        <X className="h-3 w-3" />
                      </Button>
                    </div>
                  ) : (
                    <>
                      <div className="flex-1 min-w-0">
                        <div className="truncate">{session.title}</div>
                        <div className="text-xs text-muted-foreground">
                          {formatDate(session.updated_at)}
                        </div>
                      </div>
                      <div className="hidden group-hover:flex items-center gap-0.5">
                        <Button
                          size="icon-xs"
                          variant="ghost"
                          onClick={(e) => {
                            e.stopPropagation();
                            setEditingSessionId(session.id);
                            setEditTitle(session.title);
                          }}
                        >
                          <Pencil className="h-3 w-3" />
                        </Button>
                        <Button
                          size="icon-xs"
                          variant="ghost"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDeleteSession(session.id);
                          }}
                        >
                          <Trash2 className="h-3 w-3" />
                        </Button>
                      </div>
                    </>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Main Chat Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Header */}
        <div className="h-12 border-b px-4 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2">
            <Button
              size="icon-xs"
              variant="ghost"
              onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
            >
              <ChevronRight
                className={`h-4 w-4 transition-transform ${
                  sidebarCollapsed ? "" : "rotate-180"
                }`}
              />
            </Button>
            <span className="text-sm font-medium">
              {activeSessionId
                ? sessions.find((s) => s.id === activeSessionId)?.title ?? "Chat"
                : "Dev Chat"}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant={showContext ? "secondary" : "outline"}
              onClick={() => setShowContext(!showContext)}
            >
              Context
            </Button>
          </div>
        </div>

        <div className="flex-1 flex min-h-0">
          {/* Messages Area */}
          <div className="flex-1 flex flex-col min-w-0">
            <div className="flex-1 overflow-y-auto p-4">
              {!activeSessionId ? (
                <div className="flex items-center justify-center h-full">
                  <div className="text-center space-y-3">
                    <MessageSquare className="h-12 w-12 mx-auto text-muted-foreground/50" />
                    <div>
                      <h3 className="font-medium">Dev Chat</h3>
                      <p className="text-sm text-muted-foreground mt-1">
                        Chat with project context. Ask about decisions, tasks, or
                        search entities.
                      </p>
                    </div>
                    <Button onClick={handleCreateSession} size="sm">
                      <Plus className="h-4 w-4 mr-2" />
                      New Chat
                    </Button>
                  </div>
                </div>
              ) : messages.length === 0 && !isPending ? (
                <div className="flex items-center justify-center h-full">
                  <div className="text-center space-y-3">
                    <Bot className="h-10 w-10 mx-auto text-muted-foreground/50" />
                    <p className="text-sm text-muted-foreground">
                      Start a conversation. I have access to your project&apos;s
                      decisions, tasks, and entities.
                    </p>
                    <div className="flex flex-wrap gap-2 justify-center max-w-md">
                      {[
                        "What decisions are active?",
                        "Show pending tasks",
                        "What changed recently?",
                        "Search for experiments",
                      ].map((suggestion) => (
                        <Button
                          key={suggestion}
                          variant="outline"
                          size="sm"
                          className="text-xs"
                          onClick={() => {
                            setInput(suggestion);
                            inputRef.current?.focus();
                          }}
                        >
                          {suggestion}
                        </Button>
                      ))}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="space-y-4 max-w-3xl mx-auto">
                  {messages.map((msg) => (
                    <div
                      key={msg.id}
                      className={`flex gap-3 ${
                        msg.role === "user" ? "justify-end" : ""
                      }`}
                    >
                      {msg.role !== "user" && (
                        <div className="w-7 h-7 rounded-full bg-primary/10 flex items-center justify-center shrink-0 mt-0.5">
                          <Bot className="h-4 w-4 text-primary" />
                        </div>
                      )}
                      <div
                        className={`rounded-lg px-4 py-2.5 max-w-[85%] ${
                          msg.role === "user"
                            ? "bg-primary text-primary-foreground"
                            : "bg-muted"
                        }`}
                      >
                        <div className="text-sm whitespace-pre-wrap break-words">
                          {msg.content}
                        </div>
                        <div
                          className={`text-[10px] mt-1 ${
                            msg.role === "user"
                              ? "text-primary-foreground/60"
                              : "text-muted-foreground"
                          }`}
                        >
                          {formatTime(msg.created_at)}
                        </div>
                      </div>
                      {msg.role === "user" && (
                        <div className="w-7 h-7 rounded-full bg-muted flex items-center justify-center shrink-0 mt-0.5">
                          <User className="h-4 w-4" />
                        </div>
                      )}
                    </div>
                  ))}
                  {isLoading && (
                    <div className="flex gap-3">
                      <div className="w-7 h-7 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                        <Bot className="h-4 w-4 text-primary" />
                      </div>
                      <div className="bg-muted rounded-lg px-4 py-2.5">
                        <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
                      </div>
                    </div>
                  )}
                  <div ref={messagesEndRef} />
                </div>
              )}
            </div>

            {/* Input Area */}
            {activeSessionId && (
              <div className="border-t p-4">
                <div className="max-w-3xl mx-auto">
                  <div className="flex gap-2">
                    <Textarea
                      ref={inputRef}
                      value={input}
                      onChange={(e) => setInput(e.target.value)}
                      onKeyDown={handleKeyDown}
                      placeholder="Ask about your project..."
                      className="min-h-[44px] max-h-[200px] resize-none"
                      rows={1}
                      disabled={isLoading}
                    />
                    <Button
                      size="icon"
                      onClick={handleSendMessage}
                      disabled={!input.trim() || isLoading}
                    >
                      {isLoading ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Send className="h-4 w-4" />
                      )}
                    </Button>
                  </div>
                  <p className="text-[10px] text-muted-foreground mt-1.5 text-center">
                    Responses are generated locally from project data. No external
                    LLM calls.
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Context Panel */}
          {showContext && (
            <div className="w-80 border-l overflow-y-auto p-4 space-y-4">
              <div>
                <h3 className="text-sm font-semibold mb-2">Entity Search</h3>
                <div className="flex gap-2">
                  <Input
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search entities..."
                    className="h-8 text-xs"
                    onKeyDown={(e) => {
                      if (e.key === "Enter") handleSearch();
                    }}
                  />
                  <Button
                    size="icon-xs"
                    variant="outline"
                    onClick={handleSearch}
                    disabled={isSearching}
                  >
                    {isSearching ? (
                      <Loader2 className="h-3 w-3 animate-spin" />
                    ) : (
                      <Search className="h-3 w-3" />
                    )}
                  </Button>
                </div>
                {searchResults.length > 0 && (
                  <div className="mt-2 space-y-1">
                    {searchResults.map((r) => (
                      <Card key={r.id} className="p-2">
                        <div className="text-xs font-medium truncate">
                          {r.shortId && (
                            <span className="text-muted-foreground mr-1">
                              {r.shortId}
                            </span>
                          )}
                          {r.name}
                        </div>
                        <div className="flex items-center gap-1 mt-0.5">
                          <Badge variant="outline" className="text-[10px] px-1 py-0">
                            {r.templateName}
                          </Badge>
                          {r.status && (
                            <Badge variant="secondary" className="text-[10px] px-1 py-0">
                              {r.status}
                            </Badge>
                          )}
                        </div>
                      </Card>
                    ))}
                  </div>
                )}
              </div>

              <Separator />

              <div>
                <h3 className="text-sm font-semibold mb-2">
                  Active Decisions ({context.decisions.filter((d) => d.status === "active").length})
                </h3>
                <div className="space-y-1 max-h-48 overflow-y-auto">
                  {context.decisions
                    .filter((d) => d.status === "active")
                    .slice(0, 10)
                    .map((d) => (
                      <div key={d.shortId} className="text-xs">
                        <span className="text-muted-foreground font-mono">
                          {d.shortId}
                        </span>{" "}
                        <span className="truncate">{d.name}</span>
                      </div>
                    ))}
                </div>
              </div>

              <Separator />

              <div>
                <h3 className="text-sm font-semibold mb-2">
                  Pending Tasks ({context.tasks.filter((t) => t.status === "pending").length})
                </h3>
                <div className="space-y-1 max-h-48 overflow-y-auto">
                  {context.tasks
                    .filter((t) => t.status === "pending")
                    .slice(0, 10)
                    .map((t) => (
                      <div key={t.shortId} className="text-xs">
                        <span className="text-muted-foreground font-mono">
                          {t.shortId}
                        </span>{" "}
                        <span className="truncate">{t.name}</span>
                      </div>
                    ))}
                </div>
              </div>

              <Separator />

              <div>
                <h3 className="text-sm font-semibold mb-2">Recent Changes</h3>
                <div className="space-y-1 max-h-48 overflow-y-auto">
                  {context.recentChanges.slice(0, 5).map((c) => (
                    <div key={c.id} className="text-xs">
                      <div className="truncate">
                        {c.shortId && (
                          <span className="text-muted-foreground font-mono mr-1">
                            {c.shortId}
                          </span>
                        )}
                        {c.name}
                      </div>
                      <div className="text-muted-foreground">
                        {c.templateName} &middot; {c.status}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ── Response Generation ─────────────────────────────────────

async function generateResponse(
  userMessage: string,
  history: ChatMessage[],
  context: ProjectContext
): Promise<{ content: string; metadata?: Record<string, unknown> }> {
  const lower = userMessage.toLowerCase();

  // Decision queries
  if (lower.includes("decision") || lower.match(/d\d{3}/i)) {
    const match = lower.match(/d(\d{3})/i);
    if (match) {
      const shortId = `D${match[1]}`;
      const decision = context.decisions.find(
        (d) => d.shortId.toUpperCase() === shortId.toUpperCase()
      );
      if (decision) {
        return {
          content: `**${decision.shortId} — ${decision.name}**\nStatus: ${decision.status ?? "unknown"}\n\n${decision.statement ?? "No statement available."}`,
          metadata: { type: "decision_lookup", shortId: decision.shortId },
        };
      }
    }

    if (lower.includes("active") || lower.includes("what decisions")) {
      const active = context.decisions.filter((d) => d.status === "active");
      if (active.length === 0) {
        return { content: "No active decisions found." };
      }
      const list = active
        .map((d) => `- **${d.shortId}** — ${d.name}`)
        .join("\n");
      return {
        content: `Found ${active.length} active decisions:\n\n${list}`,
        metadata: { type: "decision_list", count: active.length },
      };
    }

    const all = context.decisions;
    const list = all
      .slice(0, 15)
      .map((d) => `- **${d.shortId}** — ${d.name} (${d.status ?? "unknown"})`)
      .join("\n");
    return {
      content: `Showing ${Math.min(15, all.length)} of ${all.length} decisions:\n\n${list}${all.length > 15 ? "\n\n_...and more. Ask about a specific decision by ID._" : ""}`,
      metadata: { type: "decision_list", count: all.length },
    };
  }

  // Task queries
  if (lower.includes("task") || lower.match(/t\d{3}/i)) {
    const match = lower.match(/t(\d{3})/i);
    if (match) {
      const shortId = `T${match[1]}`;
      const task = context.tasks.find(
        (t) => t.shortId.toUpperCase() === shortId.toUpperCase()
      );
      if (task) {
        return {
          content: `**${task.shortId} — ${task.name}**\nStatus: ${task.status ?? "unknown"}\n\n${task.instructions ?? "No instructions available."}`,
          metadata: { type: "task_lookup", shortId: task.shortId },
        };
      }
    }

    if (lower.includes("pending") || lower.includes("show") || lower.includes("what task")) {
      const pending = context.tasks.filter((t) => t.status === "pending");
      if (pending.length === 0) {
        return { content: "No pending tasks found." };
      }
      const list = pending
        .slice(0, 15)
        .map((t) => `- **${t.shortId}** — ${t.name}`)
        .join("\n");
      return {
        content: `Found ${pending.length} pending tasks:\n\n${list}${pending.length > 15 ? "\n\n_...and more._" : ""}`,
        metadata: { type: "task_list", count: pending.length },
      };
    }

    const byStatus = new Map<string, number>();
    for (const t of context.tasks) {
      const s = t.status ?? "unknown";
      byStatus.set(s, (byStatus.get(s) ?? 0) + 1);
    }
    const summary = Array.from(byStatus.entries())
      .map(([status, count]) => `- ${status}: ${count}`)
      .join("\n");
    return {
      content: `Task overview (${context.tasks.length} total):\n\n${summary}\n\nAsk about specific tasks by ID (e.g., T040) or filter by status.`,
      metadata: { type: "task_summary" },
    };
  }

  // Recent changes
  if (lower.includes("recent") || lower.includes("changed") || lower.includes("latest") || lower.includes("what happened")) {
    const changes = context.recentChanges;
    if (changes.length === 0) {
      return { content: "No recent changes found." };
    }
    const list = changes
      .map((c) => {
        const time = new Date(c.updatedAt).toLocaleString();
        return `- ${c.shortId ? `**${c.shortId}** ` : ""}${c.name} (${c.templateName}, ${c.status ?? "unknown"}) — ${time}`;
      })
      .join("\n");
    return {
      content: `Recent changes:\n\n${list}`,
      metadata: { type: "recent_changes" },
    };
  }

  // Search request
  if (lower.includes("search") || lower.includes("find") || lower.includes("look for")) {
    const searchTerm = userMessage
      .replace(/^(search|find|look)\s*(for|up)?\s*/i, "")
      .trim();
    if (searchTerm) {
      try {
        const results = await searchEntities(searchTerm);
        if (results.length === 0) {
          return { content: `No entities found matching "${searchTerm}".` };
        }
        const list = results
          .slice(0, 10)
          .map(
            (r) =>
              `- ${r.shortId ? `**${r.shortId}** ` : ""}${r.name} (${r.templateName}, ${r.status ?? "unknown"})`
          )
          .join("\n");
        return {
          content: `Found ${results.length} entities matching "${searchTerm}":\n\n${list}`,
          metadata: { type: "search", query: searchTerm, count: results.length },
        };
      } catch {
        return { content: `Search failed. Try again.` };
      }
    }
  }

  // Create entity
  if (lower.startsWith("create ") || lower.startsWith("add ")) {
    const templateSlugs = context.templates.map((t) => t.slug);
    const matchedSlug = templateSlugs.find((slug) =>
      lower.includes(slug.replace(/_/g, " "))
    );

    if (matchedSlug) {
      const nameMatch = userMessage.match(
        /(?:called|named|titled)\s+["']?(.+?)["']?$/i
      );
      if (nameMatch) {
        try {
          const entity = await createEntityFromChat({
            templateSlug: matchedSlug,
            name: nameMatch[1],
          });
          return {
            content: `Created **${matchedSlug}** entity: **${entity.name}**\nID: ${entity.id}\nShort ID: ${entity.short_id ?? "N/A"}`,
            metadata: {
              type: "entity_created",
              entityId: entity.id,
              templateSlug: matchedSlug,
            },
          };
        } catch (err) {
          return {
            content: `Failed to create entity: ${err instanceof Error ? err.message : "Unknown error"}`,
          };
        }
      }

      return {
        content: `To create a **${matchedSlug}** entity, include a name:\n\n> create ${matchedSlug.replace(/_/g, " ")} called "My Entity Name"`,
      };
    }

    return {
      content: `Available entity types:\n\n${context.templates.map((t) => `- **${t.slug}** (${t.name})`).join("\n")}\n\nUsage: \`create <type> called "Name"\``,
    };
  }

  // Templates
  if (lower.includes("template") || lower.includes("type")) {
    const list = context.templates
      .map((t) => `- **${t.slug}** — ${t.name}`)
      .join("\n");
    return {
      content: `Available entity templates:\n\n${list}`,
      metadata: { type: "templates" },
    };
  }

  // Help / default
  if (lower.includes("help") || lower === "?" || lower.includes("what can you")) {
    return {
      content: `I can help you explore and manage your project. Try:\n\n- **Decisions**: "What decisions are active?", "Tell me about D009"\n- **Tasks**: "Show pending tasks", "What is T040?"\n- **Recent**: "What changed recently?"\n- **Search**: "Search for experiments"\n- **Create**: "Create note called My Note"\n- **Templates**: "What entity types exist?"\n\nI have access to ${context.decisions.length} decisions, ${context.tasks.length} tasks, and ${context.templates.length} entity templates.`,
    };
  }

  // Fallback: try search
  try {
    const results = await searchEntities(userMessage.slice(0, 100));
    if (results.length > 0) {
      const list = results
        .slice(0, 5)
        .map(
          (r) =>
            `- ${r.shortId ? `**${r.shortId}** ` : ""}${r.name} (${r.templateName})`
        )
        .join("\n");
      return {
        content: `I found some entities that might be relevant:\n\n${list}\n\nTry asking about specific decisions (D001), tasks (T040), or type "help" for more options.`,
        metadata: { type: "fallback_search" },
      };
    }
  } catch {
    // ignore
  }

  return {
    content: `I'm not sure how to help with that. Type "help" to see what I can do, or try:\n- Ask about a decision or task by ID\n- "What changed recently?"\n- "Search for <term>"`,
  };
}
