"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { createPortal } from "react-dom";

interface Contact {
  id: string;
  username: string;
  role: string;
  student_id?: string;
  student_name?: string;
  classroom_name?: string;
  subject_name?: string;
  contact_type?: string;
  email?: string | null;
}

interface Participant {
  user_id: string | null;
  username: string | null;
  role: string | null;
  guest_name: string | null;
  guest_session_id: string | null;
  student_name?: string | null;
}

interface Conversation {
  id: string;
  type: string;
  updated_at: string;
  last_message: string | null;
  last_message_at: string | null;
  unread_count: number;
  other_participants: Participant[] | null;
}

interface Message {
  id: string;
  content: string;
  created_at: string;
  is_read: boolean;
  sender_user_id: string | null;
  sender_name: string | null;
  sender_role: string | null;
  sender_guest_session_id: string | null;
  sender_guest_name: string | null;
  sender_student_name?: string | null;
}

type View = "conversations" | "contacts" | "messages";

interface ChatWidgetProps {
  userId: string;
  userRole: string;
  /** Id of an element that holds the chat button on phones instead of the floating one. */
  mobileDockId?: string;
}

export default function ChatWidget({ userId, userRole, mobileDockId }: ChatWidgetProps) {
  const [dock, setDock] = useState<HTMLElement | null>(null);
  useEffect(() => {
    if (!mobileDockId) return;
    const phone = window.matchMedia("(max-width: 767px)");
    const update = () => setDock(phone.matches ? document.getElementById(mobileDockId) : null);
    const frame = requestAnimationFrame(update);
    phone.addEventListener("change", update);
    return () => {
      cancelAnimationFrame(frame);
      phone.removeEventListener("change", update);
    };
  }, [mobileDockId]);

  const [isOpen, setIsOpen] = useState(false);
  const [view, setView] = useState<View>("conversations");
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [messages, setMessages] = useState<Message[]>([]);
  const [activeConvId, setActiveConvId] = useState<string | null>(null);
  const [activeConvName, setActiveConvName] = useState("");
  const [newMessage, setNewMessage] = useState("");
  const [unreadTotal, setUnreadTotal] = useState(0);
  const [searchQuery, setSearchQuery] = useState("");
  const [contactFilter, setContactFilter] = useState<string>("all");
  const [sending, setSending] = useState(false);
  const messageListRef = useRef<HTMLDivElement>(null);
  const atBottomRef = useRef(true);
  const openConvRef = useRef<string | null>(null);
  const [sendError, setSendError] = useState("");
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);


  const fetchUnread = useCallback(async () => {
    try {
      const res = await fetch("/api/chat/unread");
      if (res.ok) {
        const data = await res.json();
        setUnreadTotal(data.unread);
      }
    } catch {}
  }, []);

  const fetchConversations = useCallback(async () => {
    try {
      const res = await fetch("/api/chat/conversations");
      if (res.ok) {
        const data = await res.json();
        setConversations(data);
      }
    } catch {}
  }, []);

  const fetchContacts = useCallback(async () => {
    try {
      const res = await fetch("/api/chat/contacts");
      if (res.ok) {
        const data = await res.json();
        setContacts(data);
      }
    } catch {}
  }, []);

  const fetchMessages = useCallback(async (convId: string) => {
    try {
      const res = await fetch(`/api/chat/conversations/${convId}/messages`);
      if (res.ok) {
        const data = await res.json();
        // A slow answer for a conversation the reader has left is dropped.
        if (openConvRef.current === convId) setMessages(data);
      }
    } catch {}
  }, []);

  const markAsRead = useCallback(async (convId: string) => {
    try {
      await fetch(`/api/chat/conversations/${convId}/read`, { method: "POST" });
      fetchUnread();
    } catch {}
  }, [fetchUnread]);

  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState === "visible") void fetchUnread();
    };
    const first = setTimeout(refresh, 0);
    const timer = userRole === "student" ? null : setInterval(refresh, 60_000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      clearTimeout(first);
      if (timer) clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [fetchUnread, userRole]);

  useEffect(() => {
    if (isOpen && view === "conversations") {
      fetchConversations();
    }
    if (isOpen && view === "contacts") {
      fetchContacts();
    }
  }, [isOpen, view, fetchConversations, fetchContacts]);

  useEffect(() => {
    openConvRef.current = activeConvId;
    atBottomRef.current = true;
  }, [activeConvId, view]);

  const lastMessageId = messages[messages.length - 1]?.id;
  useEffect(() => {
    const list = messageListRef.current;
    if (list && atBottomRef.current) list.scrollTop = list.scrollHeight;
  }, [lastMessageId, view, isOpen]);

  useEffect(() => {
    if (activeConvId && view === "messages") {
      fetchMessages(activeConvId);
      markAsRead(activeConvId);
      pollRef.current = setInterval(() => {
        fetchMessages(activeConvId);
        markAsRead(activeConvId);
      }, 5000);
    }
    return () => {
      if (pollRef.current) clearInterval(pollRef.current);
    };
  }, [activeConvId, view, fetchMessages, markAsRead]);

  const openConversation = (conv: Conversation) => {
    const other = conv.other_participants?.[0];
    const name = other?.student_name || other?.username || other?.guest_name || "แชท";
    setMessages([]);
    setSendError("");
    setActiveConvId(conv.id);
    setActiveConvName(name);
    setView("messages");
  };

  const startChat = async (contact: Contact) => {
    try {
      const res = await fetch("/api/chat/conversations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ targetUserId: contact.id }),
      });
      if (res.ok) {
        const data = await res.json();
        setMessages([]);
        setSendError("");
        setActiveConvId(data.conversationId);
        setActiveConvName(contact.student_name || contact.username);
        setView("messages");
      }
    } catch {}
  };

  const sendMessage = async () => {
    if (!newMessage.trim() || !activeConvId || sending) return;
    setSending(true);
    setSendError("");
    try {
      const res = await fetch(`/api/chat/conversations/${activeConvId}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: newMessage }),
      });
      if (res.ok) {
        setNewMessage("");
        atBottomRef.current = true;
        await fetchMessages(activeConvId);
      } else {
        setSendError("ส่งข้อความไม่สำเร็จ ข้อความยังอยู่ในช่องพิมพ์ ลองส่งอีกครั้ง");
      }
    } catch {
      setSendError("เชื่อมต่อไม่ได้ ข้อความยังไม่ถูกส่ง");
    } finally {
      setSending(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  const formatTime = (dateStr: string) => {
    const d = new Date(dateStr);
    const now = new Date();
    const diff = now.getTime() - d.getTime();
    if (diff < 60000) return "เมื่อกี้";
    if (diff < 3600000) return `${Math.floor(diff / 60000)} นาที`;
    if (diff < 86400000) return d.toLocaleTimeString("th-TH", { hour: "2-digit", minute: "2-digit" });
    return d.toLocaleDateString("th-TH", { day: "numeric", month: "short" });
  };

  const getRoleBadge = (role: string | null) => {
    if (role === "admin") return { text: "แอดมิน", color: "bg-rose-100 dark:bg-rose-950/80 text-rose-700 dark:text-rose-300 border border-rose-200/60 dark:border-rose-800/50" };
    if (role === "teacher") return { text: "ครู", color: "bg-sky-100 dark:bg-sky-950/80 text-sky-700 dark:text-sky-300 border border-sky-200/60 dark:border-sky-800/50" };
    if (role === "student") return { text: "นักเรียน", color: "bg-emerald-100 dark:bg-emerald-950/80 text-emerald-700 dark:text-emerald-300 border border-emerald-200/60 dark:border-emerald-800/50" };
    return { text: "ผู้เยี่ยมชม", color: "bg-muted text-foreground border border-border" };
  };

  const getContactTypeBadge = (type: string) => {
    if (type === "homeroom" || type === "homeroom_teacher") return { text: "ประจำชั้น", color: "bg-amber-100 dark:bg-amber-950/80 text-amber-700 dark:text-amber-300 border border-amber-200/60 dark:border-amber-800/50" };
    if (type === "subject" || type === "subject_teacher") return { text: "ประจำวิชา", color: "bg-purple-100 dark:bg-purple-950/80 text-purple-700 dark:text-purple-300 border border-purple-200/60 dark:border-purple-800/50" };
    if (type === "admin") return { text: "แอดมิน", color: "bg-rose-100 dark:bg-rose-950/80 text-rose-700 dark:text-rose-300 border border-rose-200/60 dark:border-rose-800/50" };
    return null;
  };

  const filteredContacts = contacts.filter(c => {
    const q = searchQuery.toLowerCase();
    const matchSearch = !q ||
      c.username.toLowerCase().includes(q) ||
      c.student_name?.toLowerCase().includes(q) ||
      c.classroom_name?.toLowerCase().includes(q);
    const matchFilter = contactFilter === "all" ||
      c.contact_type === contactFilter ||
      c.role === contactFilter;
    return matchSearch && matchFilter;
  });

  const contactFilterOptions = (() => {
    const opts: { key: string; label: string }[] = [{ key: "all", label: "ทั้งหมด" }];
    if (userRole === "admin") {
      opts.push({ key: "teacher", label: "ครู" }, { key: "student", label: "นักเรียน" });
    } else if (userRole === "teacher") {
      opts.push({ key: "admin", label: "แอดมิน" }, { key: "homeroom", label: "ประจำชั้น" }, { key: "subject", label: "ประจำวิชา" });
    } else {
      opts.push({ key: "admin", label: "แอดมิน" }, { key: "homeroom_teacher", label: "ครูประจำชั้น" }, { key: "subject_teacher", label: "ครูประจำวิชา" });
    }
    return opts;
  })();

  const trigger = (
    <button
      onClick={() => setIsOpen(!isOpen)}
      className={dock
        ? "relative w-11 h-11 rounded-xl border border-border bg-card text-foreground flex items-center justify-center"
        : "fixed bottom-6 right-6 z-50 w-14 h-14 rounded-full bg-primary text-primary-foreground shadow-lg flex items-center justify-center"}
      aria-label={unreadTotal > 0 ? `เปิดแชท ยังไม่ได้อ่าน ${unreadTotal} ข้อความ` : "เปิดแชท"}
        aria-expanded={isOpen}
    >
      {isOpen ? (
        <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
        </svg>
      ) : (
        <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
        </svg>
      )}
      {unreadTotal > 0 && !isOpen && (
        <span className="absolute -top-1 -right-1 w-5 h-5 bg-destructive text-primary-foreground text-xs font-bold rounded-full flex items-center justify-center">
          {unreadTotal > 9 ? "9+" : unreadTotal}
        </span>
      )}
    </button>
  );

  return (
    <>
      {dock ? createPortal(trigger, dock) : trigger}

      {/* Chat Panel */}
      {isOpen && (
        <div
          role="dialog"
          aria-label="แชท"
          onKeyDown={e => { if (e.key === "Escape") setIsOpen(false); }}
          className={`fixed ${dock ? "bottom-[calc(1rem+env(safe-area-inset-bottom))] right-4" : "bottom-24 right-6"} z-50 w-[380px] max-w-[calc(100vw-2rem)] h-[520px] max-h-[calc(100dvh-8rem)] bg-card text-foreground rounded-2xl shadow-lg border border-border flex flex-col overflow-hidden animate-fade-in-up`}>
          {/* Header */}
          <div className="bg-primary text-primary-foreground px-4 py-3 flex items-center gap-3 shrink-0">
            {view === "messages" && (
              <button
                onClick={() => { setView("conversations"); setActiveConvId(null); fetchConversations(); }}
                className="p-1 hover:bg-white/20 text-primary-foreground rounded-lg transition-colors"
                aria-label="ย้อนกลับ"
              >
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                </svg>
              </button>
            )}
            <div className="flex-1 min-w-0">
              <h3 className="font-bold text-sm text-primary-foreground truncate">
                {view === "messages" ? activeConvName : view === "contacts" ? "รายชื่อผู้ติดต่อ" : "แชท"}
              </h3>
              {view === "conversations" && (
                <p className="text-xs text-primary-foreground/80">ข้อความของคุณ</p>
              )}
            </div>
            <div className="flex items-center gap-1">
              {dock && (
                <button type="button" onClick={() => setIsOpen(false)} className="order-last p-1.5 hover:bg-white/20 text-primary-foreground rounded-lg" aria-label="ปิดแชท">
                  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              )}
              {view !== "messages" && (
                <button
                  onClick={() => setView(view === "contacts" ? "conversations" : "contacts")}
                  className="p-1.5 hover:bg-white/20 text-primary-foreground rounded-lg transition-colors"
                  title={view === "contacts" ? "ดูแชท" : "แชทใหม่"}
                >
                  {view === "contacts" ? (
                    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                    </svg>
                  ) : (
                    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                    </svg>
                  )}
                </button>
              )}
            </div>
          </div>

          {/* Conversations List */}
          {view === "conversations" && (
            <div className="flex-1 overflow-y-auto bg-card divide-y divide-border">
              {conversations.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-full text-muted-foreground p-6">
                  <svg className="w-16 h-16 mb-3 text-border-strong" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                  </svg>
                  <p className="text-sm font-medium text-muted-foreground">ยังไม่มีการสนทนา</p>
                  <button
                    onClick={() => setView("contacts")}
                    className="mt-3 text-xs text-primary hover:text-primary-hover font-semibold transition-colors"
                  >
                    เริ่มแชทใหม่
                  </button>
                </div>
              ) : (
                conversations.map((conv) => {
                  const other = conv.other_participants?.[0];
                  const name = other?.student_name || other?.username || other?.guest_name || "ผู้ใช้";
                  const badge = getRoleBadge(other?.role || null);
                  const isGuest = conv.type === "guest";

                  return (
                    <button
                      key={conv.id}
                      onClick={() => openConversation(conv)}
                      className="w-full flex items-center gap-3 px-4 py-3 hover:bg-muted transition-colors text-left"
                    >
                      <div className="w-10 h-10 rounded-full bg-accent-soft border border-primary/30 flex items-center justify-center shrink-0">
                        <span className="text-sm font-bold text-primary">
                          {name.charAt(0).toUpperCase()}
                        </span>
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-semibold text-foreground truncate">{name}</span>
                          {isGuest ? (
                            <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-muted text-muted-foreground shrink-0 border border-border">ผู้เยี่ยมชม</span>
                          ) : (
                            <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full shrink-0 ${badge.color}`}>{badge.text}</span>
                          )}
                        </div>
                        {conv.last_message && (
                          <p className="text-xs text-muted-foreground truncate mt-0.5">{conv.last_message}</p>
                        )}
                      </div>
                      <div className="flex flex-col items-end gap-1 shrink-0">
                        {conv.last_message_at && (
                          <span className="text-[10px] text-muted-foreground">{formatTime(conv.last_message_at)}</span>
                        )}
                        {conv.unread_count > 0 && (
                          <span className="w-5 h-5 bg-primary text-primary-foreground text-[10px] font-bold rounded-full flex items-center justify-center">
                            {conv.unread_count > 9 ? "9+" : conv.unread_count}
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          )}

          {/* Contacts List */}
          {view === "contacts" && (
            <div className="flex-1 flex flex-col overflow-hidden bg-card">
              <div className="px-3 py-2.5 border-b border-border bg-muted space-y-2 shrink-0">
                <input
                  type="text"
                  placeholder="ค้นหาผู้ติดต่อ..."
                  aria-label="ค้นหาผู้ติดต่อ"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-border bg-card text-foreground placeholder-muted-foreground focus:border-primary focus:ring-1 focus:ring-primary outline-none transition-colors"
                />
                <div className="flex gap-1 flex-wrap">
                  {contactFilterOptions.map((opt) => (
                    <button
                      key={opt.key}
                      onClick={() => setContactFilter(opt.key)}
                      aria-pressed={contactFilter === opt.key}
                      className={`text-[11px] font-semibold px-2.5 py-1 rounded-full transition-colors ${
                        contactFilter === opt.key
                          ? "bg-primary text-primary-foreground"
                          : "bg-card text-muted-foreground border border-border hover:bg-muted"
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="flex-1 overflow-y-auto divide-y divide-border">
                {filteredContacts.length === 0 ? (
                  <div className="flex flex-col items-center justify-center h-full text-muted-foreground p-6">
                    <p className="text-sm">ไม่พบผู้ติดต่อ</p>
                  </div>
                ) : (
                  filteredContacts.map((contact) => {
                    const badge = getRoleBadge(contact.role);
                    const typeBadge = getContactTypeBadge(contact.contact_type || "");

                    return (
                      <button
                        key={contact.id}
                        onClick={() => startChat(contact)}
                        className="w-full flex items-center gap-3 px-4 py-3 hover:bg-muted transition-colors text-left"
                      >
                        <div className="w-10 h-10 rounded-full bg-accent-soft border border-primary/30 flex items-center justify-center shrink-0">
                          <span className="text-sm font-bold text-primary">
                            {(contact.student_name || contact.username).charAt(0).toUpperCase()}
                          </span>
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="text-sm font-semibold text-foreground truncate">
                              {contact.student_name || contact.username}
                            </span>
                            <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full shrink-0 ${badge.color}`}>
                              {badge.text}
                            </span>
                            {typeBadge && (
                              <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full shrink-0 ${typeBadge.color}`}>
                                {typeBadge.text}
                              </span>
                            )}
                          </div>
                          {contact.classroom_name && (
                            <p className="text-xs text-muted-foreground mt-0.5">{contact.classroom_name}</p>
                          )}
                          {contact.subject_name && (
                            <p className="text-xs text-muted-foreground mt-0.5">วิชา: {contact.subject_name}</p>
                          )}
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          )}

          {/* Messages View */}
          {view === "messages" && (
            <>
              <div
                ref={messageListRef}
                onScroll={e => {
                  const list = e.currentTarget;
                  atBottomRef.current = list.scrollHeight - list.scrollTop - list.clientHeight < 80;
                }}
                className="flex-1 overflow-y-auto px-4 py-3 space-y-3 bg-muted"
              >
                {messages.length === 0 ? (
                  <div className="flex items-center justify-center h-full text-muted-foreground">
                    <p className="text-sm">เริ่มการสนทนา</p>
                  </div>
                ) : (
                  messages.map((msg) => {
                    const isMe = msg.sender_user_id === userId;
                    const senderName = msg.sender_student_name || msg.sender_name || msg.sender_guest_name || "ผู้ใช้";

                    return (
                      <div key={msg.id} className={`flex ${isMe ? "justify-end" : "justify-start"}`}>
                        <div className={`max-w-[75%] ${isMe ? "order-1" : ""}`}>
                          {!isMe && (
                            <p className="text-[10px] text-muted-foreground mb-0.5 ml-1 font-medium">{senderName}</p>
                          )}
                          <div
                            className={`px-3.5 py-2 rounded-2xl text-sm leading-relaxed break-words ${
                              isMe
                                ? "bg-primary text-primary-foreground rounded-br-md"
                                : "bg-card text-foreground rounded-bl-md border border-border"
                            }`}
                          >
                            {msg.content}
                          </div>
                          <p className={`text-[10px] text-muted-foreground mt-0.5 ${isMe ? "text-right mr-1" : "ml-1"}`}>
                            {formatTime(msg.created_at)}
                            {isMe && msg.is_read && " ✓"}
                          </p>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              {/* Message Input */}
              <div className="px-3 py-2.5 border-t border-border bg-card shrink-0">
                {sendError && <p role="alert" className="mb-1.5 text-sm font-medium text-destructive">{sendError}</p>}
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={newMessage}
                    onChange={(e) => setNewMessage(e.target.value)}
                    onKeyDown={handleKeyDown}
                    placeholder="พิมพ์ข้อความ..."
                    aria-label="พิมพ์ข้อความ"
                    className="flex-1 px-3.5 py-2 text-sm rounded-xl border border-border bg-muted text-foreground placeholder-muted-foreground focus:bg-card focus:border-primary dark:focus:border-primary/30 focus:ring-1 focus:ring-primary outline-none transition-colors"
                    maxLength={2000}
                    disabled={sending}
                  />
                  <button
                    onClick={sendMessage}
                    disabled={!newMessage.trim() || sending}
                    className="p-2 rounded-xl bg-primary text-primary-foreground disabled:opacity-40 transition-all shrink-0"
                    aria-label="ส่งข้อความ"
                  >
                    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
                    </svg>
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      )}
    </>
  );
}
