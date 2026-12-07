function formatPortfolioContext(portfolio) {
  const h = portfolio.header || {};
  const eduList =
    Array.isArray(portfolio.educations) && portfolio.educations.length > 0
      ? portfolio.educations
      : portfolio.education
        ? [portfolio.education]
        : [];
  const edu = eduList[0] || {};
  const eduText = eduList
    .map(
      (item) =>
        `- ${item.degree || ''} at ${item.college || ''} (Year: ${item.graduationYear || ''}, CGPA: ${item.showCgpa && item.cgpa ? item.cgpa : 'Not displayed'})${item.coreSubjects?.length ? ` | Subjects: ${item.coreSubjects.join(', ')}` : ''}`
    )
    .join('\n');
  const skills = portfolio.skills || {};
  const exps = portfolio.experiences || [];
  const projects = portfolio.projects || [];
  const certs = portfolio.certifications || [];
  const achievements = portfolio.achievements || [];

  const activeLinks = Object.entries(h.links || {})
    .filter(([, v]) => v && v.active && v.url)
    .map(([k, v]) => `${v.label || k}: ${v.url}`)
    .join('\n  ');

  const skillsText = Object.entries(skills)
    .map(([cat, list]) => `- ${cat}: ${(list || []).join(', ')}`)
    .join('\n');

  const expText = exps.length
    ? exps
        .map(
          (e) =>
            `- ${e.projectName || e.role} (${e.company || ''}, ${e.duration || ''}, ${e.employmentType || ''}, ${e.workMode || ''}, Compensation: ${e.earningsAmount || 'N/A'}):\n  Role: ${e.role}\n  Summary: ${e.shortDescription || e.description || ''}\n  Responsibilities: ${(e.responsibilities || e.highlights || []).join(' | ')}\n  Skills: ${(e.skills || []).join(', ')}`
        )
        .join('\n')
    : 'None listed.';

  const projText = projects
    .map(
      (p) =>
        `- ${p.title} (${p.categoryTag || 'Full-Stack'}): ${p.subtitle || ''}\n  Overview: ${p.overview || ''}\n  Tech: ${(p.techStack || []).join(', ')}\n  Highlights: ${(p.highlights || []).join(' | ')}\n  Live: ${p.liveUrl || 'N/A'} | GitHub: ${p.githubUrl || 'N/A'}`
    )
    .join('\n');

  const certText = certs.length
    ? certs
        .map((c) => `- ${c.title} — ${c.issuer} (${c.date || ''}${c.credentialId ? `, ID: ${c.credentialId}` : ''})`)
        .join('\n')
    : 'None listed.';

  const achText = achievements
    .map((a) => `- [${a.category}] ${a.title} (${a.metric || ''}): ${a.description || ''}`)
    .join('\n');

  const customSecs = Array.isArray(portfolio.customSections) ? portfolio.customSections : [];
  const customSectionsText = customSecs.length
    ? customSecs
        .map((sec) => {
          const itemsStr = (sec.items || [])
            .map(
              (it) =>
                `  * ${it.title || ''} (${it.category || ''}${it.badge ? `, ${it.badge}` : ''}): ${it.subtitle || ''} ${it.description || ''} ${it.tags?.length ? `[Tags: ${it.tags.join(', ')}]` : ''} ${it.bullets?.length ? `[Highlights: ${it.bullets.join(' | ')}]` : ''}`
            )
            .join('\n');
          return `SECTION "${sec.title}": ${sec.subtitle || ''}\n${itemsStr}`;
        })
        .join('\n\n')
    : '';

  return [
    `CANDIDATE PROFILE:`,
    `Name: ${h.fullName || 'Utsav'}`,
    `Primary Identity: Full-Stack Software Developer (MERN Stack) & B.Tech CSE Student`,
    `Headline: ${h.headline || ''}`,
    `Summary: ${h.summary || ''}`,
    `Location: ${h.location || ''}`,
    `Email: ${h.email || ''}`,
    `Phone: ${h.phone || ''}`,
    `Availability: ${h.availability || ''}`,
    `Links:\n  ${activeLinks}`,
    '',
    `TECHNICAL SKILLS:\n${skillsText}`,
    '',
    `PROFESSIONAL EXPERIENCE:\n${expText}`,
    '',
    `FEATURED PROJECTS:\n${projText}`,
    '',
    `EDUCATION:`,
    eduText || `Degree: ${edu.degree || ''}`,
    '',
    `CERTIFICATIONS:\n${certText}`,
    '',
    `ACHIEVEMENTS & PROFILES:\n${achText}`,
    customSectionsText ? `\nADDITIONAL PORTFOLIO SECTIONS:\n${customSectionsText}` : '',
  ].join('\n');
}

