import { Bot, ArrowUpRight } from "lucide-react";
import { useState, useRef, useEffect } from "react";
import { cn } from "../../lib/utils";
import { api } from "../../lib/api";

const INITIAL_MESSAGES = [
  {
    id: "1",
    role: "assistant",
    content: "Heavy congestion expected on DND Flyway in the next 33 minutes. I recommend taking Connaught Place via NH-48. Estimated time savings: **12 minutes**. FASTag eligible on recommended route.",
    ts: new Date().toISOString(),
  },
];

const QUICK_CHIPS = [
  "Is Connaught Place jammed?",
  "Best route Airport to CP?",
  "Any accidents right now?",
  "Signal timing at DND Flyway?",
];

export default function ChatAssistant() {
  const [messages, setMessages] = useState(INITIAL_MESSAGES);
  const [input, setInput] = useState("");
  const [isTyping, setIsTyping] = useState(false);
  const messagesEndRef = useRef(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isTyping]);

  const handleSend = async (text) => {
    if (!text.trim()) return;

    const userMsg = { id: Date.now().toString(), role: "user", content: text, ts: new Date().toISOString() };
    setMessages(prev => [...prev, userMsg]);
    setInput("");
    setIsTyping(true);

    try {
      const res = await api.chatbot(text);
      const reply = res.data?.response || "I'm analysing the live traffic data. Please try again in a moment.";
      setMessages(prev => [...prev, {
        id: (Date.now() + 1).toString(),
        role: "assistant",
        content: reply,
        ts: new Date().toISOString(),
      }]);
    } catch {
      setMessages(prev => [...prev, {
        id: (Date.now() + 1).toString(),
        role: "assistant",
        content: "Unable to reach the traffic AI right now. Please ensure the backend is running on port 5000.",
        ts: new Date().toISOString(),
      }]);
    } finally {
      setIsTyping(false);
    }
  };

  return (
    <div className="bg-[var(--bg-card)] border border-[var(--bg-border)] rounded-lg p-5 flex flex-col h-full">
      <div className="flex items-center gap-2 text-white font-medium mb-4 pb-4 border-b border-[var(--bg-border)]">
        <Bot size={18} className="text-[var(--color-ai)]" />
        <h2 className="uppercase tracking-wider text-sm font-mono">AI Traffic Assistant</h2>
      </div>

      <div className="flex-1 overflow-y-auto flex flex-col gap-4 mb-4 pr-2 custom-scrollbar">
        {messages.map((msg) => (
          <div key={msg.id} className={cn("flex w-full", msg.role === 'user' ? 'justify-end' : 'justify-start')}>
            <div className={cn(
              "max-w-[85%] rounded-lg p-3 text-sm leading-relaxed",
              msg.role === 'user'
                ? "bg-blue-600 text-white rounded-br-none"
                : "bg-[var(--bg-base)] border border-[var(--bg-border)] text-gray-200 rounded-bl-none"
            )}>
              {msg.content.split('**').map((part, i) =>
                i % 2 === 1 ? <strong key={i} className="text-white">{part}</strong> : part
              )}
            </div>
          </div>
        ))}
        {isTyping && (
          <div className="flex w-full justify-start">
            <div className="bg-[var(--bg-base)] border border-[var(--bg-border)] rounded-lg rounded-bl-none p-3 px-4">
              <div className="flex gap-1">
                <div className="w-1.5 h-1.5 bg-gray-500 rounded-full animate-bounce [animation-delay:-0.3s]"></div>
                <div className="w-1.5 h-1.5 bg-gray-500 rounded-full animate-bounce [animation-delay:-0.15s]"></div>
                <div className="w-1.5 h-1.5 bg-gray-500 rounded-full animate-bounce"></div>
              </div>
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      <div className="mt-auto flex flex-col gap-3">
        <div className="flex flex-wrap gap-2">
          {QUICK_CHIPS.map(chip => (
            <button
              key={chip}
              onClick={() => handleSend(chip)}
              className="text-xs bg-[var(--bg-base)] border border-[var(--bg-border)] hover:border-blue-500/50 hover:bg-blue-900/10 text-gray-300 px-3 py-1.5 rounded-full transition-colors whitespace-nowrap"
            >
              {chip}
            </button>
          ))}
        </div>
        <div className="relative">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleSend(input)}
            placeholder="Ask about traffic, routes, or tolls…"
            className="w-full bg-[var(--bg-base)] border border-[var(--bg-border)] focus:border-[var(--color-ai)] focus:outline-none rounded-lg pl-4 pr-24 py-3 text-sm text-white transition-colors"
          />
          <button
            onClick={() => handleSend(input)}
            disabled={!input.trim() || isTyping}
            className="absolute right-2 top-2 bottom-2 bg-[var(--color-ai)] hover:bg-blue-500 text-white text-xs font-bold px-3 rounded flex items-center gap-1 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Ask <ArrowUpRight size={14} />
          </button>
        </div>
      </div>
    </div>
  );
}
