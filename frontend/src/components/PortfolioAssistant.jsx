import { useEffect, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Maximize2,
  Minimize2,
  RotateCcw,
  Send,
  X,
} from 'lucide-react';
import LottieRobot from './LottieRobot';

function AiOrbIcon({ size = 24 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M12 2.75L14.15 8.85L20.25 11L14.15 13.15L12 19.25L9.85 13.15L3.75 11L9.85 8.85L12 2.75Z"
        fill="currentColor"
      />
      <circle cx="18.5" cy="5" r="1.5" fill="currentColor" opacity="0.85" />
      <circle cx="5.5" cy="18" r="1.25" fill="currentColor" opacity="0.7" />
    </svg>
  );
}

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
    assistantName: 'Byte AI',
    tagline: `${fullName}'s Portfolio & Career Assistant`,
    starterPrompts: DEFAULT_PROMPTS,
    provider: 'portfolio-fallback',
  });

  const buildWelcome = (name) => ({
    role: 'assistant',
    content: `Hi! I'm **${name}** — ask me about ${fullName}'s MERN stack skills, Handshake AI contributions, projects, education, certifications, or how to contact him.`,
  });

  const [messages, setMessages] = useState(() => [buildWelcome('Byte AI')]);

  const panelRef = useRef(null);
  const scrollEndRef = useRef(null);
  const inputRef = useRef(null);
  const typingTimerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (typingTimerRef.current) clearInterval(typingTimerRef.current);
    };
  }, []);

  useEffect(() => {
    let active = true;
    fetch('/api/ai-config')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data) return;
        const nextName = data.assistantName || 'Byte AI';
        setConfig({
          assistantName: nextName,
          tagline: data.tagline || `${fullName}'s Portfolio & Career Assistant`,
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
    const onPointerDown = (e) => {
      if (panelRef.current && !panelRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    const rafId = requestAnimationFrame(() => {
      document.addEventListener('pointerdown', onPointerDown);
    });
    const timer = setTimeout(() => inputRef.current?.focus(), 80);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('pointerdown', onPointerDown);
      clearTimeout(timer);
    };
  }, [open]);

  const isTyping = messages.some((m) => m.isTyping);

  const typeOutReply = (fullText) => {
    if (typingTimerRef.current) {
      clearInterval(typingTimerRef.current);
      typingTimerRef.current = null;
    }

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced || !fullText) {
      setMessages((prev) => [...prev, { role: 'assistant', content: fullText }]);
      return;
    }

    let cursor = 0;
    const typingId = `${Date.now()}-${Math.random()}`;
    setMessages((prev) => [
      ...prev,
      { id: typingId, role: 'assistant', content: '', isTyping: true },
    ]);

    const stepSize = Math.max(2, Math.ceil(fullText.length / 95));
    typingTimerRef.current = setInterval(() => {
      cursor = Math.min(fullText.length, cursor + stepSize);
      const slice = fullText.slice(0, cursor);
      const done = cursor >= fullText.length;

      setMessages((prev) =>
        prev.map((m) =>
          m.id === typingId ? { ...m, content: slice, isTyping: !done } : m
        )
      );

      if (done) {
        clearInterval(typingTimerRef.current);
        typingTimerRef.current = null;
      }
    }, 18);
  };

  const sendQuestion = async (rawText) => {
    const question = (rawText ?? input).trim();
    if (!question || loading || isTyping) return;

    const nextMessages = [...messages, { role: 'user', content: question }];
    setMessages(nextMessages);
    setInput('');
    if (inputRef.current) {
      inputRef.current.style.height = 'auto';
    }
    setLoading(true);

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: nextMessages }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to get response');
      setLoading(false);
      typeOutReply(json.reply || '');
    } catch (err) {
      setLoading(false);
      typeOutReply(`Sorry, I ran into an issue: ${err.message}. Please try again.`);
    }
  };

  const resetChat = () => {
    if (typingTimerRef.current) {
      clearInterval(typingTimerRef.current);
      typingTimerRef.current = null;
    }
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
          className="ai-bot-launcher"
          onClick={() => setOpen(true)}
          aria-label={`Hi! Ask ${config.assistantName}`}
        >
          <span className="ai-speech-bubble" aria-hidden="true">
            <span className="ai-speech-dot" />
            <span>
              Hi! Ask <strong>{config.assistantName}</strong>
            </span>
          </span>
          <span className="ai-bot-stage" aria-hidden="true">
            <LottieRobot width={84} height={108} className="ai-bot-lottie" />
          </span>
        </button>
      )}

      {open && (
        <section
          ref={panelRef}
          className={`ai-panel ${expanded ? 'is-expanded' : ''}`}
          role="dialog"
          aria-label={`${config.assistantName} Assistant`}
        >
          <header className="ai-panel-header">
            <div className="ai-panel-identity">
              <div className="ai-avatar ai-avatar-lottie" aria-hidden="true">
                <LottieRobot width={34} height={42} />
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
                    <AiOrbIcon size={13} />
                  </div>
                  <div className="ai-msg ai-msg-bot">
                    <FormattedMessage text={msg.content} />
                    {msg.isTyping ? (
                      <span className="ai-typing-caret" aria-hidden="true" />
                    ) : (
                      <button
                        type="button"
                        className="ai-copy-btn"
                        onClick={() => copyMessage(msg.content, idx)}
                        aria-label="Copy response"
                        title="Copy response"
                      >
                        {copiedIdx === idx ? <Check size={12} /> : <Copy size={12} />}
                      </button>
                    )}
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
                  <AiOrbIcon size={13} />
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
              placeholder={`Ask about ${fullName}'s skills or projects...`}
              value={input}
              onChange={(e) => {
                setInput(e.target.value);
                e.target.style.height = 'auto';
                e.target.style.height = `${Math.min(e.target.scrollHeight, 92)}px`;
              }}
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
              disabled={loading || isTyping || !input.trim()}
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
