import { useEffect, useRef, useState } from 'react';
import {
  Bot,
  Check,
  Copy,
  Maximize2,
  Minimize2,
  RotateCcw,
  Send,
  Sparkles,
  X,
} from 'lucide-react';

const DEFAULT_PROMPTS = [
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

export default function PortfolioAssistant({ portfolio, aiConfigRefreshKey }) {
  const fullName = portfolio?.header?.fullName || 'Utsav';
  const [open, setOpen] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [copiedIdx, setCopiedIdx] = useState(-1);
  const [config, setConfig] = useState({
    assistantName: `${fullName}'s AI`,
    tagline: 'Portfolio & Career Assistant',
    starterPrompts: DEFAULT_PROMPTS,
    provider: 'portfolio-fallback',
  });

  const buildWelcome = (name) => ({
    role: 'assistant',
    content: `Hi! I'm **${name}** — ask me about ${fullName}'s MERN stack skills, Handshake AI contributions, projects, education, certifications, or how to contact him.`,
  });

  const [messages, setMessages] = useState(() => [buildWelcome(`${fullName}'s AI`)]);

  const scrollEndRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    let active = true;
    fetch('/api/ai-config')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data) return;
        const nextName = data.assistantName || `${fullName}'s AI`;
        setConfig({
          assistantName: nextName,
          tagline: data.tagline || 'Portfolio & Career Assistant',
          starterPrompts:
            data.starterPrompts && data.starterPrompts.length > 0
              ? data.starterPrompts
              : DEFAULT_PROMPTS,
          provider: data.provider || 'portfolio-fallback',
        });
        setMessages((prev) =>
          prev.length === 1 ? [buildWelcome(nextName)] : prev
        );
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [fullName, aiConfigRefreshKey]);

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
    setMessages([buildWelcome(config.assistantName)]);
  };

  const copyMessage = async (text, idx) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedIdx(idx);
      setTimeout(() => setCopiedIdx(-1), 1600);
    } catch {
      // Clipboard blocked
    }
  };

  const providerLabel =
    config.provider === 'gemini'
      ? 'Gemini AI'
      : config.provider === 'groq'
        ? 'Llama AI'
        : 'Portfolio AI';

  return (
    <>
      {!open && (
        <button
          type="button"
          className="ai-fab"
          onClick={() => setOpen(true)}
          aria-label="Open AI Portfolio Assistant"
        >
          <span className="ai-fab-badge" aria-hidden="true">
            <Bot size={17} />
          </span>
          <span className="ai-fab-text">
            <span className="ai-fab-label">Ask {fullName}&apos;s AI</span>
            <span className="ai-fab-sub">Recruiter Q&amp;A</span>
          </span>
          <span className="ai-fab-pulse" aria-hidden="true" />
        </button>
      )}

      {open && (
        <section
          className={`ai-panel ${expanded ? 'is-expanded' : ''}`}
          role="dialog"
          aria-label={`${config.assistantName} Assistant`}
        >
          <header className="ai-panel-header">
            <div className="ai-panel-identity">
              <div className="ai-avatar" aria-hidden="true">
                <Bot size={18} />
              </div>
              <div>
                <div className="ai-panel-title-row">
                  <h2 className="ai-panel-title">{config.assistantName}</h2>
                  <span className="ai-provider-badge">{providerLabel}</span>
                </div>
                <p className="ai-panel-subtitle">
                  <span className="ai-online-dot" aria-hidden="true" />
                  {config.tagline}
                </p>
              </div>
            </div>

            <div className="ai-panel-controls">
              <button
                type="button"
                className="ai-icon-btn"
                onClick={() => setExpanded((v) => !v)}
                title={expanded ? 'Compact view' : 'Expand view'}
                aria-label={expanded ? 'Compact view' : 'Expand view'}
              >
                {expanded ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
              </button>
              <button
                type="button"
                className="ai-icon-btn"
                onClick={resetChat}
                title="Reset conversation"
                aria-label="Reset conversation"
              >
                <RotateCcw size={14} />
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
            {messages.map((msg, idx) =>
              msg.role === 'assistant' ? (
                <div key={idx} className="ai-msg-row-bot">
                  <div className="ai-msg-mini-avatar" aria-hidden="true">
                    <Sparkles size={12} />
                  </div>
                  <div className="ai-msg ai-msg-bot">
                    <FormattedMessage text={msg.content} />
                    <button
                      type="button"
                      className="ai-copy-btn"
                      onClick={() => copyMessage(msg.content, idx)}
                      aria-label="Copy response"
                      title="Copy response"
                    >
                      {copiedIdx === idx ? <Check size={12} /> : <Copy size={12} />}
                    </button>
                  </div>
                </div>
              ) : (
                <div key={idx} className="ai-msg ai-msg-user">
                  <span>{msg.content}</span>
                </div>
              )
            )}

            {messages.length === 1 && !loading && (
              <div className="ai-suggestions" aria-label="Suggested questions">
                {config.starterPrompts.map((prompt) => (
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
              <div className="ai-msg-row-bot">
                <div className="ai-msg-mini-avatar" aria-hidden="true">
                  <Sparkles size={12} />
                </div>
                <div className="ai-msg ai-msg-bot ai-typing" aria-label="Thinking">
                  <span />
                  <span />
                  <span />
                </div>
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
              maxLength={600}
              placeholder={`Ask about ${fullName}'s skills, projects, or experience...`}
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