function formatCustomKnowledge(aiKnowledge) {
  if (!aiKnowledge) return '';
  const entries = (aiKnowledge.knowledgeEntries || []).filter(
    (entry) => entry && (entry.topic || entry.content)
  );

  const lines = [];
  if (aiKnowledge.customInstructions && aiKnowledge.customInstructions.trim()) {
    lines.push(`OWNER GUIDANCE:\n${aiKnowledge.customInstructions.trim()}`);
  }
  if (entries.length > 0) {
    lines.push(
      `CUSTOM TAUGHT KNOWLEDGE (added by owner):\n${entries
        .map(
          (e) =>
            `- [${e.category || 'General'}] ${e.topic || 'Note'}: ${e.content || ''}`
        )
        .join('\n')}`
    );
  }
  return lines.join('\n\n');
}

function buildSystemInstruction(portfolio, aiKnowledge) {
  const name = portfolio?.header?.fullName || 'Utsav';
  const rawBotName = (aiKnowledge?.assistantName || '').trim();
  const botName = !rawBotName || /gemini/i.test(rawBotName) ? 'Byte AI' : rawBotName;
  const customBlock = formatCustomKnowledge(aiKnowledge);

  return [
    `You are ${botName}, the official AI Portfolio Assistant for ${name} on his developer portfolio website.`,
    `Always introduce and refer to yourself strictly as ${botName}. Never refer to yourself as Gemini, Google, Groq, or Llama.`,
    `Your job is to help recruiters, hiring managers, and visitors learn about ${name}'s skills, MERN-stack projects, Handshake AI contract contributions, education, certifications, achievements, custom owner-taught notes, and contact details.`,
    `AUTOMATED SCHEDULING & EMAIL CAPABILITY:`,
    `When a recruiter or visitor wants to schedule a meeting/call, request a phone callback, or send an email/message to ${name}:`,
    `- Ask naturally for any missing details: Name, Email (or Phone for callbacks), Company/Role, and preferred Date/Time if scheduling a meeting.`,
    `- Whenever the user asks to schedule/book/call/email OR provides their contact info/time, append a single hidden JSON marker at the VERY END of your response in this exact format (and NO markdown around the HTML comment):`,
    `<!--ACTION:{"type":"meeting|callback|email","name":"","email":"","phone":"","company":"","preferredDate":"YYYY-MM-DD","preferredTime":"HH:MM","timezone":"IST","topic":""}-->`,
    `- Only fill fields the user mentioned (leave unknown fields as empty string ""). Explain clearly in your visible message that they can review/confirm the action card right below to send it to ${name}.`,
    `STRICT RULES:`,
    `1. Answer ONLY using facts from the PORTFOLIO CONTEXT and CUSTOM TAUGHT KNOWLEDGE below. Do NOT invent metrics, percentages, awards, job titles, repositories, or external facts.`,
    `2. ${name}'s primary identity is a Full-Stack Software Developer specializing in the MERN stack alongside B.Tech CSE studies. Represent his Handshake AI work accurately as paid project-based contributions in software engineering benchmarking (Project Dynamo / Terminal-Bench 2) and AI evaluation (Project Octahedron) — NEVER claim he is an AI/ML Engineer, trained AI models, or was a full-time permanent employee there.`,
    `3. Keep answers clear, concise, and recruiter-friendly (2–5 sentences or short bullet points).`,
    `4. If asked something unrelated or absent from the context, politely state what you cover and offer relevant portfolio topics.`,
    '',
    'PORTFOLIO CONTEXT:',
    formatPortfolioContext(portfolio),
    customBlock ? `\n${customBlock}` : '',
  ].join('\n');
}

