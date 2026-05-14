import { Bot, ArrowUpRight, Loader2 } from "lucide-react";
import { useState, useRef, useEffect } from "react";
import { cn } from "../../lib/utils";

const INITIAL_MESSAGES = [
  { 
    id: "1", 
    role: "assistant", 
    content: "Heavy congestion expected on MG Road in the next 45 minutes. I recommend taking Ramghat Road via GT Road. Estimated time savings: **12 minutes**. No toll plazas on alternate route.",
    ts: new Date().toISOString()
  }
];

const QUICK_CHIPS = ["Best route to Agra?", "Toll-free routes?", "MG Road ETA?"];

export default function ChatAssistant() {
  const [messages, setMessages] = useState(INITIAL_MESSAGES);
  const [input, setInput] = useState("");
  const [isTyping, setIsTyping] = useState(false);
  const messagesEndRef = useRef(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, isTyping]);

  const handleSend = (text) => {
    if (!text.trim()) return;
    
    const userMsg = { id: Date.now().toString(), role: "user", content: text, ts: new Date().toISOString() };
    setMessages(prev => [...prev, userMsg]);
    setInput("");
    setIsTyping(true);

    // Mock API response delay
    setTimeout(() => {
      const aiMsg = { 
        id: (Date.now() + 1).toString(), 
        role: "assistant", 
        content: "I've analyzed the real-time data. That route is currently showing moderate traffic, but clear conditions after 10km.", 
        ts: new Date().toISOString() 
      };
      setMessages(prev => [...prev, aiMsg]);
      setIsTyping(false);
    }, 1500);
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
              {/* Simple bold markdown parsing for demo */}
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
        <div className="flex gap-2">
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
            placeholder="Ask about traffic, routes, or tolls..."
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
