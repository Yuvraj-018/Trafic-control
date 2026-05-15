import { useState, useRef, useEffect } from "react";
import { MessageCircle, X, Bot, ArrowUpRight, Minus } from "lucide-react";
import { cn } from "../../lib/utils";
import { api } from "../../lib/api";

const INITIAL_MESSAGES = [
  {
    id: "1",
    role: "assistant",
    content: "Heavy congestion on DND Flyway in next 33 min. Take NH-48 via Connaught Place — saves **12 minutes**. FASTag eligible.",
    ts: new Date().toISOString(),
  },
];

const QUICK_CHIPS = [
  "Is Connaught Place jammed?",
  "Best route Airport → CP?",
  "Any accidents right now?",
  "Signal timing DND Flyway?",
];

export default function FloatingChatAssistant() {
  const [open,      setOpen]      = useState(false);
  const [messages,  setMessages]  = useState(INITIAL_MESSAGES);
  const [input,     setInput]     = useState("");
  const [isTyping,  setIsTyping]  = useState(false);
  const [unread,    setUnread]    = useState(0);
  const messagesEndRef = useRef(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isTyping]);

  useEffect(() => {
    if (!open && messages.length > 1) setUnread(prev => prev + 1);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [messages.length]);

  const handleOpen = () => { setOpen(true); setUnread(0); };

  const handleSend = async (text) => {
    if (!text.trim()) return;
    const userMsg = { id: Date.now().toString(), role: "user", content: text, ts: new Date().toISOString() };
    setMessages(prev => [...prev, userMsg]);
    setInput("");
    setIsTyping(true);
    try {
      const res = await api.chatbot(text);
      const reply = res.data?.response || "Analysing live traffic data — try again in a moment.";
      setMessages(prev => [...prev, { id: (Date.now()+1).toString(), role: "assistant", content: reply, ts: new Date().toISOString() }]);
    } catch {
      setMessages(prev => [...prev, { id: (Date.now()+1).toString(), role: "assistant", content: "Backend unreachable. Ensure Flask is running on port 5000.", ts: new Date().toISOString() }]);
    } finally {
      setIsTyping(false);
    }
  };

  return (
    <div className="fixed bottom-6 right-6 z-[9998] flex flex-col items-end gap-3">

      {/* ── Chat Panel ── */}
      <div
        className={cn(
          "w-[360px] bg-[var(--bg-card)] border border-[var(--bg-border)] rounded-2xl shadow-2xl flex flex-col overflow-hidden transition-all duration-200 origin-bottom-right",
          open
            ? "opacity-100 scale-100 pointer-events-auto"
            : "opacity-0 scale-95 pointer-events-none"
        )}
        style={{ height: 480 }}
      >
        {/* Header */}
        <div className="flex items-center gap-2 px-4 py-3 bg-[var(--bg-sidebar)] border-b border-[var(--bg-border)] shrink-0">
          <Bot size={16} className="text-blue-400" />
          <span className="text-sm font-mono font-bold text-white uppercase tracking-wider flex-1">AI Traffic Assistant</span>
          <button onClick={() => setOpen(false)} className="text-[var(--text-muted)] hover:text-white transition-colors p-1">
            <Minus size={15} />
          </button>
          <button onClick={() => setOpen(false)} className="text-[var(--text-muted)] hover:text-red-400 transition-colors p-1">
            <X size={15} />
          </button>
        </div>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto flex flex-col gap-3 p-4 min-h-0">
          {messages.map((msg) => (
            <div key={msg.id} className={cn("flex w-full", msg.role === "user" ? "justify-end" : "justify-start")}>
              <div className={cn(
                "max-w-[85%] rounded-xl px-3 py-2 text-xs leading-relaxed",
                msg.role === "user"
                  ? "bg-blue-600 text-white rounded-br-none"
                  : "bg-[var(--bg-base)] border border-[var(--bg-border)] text-gray-200 rounded-bl-none"
              )}>
                {msg.content.split("**").map((part, i) =>
                  i % 2 === 1 ? <strong key={i} className="text-white">{part}</strong> : part
                )}
              </div>
            </div>
          ))}
          {isTyping && (
            <div className="flex justify-start">
              <div className="bg-[var(--bg-base)] border border-[var(--bg-border)] rounded-xl rounded-bl-none px-3 py-2">
                <div className="flex gap-1">
                  <div className="w-1.5 h-1.5 bg-gray-500 rounded-full animate-bounce [animation-delay:-0.3s]" />
                  <div className="w-1.5 h-1.5 bg-gray-500 rounded-full animate-bounce [animation-delay:-0.15s]" />
                  <div className="w-1.5 h-1.5 bg-gray-500 rounded-full animate-bounce" />
                </div>
              </div>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Quick chips + input */}
        <div className="px-3 pb-3 pt-2 border-t border-[var(--bg-border)] flex flex-col gap-2 shrink-0">
          <div className="flex flex-wrap gap-1.5">
            {QUICK_CHIPS.map(chip => (
              <button
                key={chip}
                onClick={() => handleSend(chip)}
                className="text-[10px] bg-[var(--bg-base)] border border-[var(--bg-border)] hover:border-blue-500/50 hover:bg-blue-900/10 text-gray-300 px-2.5 py-1 rounded-full transition-colors whitespace-nowrap"
              >
                {chip}
              </button>
            ))}
          </div>
          <div className="relative">
            <input
              type="text"
              value={input}
              onChange={e => setInput(e.target.value)}
              onKeyDown={e => e.key === "Enter" && handleSend(input)}
              placeholder="Ask about traffic, routes, tolls…"
              className="w-full bg-[var(--bg-base)] border border-[var(--bg-border)] focus:border-blue-500 focus:outline-none rounded-lg pl-3 pr-16 py-2 text-xs text-white transition-colors"
            />
            <button
              onClick={() => handleSend(input)}
              disabled={!input.trim() || isTyping}
              className="absolute right-1.5 top-1.5 bottom-1.5 bg-blue-600 hover:bg-blue-500 disabled:opacity-40 text-white text-[10px] font-bold px-2.5 rounded flex items-center gap-1 transition-colors"
            >
              Ask <ArrowUpRight size={11} />
            </button>
          </div>
        </div>
      </div>

      {/* ── Floating Button ── */}
      <button
        onClick={open ? () => setOpen(false) : handleOpen}
        className="w-12 h-12 rounded-full bg-blue-600 hover:bg-blue-500 shadow-lg flex items-center justify-center transition-all duration-200 hover:scale-110 relative"
      >
        {open
          ? <X size={20} className="text-white" />
          : <MessageCircle size={20} className="text-white" />
        }
        {!open && unread > 0 && (
          <span className="absolute -top-1 -right-1 w-5 h-5 bg-red-500 rounded-full text-[10px] font-bold text-white flex items-center justify-center">
            {unread}
          </span>
        )}
      </button>
    </div>
  );
}