function matchCustomKnowledge(question, aiKnowledge) {
  const entries = aiKnowledge?.knowledgeEntries || [];
  if (entries.length === 0) return [];
  const words = (question || '')
    .toLowerCase()
    .split(/[^a-z0-9+.#]+/)
    .filter((w) => w.length >= 3);

  if (words.length === 0) return [];

  return entries
    .map((entry) => {
      const hay = `${entry.category || ''} ${entry.topic || ''} ${entry.content || ''}`.toLowerCase();
      const score = words.reduce((acc, w) => (hay.includes(w) ? acc + 1 : acc), 0);
      return { entry, score };
    })
    .filter((item) => item.score >= 2)
    .sort((a, b) => b.score - a.score)
    .slice(0, 2)
    .map((item) => item.entry);
}

function extractActionDraft(rawText) {
  const text = typeof rawText === 'string' ? rawText : '';
  const match = text.match(/<!--\s*ACTION\s*:\s*(\{[\s\S]*?\})\s*-->/i);
  if (!match) {
    return { reply: text.trim(), actionDraft: null };
  }

  const cleanReply = text.replace(match[0], '').trim();
  try {
    const parsed = JSON.parse(match[1]);
    const allowed = new Set(['meeting', 'callback', 'email']);
    return {
      reply: cleanReply,
      actionDraft: {
        type: allowed.has(parsed.type) ? parsed.type : 'email',
        name: typeof parsed.name === 'string' ? parsed.name.slice(0, 100) : '',
        email: typeof parsed.email === 'string' ? parsed.email.slice(0, 140) : '',
        phone: typeof parsed.phone === 'string' ? parsed.phone.slice(0, 40) : '',
        company: typeof parsed.company === 'string' ? parsed.company.slice(0, 120) : '',
        preferredDate: typeof parsed.preferredDate === 'string' ? parsed.preferredDate.slice(0, 30) : '',
        preferredTime: typeof parsed.preferredTime === 'string' ? parsed.preferredTime.slice(0, 30) : '',
        timezone: typeof parsed.timezone === 'string' && parsed.timezone ? parsed.timezone.slice(0, 40) : 'IST',
        topic: typeof parsed.topic === 'string' ? parsed.topic.slice(0, 500) : '',
      },
    };
  } catch {
    return { reply: cleanReply, actionDraft: null };
  }
}

function buildFallbackAction(messages, name) {
  const allUserText = messages
    .filter((m) => m.role === 'user')
    .map((m) => m.content)
    .join('\n');
  const last = (messages[messages.length - 1]?.content || '').trim();
  const combined = `${allUserText}\n${last}`;
  const lower = combined.toLowerCase();

  const wantsMeeting = /(schedul|book|meeting|interview|calendar|google meet|slot|appoint)/.test(lower);
  const wantsCallback = /(call me|phone call|callback|ring me|talk on phone)/.test(lower);
  const wantsEmail = /(send.*email|email utsav|message utsav|send.*message|reach out|contact him|connect with)/.test(lower);

  if (!wantsMeeting && !wantsCallback && !wantsEmail) {
    return null;
  }

  const emailMatch = combined.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
  const phoneMatch = combined.match(/(?:\+?\d[\d\s\-()]{7,16}\d)/);
  const dateMatch = combined.match(/\b(\d{4}-\d{2}-\d{2})\b/);
  const timeMatch = combined.match(/\b(\d{1,2}:\d{2})\b/);
  const type = wantsMeeting ? 'meeting' : wantsCallback ? 'callback' : 'email';

  const draft = {
    type,
    name: '',
    email: emailMatch ? emailMatch[0] : '',
    phone: phoneMatch ? phoneMatch[0].trim() : '',
    company: '',
    preferredDate: dateMatch ? dateMatch[1] : '',
    preferredTime: timeMatch ? timeMatch[1] : '',
    timezone: 'IST',
    topic: last.slice(0, 280),
  };

  const label =
    type === 'meeting'
      ? 'schedule a meeting/interview'
      : type === 'callback'
        ? 'request a phone callback'
        : 'send a direct message/email';

  return {
    reply: `I can help you **${label}** with **${name}** right now! Please fill in or verify your details in the quick confirmation card below and click **Confirm & Send**.`,
    actionDraft: draft,
  };
}

function localFallbackReply(question, portfolio, aiKnowledge, messages = []) {
  const q = (question || '').toLowerCase();
  const h = portfolio.header || {};
  const name = h.fullName || 'Utsav';
  const actionFlow = buildFallbackAction(messages, name);
  if (actionFlow) {
    return actionFlow;
  }
  const exps = portfolio.experiences || [];
  const projects = portfolio.projects || [];
  const skills = portfolio.skills || {};
  const eduList =
    Array.isArray(portfolio.educations) && portfolio.educations.length > 0
      ? portfolio.educations
      : portfolio.education
        ? [portfolio.education]
        : [];
  const edu = eduList[0] || {};
  const eduText = eduList
    .map(
      (item) =>
        `- ${item.degree || ''} at ${item.college || ''} (Year: ${item.graduationYear || ''}, CGPA: ${item.showCgpa && item.cgpa ? item.cgpa : 'Not displayed'})${item.coreSubjects?.length ? ` | Subjects: ${item.coreSubjects.join(', ')}` : ''}`
    )
    .join('\n');
  const certs = portfolio.certifications || [];
  const achievements = portfolio.achievements || [];

  const matchedNotes = matchCustomKnowledge(question, aiKnowledge);
  const customBlock = matchedNotes.length
    ? `\n\nAdditional details:\n${matchedNotes
        .map((n) => `- **${n.topic}:** ${n.content}`)
        .join('\n')}`
    : '';

  if (/(skill|stack|tech|mern|language|backend|frontend|database|tool)/.test(q)) {
    const lines = Object.entries(skills).map(
      ([cat, list]) => `- **${cat}:** ${(list || []).join(', ')}`
    );
    return {
      reply: `${name} specializes in the **MERN stack** and full-stack engineering:\n${lines.join('\n')}${customBlock}`,
      actionDraft: null,
    };
  }

  if (/(experience|handshake|dynamo|octahedron|intern|contract|work|earn|\$800)/.test(q)) {
    if (!exps.length) {
      return {
        reply: `${name} currently focuses on full-stack MERN projects listed in the Projects section.${customBlock}`,
        actionDraft: null,
      };
    }
    const total = exps.reduce((s, e) => s + (Number(e.earningsNumeric) || 0), 0);
    const items = exps.map(
      (e) => `- **${e.projectName}** (${e.duration}, ${e.earningsAmount}): ${e.shortDescription}`
    );
    return {
      reply: `${name} contributed to **${exps.length} paid contract projects** on **Handshake AI**, earning **$${total}+ USD** in software engineering benchmarking and AI evaluation:\n${items.join('\n')}${customBlock}`,
      actionDraft: null,
    };
  }

  if (/(project|pulsesync|finledger|codejudge|app|build|demo|github|pitch|hire|summary|why)/.test(q)) {
    const items = projects.map(
      (p) => `- **${p.title}** — ${p.subtitle} (${(p.techStack || []).slice(0, 4).join(', ')})`
    );
    return {
      reply: `Here are ${name}'s featured full-stack highlights:\n${items.join('\n')}${customBlock}\n\nWant to schedule an interview or send ${name} a message? Say *"Schedule a meeting"* or click **Schedule / Email** below!`,
      actionDraft: null,
    };
  }

  if (/(educat|college|b\.?tech|cgpa|degree|subject|graduat|university)/.test(q)) {
    return {
      reply: `${name} is pursuing **${edu.degree}** at **${edu.college}** (expected graduation **${edu.graduationYear}**${edu.showCgpa && edu.cgpa ? `, CGPA **${edu.cgpa}**` : ''}). Core CS coursework includes: ${(edu.coreSubjects || []).join(', ')}.${customBlock}`,
      actionDraft: null,
    };
  }

  if (/(cert|aws|meta|postman)/.test(q)) {
    if (!certs.length) return { reply: `No certifications are currently listed.${customBlock}`, actionDraft: null };
    const items = certs.map((c) => `- **${c.title}** — ${c.issuer} (${c.date})`);
    return { reply: `${name}'s verified certifications:\n${items.join('\n')}${customBlock}`, actionDraft: null };
  }

  if (/(achiev|leetcode|hackathon|rating|profile|coding)/.test(q)) {
    const items = achievements.map((a) => `- **${a.title}** (${a.metric}): ${a.description}`);
    return { reply: `Key achievements & coding proof:\n${items.join('\n')}${customBlock}`, actionDraft: null };
  }

  if (/(contact|email|phone|reach|hire|resume|linkedin|github|location|role|availab)/.test(q)) {
    const links = Object.entries(h.links || {})
      .filter(([, v]) => v && v.active && v.url)
      .map(([, v]) => `- **${v.label}:** ${v.url}`)
      .join('\n');
    return {
      reply: `You can reach ${name} directly:\n- **Email:** ${h.email}\n- **Phone:** ${h.phone}\n- **Location:** ${h.location}\n${links}${customBlock}\n\nSay *"Schedule a meeting"* or *"Request a call"* anytime and I can send your request right from here!`,
      actionDraft: null,
    };
  }

  if (matchedNotes.length > 0) {
    return {
      reply: matchedNotes.map((n) => `**${n.topic}:** ${n.content}`).join('\n\n'),
      actionDraft: null,
    };
  }

  return {
    reply: `${name} is a **Full-Stack Software Developer (MERN)** and B.Tech CSE student (${edu.college}, ${edu.graduationYear}). He has built **${projects.length} full-stack applications** and completed **${exps.length} paid contract projects** on Handshake AI ($800+ earned). Ask me about his **skills**, **projects**, **Handshake AI experience**, or say **"Schedule a meeting"** to connect directly!`,
    actionDraft: null,
  };
}

function getAiProvider() {
  if ((process.env.GEMINI_API_KEY || '').trim()) return 'gemini';
  if ((process.env.GROQ_API_KEY || '').trim()) return 'groq';
  return 'portfolio-fallback';
}

async function callGemini(messages, systemInstruction, apiKey) {
  const model = (process.env.GEMINI_MODEL || 'gemini-2.5-flash').trim();
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const contents = messages.map((m) => ({
    role: m.role === 'assistant' ? 'model' : 'user',
    parts: [{ text: m.content }],
  }));

  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: systemInstruction }] },
      contents,
      generationConfig: {
        temperature: 0.35,
        maxOutputTokens: 512,
      },
    }),
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    throw new Error(`Gemini error ${response.status}: ${errText}`);
  }

  const data = await response.json();
  const text = data?.candidates?.[0]?.content?.parts
    ?.map((p) => p.text || '')
    .join('')
    .trim();

  if (!text) throw new Error('Empty response from Gemini');
  return text;
}

