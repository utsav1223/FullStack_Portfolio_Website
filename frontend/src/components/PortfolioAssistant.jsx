import { useEffect, useRef, useState } from 'react';
import { Bot, RotateCcw, Send, Sparkles, X } from 'lucide-react';

const STARTER_PROMPTS = [
  'Summarize his MERN & technical skills',
  'Tell me about his Handshake AI experience',
  'Highlight his best full-stack projects',
  'Education, certifications & contact info',
];

function renderInlineFormatting(text) {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return <strong key={idx}>{part.slice(2, -2)}</strong>;
    }
    if (part.startsWith('`') && part.endsWith('`')) {
      return (
        <code key={idx} className="ai-inline-code">
          {part.slice(1, -1)}
        </code>
      );
    }
    return part;
  });
}

function FormattedMessage({ text }) {
  const lines = (text || '').split('\n');
  const blocks = [];
  let currentBullets = [];

  const flushBullets = () => {
    if (currentBullets.length > 0) {
      blocks.push({ type: 'list', items: currentBullets });
      currentBullets = [];
    }
  };

  for (const line of lines) {
    const trimmed = line.trim();
    if (/^[-*•]\s+/.test(trimmed)) {
      currentBullets.push(trimmed.replace(/^[-*•]\s+/, ''));
    } else {
      flushBullets();
      if (trimmed.length > 0) {
        blocks.push({ type: 'p', text: trimmed });
      }
    }
  }
  flushBullets();

  return (
    <div className="ai-formatted-msg">
      {blocks.map((block, bIdx) =>
        block.type === 'list' ? (
          <ul key={bIdx} className="ai-msg-list">
            {block.items.map((item, iIdx) => (
              <li key={iIdx}>{renderInlineFormatting(item)}</li>
            ))}
          </ul>
        ) : (
          <p key={bIdx}>{renderInlineFormatting(block.text)}</p>
        )
      )}
    </div>
  );
}

export default function PortfolioAssistant({ portfolio }) {
  const fullName = portfolio?.header?.fullName || 'Utsav';
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState([
    {
      role: 'assistant',
      content: `Hi! I'm **${fullName}'s Portfolio Assistant**. Ask me about his MERN stack skills, Handshake AI contributions, projects, education, certifications, or how to contact him.`,
    },
  ]);

  const scrollEndRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    scrollEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading, open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    const timer = setTimeout(() => inputRef.current?.focus(), 80);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      clearTimeout(timer);
    };
  }, [open]);

  const sendQuestion = async (rawText) => {
    const question = (rawText ?? input).trim();
    if (!question || loading) return;

    const nextMessages = [...messages, { role: 'user', content: question }];
    setMessages(nextMessages);
    setInput('');
    setLoading(true);

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: nextMessages }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to get response');
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', content: json.reply },
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: `Sorry, I ran into an issue: ${err.message}. Please try again.`,
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const resetChat = () => {
    setMessages([
      {
        role: 'assistant',
        content: `Hi! I'm **${fullName}'s Portfolio Assistant**. Ask me about his MERN stack skills, Handshake AI contributions, projects, education, certifications, or how to contact him.`,
      },
    ]);
  };

  return (
    <>
      {!open && (
        <button
          type="button"
          className="ai-fab"
          onClick={() => setOpen(true)}
          aria-label="Open AI Portfolio Assistant"
        >
          <span className="ai-fab-pulse" aria-hidden="true" />
          <Sparkles size={16} aria-hidden="true" />
          <span>Ask AI</span>
        </button>
      )}

      {open && (
        <section
          className="ai-panel"
          role="dialog"
          aria-label={`${fullName} AI Portfolio Assistant`}
        >
          <header className="ai-panel-header">
            <div className="ai-panel-identity">
              <div className="ai-avatar" aria-hidden="true">
                <Bot size={18} />
              </div>
              <div>
                <h2 className="ai-panel-title">Ask {fullName}&apos;s AI</h2>
                <p className="ai-panel-subtitle">
                  <span className="ai-online-dot" aria-hidden="true" />
                  Portfolio &amp; Resume Assistant
                </p>
              </div>
            </div>

            <div className="ai-panel-controls">
              <button
                type="button"
                className="ai-icon-btn"
                onClick={resetChat}
                title="Reset conversation"
                aria-label="Reset conversation"
              >
                <RotateCcw size={15} />
              </button>
              <button
                type="button"
                className="ai-icon-btn"
                onClick={() => setOpen(false)}
                title="Close assistant"
                aria-label="Close assistant"
              >
                <X size={16} />
              </button>
            </div>
          </header>

          <div className="ai-messages">
            {messages.map((msg, idx) => (
              <div
                key={idx}
                className={`ai-msg ${msg.role === 'user' ? 'ai-msg-user' : 'ai-msg-bot'}`}
              >
                {msg.role === 'assistant' ? (
                  <FormattedMessage text={msg.content} />
                ) : (
                  <span>{msg.content}</span>
                )}
              </div>
            ))}

            {messages.length === 1 && !loading && (
              <div className="ai-suggestions" aria-label="Suggested questions">
                {STARTER_PROMPTS.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    className="ai-suggestion-chip"
                    onClick={() => sendQuestion(prompt)}
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            )}

            {loading && (
              <div className="ai-msg ai-msg-bot ai-typing" aria-label="Thinking">
                <span />
                <span />
                <span />
              </div>
            )}

            <div ref={scrollEndRef} />
          </div>

          <form
            className="ai-input-bar"
            onSubmit={(e) => {
              e.preventDefault();
              sendQuestion();
            }}
          >
            <textarea
              ref={inputRef}
              className="ai-input"
              rows={1}
              placeholder={`Ask anything about ${fullName}'s work...`}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  sendQuestion();
                }
              }}
            />
            <button
              type="submit"
              className="ai-send-btn"
              disabled={loading || !input.trim()}
              aria-label="Send message"
            >
              <Send size={15} />
            </button>
          </form>
        </section>
      )}
    </>
  );
}
