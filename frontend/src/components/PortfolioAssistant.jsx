import { useEffect, useRef, useState } from 'react';
import {
  Calendar,
  Check,
  CheckCircle2,
  Copy,
  Mail,
  Maximize2,
  Minimize2,
  Phone,
  RotateCcw,
  Send,
  X,
} from 'lucide-react';
import LottieRobot from './LottieRobot';
import { safeHref } from '../utils/safeHref';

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

function AutomationActionCard({ initialDraft, fullName, onDone }) {
  const [form, setForm] = useState(() => ({
    type: initialDraft?.type || 'meeting',
    name: initialDraft?.name || '',
    email: initialDraft?.email || '',
    phone: initialDraft?.phone || '',
    company: initialDraft?.company || '',
    preferredDate: initialDraft?.preferredDate || '',
    preferredTime: initialDraft?.preferredTime || '',
    timezone: initialDraft?.timezone || 'IST',
    topic: initialDraft?.topic || '',
  }));
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);

  const updateField = (field, val) => setForm((prev) => ({ ...prev, [field]: val }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await fetch('/api/automations/execute', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Could not submit request.');
      setResult(json);
      if (onDone) onDone(json, form);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  if (result) {
    return (
      <div className="ai-action-card ai-action-card--done">
        <div className="ai-action-head">
          <CheckCircle2 size={16} color="#22c55e" />
          <strong>Request Confirmed!</strong>
        </div>
        <p className="ai-action-meta">
          {result.summary || `Sent to ${fullName} and saved to his portfolio Inbox.`}
        </p>
        {safeHref(result.meetingLink) && (
          <a
            href={safeHref(result.meetingLink)}
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-primary btn-sm"
            style={{ width: 'fit-content' }}
          >
            Open Meeting / Booking Link
          </a>
        )}
      </div>
    );
  }

  const submitLabel =
    form.type === 'meeting'
      ? 'Confirm & Schedule Meeting'
      : form.type === 'callback'
        ? 'Confirm & Request Call'
        : `Send Email to ${fullName.split(' ')[0] || 'Utsav'}`;

  return (
    <form className="ai-action-card" onSubmit={handleSubmit}>
      <div className="ai-action-tabs">
        {[
          { id: 'meeting', label: 'Meeting', Icon: Calendar },
          { id: 'callback', label: 'Call', Icon: Phone },
          { id: 'email', label: 'Email', Icon: Mail },
        ].map(({ id, label, Icon }) => (
          <button
            key={id}
            type="button"
            className={`ai-action-tab ${form.type === id ? 'is-active' : ''}`}
            onClick={() => updateField('type', id)}
          >
            <Icon size={12} />
            {label}
          </button>
        ))}
      </div>

      <div className="ai-action-grid">
        <input
          type="text"
          className="ai-action-input"
          placeholder="Your Name *"
          value={form.name}
          onChange={(e) => updateField('name', e.target.value)}
          required
        />
        <input
          type="email"
          className="ai-action-input"
          placeholder={form.type === 'callback' ? 'Email (optional)' : 'Work Email *'}
          value={form.email}
          onChange={(e) => updateField('email', e.target.value)}
          required={form.type !== 'callback'}
        />
        <input
          type="tel"
          className="ai-action-input"
          placeholder={form.type === 'callback' ? 'Phone Number *' : 'Phone (optional)'}
          value={form.phone}
          onChange={(e) => updateField('phone', e.target.value)}
          required={form.type === 'callback'}
        />
        <input
          type="text"
          className="ai-action-input"
          placeholder="Company / Role"
          value={form.company}
          onChange={(e) => updateField('company', e.target.value)}
        />
      </div>

      {form.type !== 'email' && (
        <div className="ai-action-grid">
          <input
            type="date"
            className="ai-action-input"
            value={form.preferredDate}
            onChange={(e) => updateField('preferredDate', e.target.value)}
          />
          <input
            type="time"
            className="ai-action-input"
            value={form.preferredTime}
            onChange={(e) => updateField('preferredTime', e.target.value)}
          />
        </div>
      )}

      <textarea
        className="ai-action-input ai-action-textarea"
        rows={2}
        placeholder="Role, agenda, or message..."
        value={form.topic}
        onChange={(e) => updateField('topic', e.target.value)}
      />

      {error && <div className="ai-action-error">{error}</div>}

      <button type="submit" className="btn btn-primary btn-sm" disabled={submitting}>
        {submitting ? 'Submitting...' : submitLabel}
      </button>
    </form>
  );
}

export default function PortfolioAssistant({ portfolio, aiConfigRefreshKey }) {
  const fullName = portfolio?.header?.fullName || 'Utsav';
  const firstName = fullName.split(' ')[0] || 'Utsav';
  const [open, setOpen] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [copiedIdx, setCopiedIdx] = useState(-1);
  const [pitchIdx, setPitchIdx] = useState(0);
  const [launcherPaused, setLauncherPaused] = useState(false);
  const [config, setConfig] = useState({
    assistantName: 'Byte AI',
    tagline: `${fullName}'s Portfolio & Career Assistant`,
    starterPrompts: DEFAULT_PROMPTS,
    provider: 'portfolio-fallback',
  });

  const buildWelcome = (name) => ({
    role: 'assistant',
    content: `Hi! I'm **${name}**, ${firstName}'s AI Portfolio Assistant. You can ask me anything about his **MERN projects**, **Handshake AI work**, **skills**, **education**, or **why he fits your team**!`,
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
        const rawName = (data.assistantName || '').trim();
        const nextName = !rawName || /gemini/i.test(rawName) ? 'Byte AI' : rawName;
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

  const typeOutReply = (fullText, actionDraft = null) => {
    if (typingTimerRef.current) {
      clearInterval(typingTimerRef.current);
      typingTimerRef.current = null;
    }

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced || !fullText) {
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', content: fullText, actionDraft },
      ]);
      return;
    }

    let cursor = 0;
    const typingId = `${Date.now()}-${Math.random()}`;
    setMessages((prev) => [
      ...prev,
      { id: typingId, role: 'assistant', content: '', isTyping: true, actionDraft: null },
    ]);

    const stepSize = Math.max(2, Math.ceil(fullText.length / 95));
    typingTimerRef.current = setInterval(() => {
      cursor = Math.min(fullText.length, cursor + stepSize);
      const slice = fullText.slice(0, cursor);
      const done = cursor >= fullText.length;

      setMessages((prev) =>
        prev.map((m) =>
          m.id === typingId
            ? {
                ...m,
                content: slice,
                isTyping: !done,
                actionDraft: done ? actionDraft : null,
              }
            : m
        )
      );

      if (done) {
        clearInterval(typingTimerRef.current);
        typingTimerRef.current = null;
      }
    }, 18);
  };

  const openQuickAction = (actionType) => {
    const labelMap = {
      meeting: 'Schedule a meeting',
      callback: 'Request a phone callback',
      email: `Send an email to ${firstName}`,
    };
    setMessages((prev) => [
      ...prev,
      { role: 'user', content: labelMap[actionType] || 'Contact Utsav' },
      {
        role: 'assistant',
        content: `Sure! Fill in your details below and click confirm — I'll handle the rest with **${firstName}** right away.`,
        actionDraft: {
          type: actionType,
          name: '',
          email: '',
          phone: '',
          company: '',
          preferredDate: '',
          preferredTime: '',
          timezone: 'IST',
          topic: '',
        },
      },
    ]);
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
      typeOutReply(json.reply || '', json.actionDraft || null);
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

  const assistantTitle = config.assistantName || 'Byte AI';
  const badgeLabel =
    assistantTitle.toLowerCase() === 'byte ai' ? 'Smart AI' : 'Byte AI';

  const recruiterPitches = [
    {
      lead: `Hi! I'm ${firstName}'s `,
      highlight: assistantTitle,
      tail: ' — ask me anything',
    },
    {
      lead: 'Hiring for SWE? ',
      highlight: 'Ask his MERN & API impact',
      tail: '',
    },
    {
      lead: 'Curious about ',
      highlight: 'Handshake AI ($800+)',
      tail: '?',
    },
    {
      lead: 'Get a quick ',
      highlight: '30-sec recruiter pitch',
      tail: '',
    },
    {
      lead: 'Ask about ',
      highlight: 'projects, DSA or resume',
      tail: '',
    },
  ];

  useEffect(() => {
    if (open || launcherPaused) return;
    if (
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }
    const id = setInterval(() => {
      setPitchIdx((prev) => (prev + 1) % recruiterPitches.length);
    }, 3600);
    return () => clearInterval(id);
  }, [open, launcherPaused, recruiterPitches.length]);

  const activePitch = recruiterPitches[pitchIdx % recruiterPitches.length];

  return (
    <>
      {!open && (
        <button
          type="button"
          className="ai-bot-launcher"
          onClick={() => setOpen(true)}
          onMouseEnter={() => setLauncherPaused(true)}
          onMouseLeave={() => setLauncherPaused(false)}
          aria-label={`Hi! I'm ${firstName}'s ${assistantTitle} — ask me anything`}
        >
          <span className="ai-speech-bubble" aria-hidden="true">
            <span className="ai-speech-dot" />
            <span key={pitchIdx} className="ai-speech-text">
              {activePitch.lead}
              <strong>{activePitch.highlight}</strong>
              {activePitch.tail}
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
                  <h2 className="ai-panel-title">{assistantTitle}</h2>
                  <span className="ai-provider-badge">{badgeLabel}</span>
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
                className="ai-icon-btn ai-expand-btn"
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
                <div key={idx} className="ai-msg-bot-wrap">
                  <div className="ai-msg-row-bot">
                    <div className="ai-msg-mini-avatar" aria-hidden="true">
                      <LottieRobot width={26} height={32} />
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
                  {msg.actionDraft && !msg.isTyping && (
                    <AutomationActionCard
                      initialDraft={msg.actionDraft}
                      fullName={fullName}
                    />
                  )}
                </div>
              ) : (
                <div key={idx} className="ai-msg ai-msg-user">
                  <span>{msg.content}</span>
                </div>
              )
            )}

            {messages.length === 1 && !loading && (
              <div className="ai-suggestions" aria-label="Suggested questions">
                <button
                  type="button"
                  className="ai-suggestion-chip ai-suggestion-chip--highlight"
                  onClick={() =>
                    sendQuestion(
                      `Give me a sharp 30-second recruiter pitch on why we should hire ${firstName}.`
                    )
                  }
                >
                  30s Recruiter Pitch ✨
                </button>
                <button
                  type="button"
                  className="ai-suggestion-chip ai-suggestion-chip--action"
                  onClick={() => openQuickAction('meeting')}
                >
                  <Calendar size={12} />
                  Schedule Meeting
                </button>
                <button
                  type="button"
                  className="ai-suggestion-chip ai-suggestion-chip--action"
                  onClick={() => openQuickAction('callback')}
                >
                  <Phone size={12} />
                  Request Call
                </button>
                <button
                  type="button"
                  className="ai-suggestion-chip ai-suggestion-chip--action"
                  onClick={() => openQuickAction('email')}
                >
                  <Mail size={12} />
                  Email {firstName}
                </button>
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
                  <LottieRobot width={26} height={32} />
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