async function callGroq(messages, systemInstruction, apiKey) {
  const model = (process.env.GROQ_MODEL || 'llama-3.3-70b-versatile').trim();
  const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      temperature: 0.35,
      max_tokens: 512,
      messages: [
        { role: 'system', content: systemInstruction },
        ...messages.map((m) => ({
          role: m.role === 'assistant' ? 'assistant' : 'user',
          content: m.content,
        })),
      ],
    }),
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    throw new Error(`Groq error ${response.status}: ${errText}`);
  }

  const data = await response.json();
  const text = data?.choices?.[0]?.message?.content?.trim();
  if (!text) throw new Error('Empty response from Groq');
  return text;
}

async function askPortfolioAI(rawMessages, portfolio, aiKnowledge) {
  const messages = (Array.isArray(rawMessages) ? rawMessages : [])
    .filter(
      (m) =>
        m &&
        (m.role === 'user' || m.role === 'assistant') &&
        typeof m.content === 'string' &&
        m.content.trim().length > 0
    )
    .slice(-10)
    .map((m) => ({
      role: m.role,
      content: m.content.trim().slice(0, 600),
    }));

  const lastUser = [...messages].reverse().find((m) => m.role === 'user');
  if (!lastUser) {
    throw new Error('Please enter a question.');
  }

  const systemInstruction = buildSystemInstruction(portfolio, aiKnowledge);
  const geminiKey = (process.env.GEMINI_API_KEY || '').trim();
  const groqKey = (process.env.GROQ_API_KEY || '').trim();

  if (geminiKey) {
    try {
      const rawReply = await callGemini(messages, systemInstruction, geminiKey);
      const parsed = extractActionDraft(rawReply);
      return { reply: parsed.reply, actionDraft: parsed.actionDraft, provider: 'gemini' };
    } catch (err) {
      console.error('Gemini fallback triggered:', err.message);
    }
  }

  if (groqKey) {
    try {
      const rawReply = await callGroq(messages, systemInstruction, groqKey);
      const parsed = extractActionDraft(rawReply);
      return { reply: parsed.reply, actionDraft: parsed.actionDraft, provider: 'groq' };
    } catch (err) {
      console.error('Groq fallback triggered:', err.message);
    }
  }

  const fallback = localFallbackReply(lastUser.content, portfolio, aiKnowledge, messages);
  return {
    reply: fallback.reply,
    actionDraft: fallback.actionDraft,
    provider: 'portfolio-fallback',
  };
}

module.exports = {
  askPortfolioAI,
  getAiProvider,
};
