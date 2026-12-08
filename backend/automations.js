function trimEnv(name) {
  return (process.env[name] || '').trim();
}

function getAutomationCapabilities(portfolio) {
  const toEmail = trimEnv('CONTACT_TO_EMAIL') || (portfolio?.header?.email || '').trim();
  const emailConfigured = Boolean(trimEnv('RESEND_API_KEY') && toEmail);
  const webhookConfigured = Boolean(trimEnv('AUTOMATION_WEBHOOK_URL'));
  const googleCalConfigured = Boolean(
    trimEnv('GOOGLE_CLIENT_ID') &&
      trimEnv('GOOGLE_CLIENT_SECRET') &&
      trimEnv('GOOGLE_REFRESH_TOKEN')
  );
  const calcomConfigured = Boolean(
    trimEnv('CALCOM_API_KEY') && trimEnv('CALCOM_EVENT_TYPE_ID')
  );
  const smsConfigured = Boolean(
    trimEnv('TWILIO_ACCOUNT_SID') &&
      trimEnv('TWILIO_AUTH_TOKEN') &&
      trimEnv('TWILIO_FROM_NUMBER') &&
      trimEnv('TWILIO_TO_NUMBER')
  );
  const telegramConfigured = Boolean(
    trimEnv('TELEGRAM_BOT_TOKEN') && trimEnv('TELEGRAM_CHAT_ID')
  );

  return {
    emailConfigured: emailConfigured || webhookConfigured,
    calendarConfigured: googleCalConfigured || calcomConfigured,
    smsConfigured,
    telegramConfigured,
    webhookConfigured,
    bookingLink: trimEnv('CALCOM_BOOKING_URL'),
  };
}

function cleanStr(val, max = 180) {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, max);
}

function validateAutomationPayload(body) {
  if (!body || typeof body !== 'object') {
    return { error: 'Invalid request body.' };
  }

  const allowedTypes = new Set(['meeting', 'callback', 'email']);
  const type = allowedTypes.has(body.type) ? body.type : 'email';
  const name = cleanStr(body.name, 100);
  const email = cleanStr(body.email, 140);
  const phone = cleanStr(body.phone, 40);
  const company = cleanStr(body.company, 120);
  const preferredDate = cleanStr(body.preferredDate, 30);
  const preferredTime = cleanStr(body.preferredTime, 30);
  const timezone = cleanStr(body.timezone, 40) || 'IST';
  const topic = cleanStr(body.topic, 600);

  if (name.length < 2) {
    return { error: 'Please provide your name (at least 2 characters).' };
  }

  if (!email && !phone) {
    return { error: 'Please provide at least an email address or phone number.' };
  }

  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { error: 'Please enter a valid email address.' };
  }

  if (type === 'callback' && phone.replace(/\D/g, '').length < 7) {
    return { error: 'Please provide a valid phone number for a callback.' };
  }

  if (type === 'meeting' && !email) {
    return { error: 'Email is required to send your meeting confirmation and invite.' };
  }

  if (preferredDate && !/^\d{4}-\d{2}-\d{2}$/.test(preferredDate)) {
    return { error: 'Preferred date must use YYYY-MM-DD format.' };
  }

  return {
    value: {
      type,
      name,
      email,
      phone,
      company,
      preferredDate,
      preferredTime,
      timezone,
      topic: topic || 'Portfolio outreach via Byte AI',
    },
  };
}

function computeIsoWindow(preferredDate, preferredTime) {
  let dateStr = preferredDate;
  if (!dateStr) {
    const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000);
    dateStr = tomorrow.toISOString().slice(0, 10);
  }
  const timeMatch = (preferredTime || '').match(/^(\d{1,2}):(\d{2})$/);
  const hh = timeMatch ? String(Math.min(23, Number(timeMatch[1]))).padStart(2, '0') : '11';
  const mm = timeMatch ? String(Math.min(59, Number(timeMatch[2]))).padStart(2, '0') : '00';

  const startIso = `${dateStr}T${hh}:${mm}:00+05:30`;
  const startDate = new Date(startIso);
  if (Number.isNaN(startDate.getTime())) {
    const fallback = new Date(Date.now() + 24 * 60 * 60 * 1000);
    return {
      startIso: fallback.toISOString(),
      endIso: new Date(fallback.getTime() + 30 * 60 * 1000).toISOString(),
    };
  }
  const endDate = new Date(startDate.getTime() + 30 * 60 * 1000);
  return {
    startIso: startDate.toISOString(),
    endIso: endDate.toISOString(),
  };
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

async function sendResendEmail(record, portfolio, meetingLink = '') {
  const apiKey = trimEnv('RESEND_API_KEY');
  const toOwner = trimEnv('CONTACT_TO_EMAIL') || (portfolio?.header?.email || '').trim();
  if (!apiKey || !toOwner) {
    return { sent: false, provider: 'none', reason: 'RESEND_API_KEY or target email not configured' };
  }

  const fromAddress = trimEnv('RESEND_FROM_EMAIL') || 'Byte AI <onboarding@resend.dev>';
  const ownerName = portfolio?.header?.fullName || 'Utsav';
  const typeLabel =
    record.type === 'meeting'
      ? 'Meeting Request'
      : record.type === 'callback'
        ? 'Callback Request'
        : 'Direct Message';

  const slotLine =
    record.preferredDate || record.preferredTime
      ? `${record.preferredDate || 'Flexible'} ${record.preferredTime || ''} (${record.timezone})`.trim()
      : '';

  const summaryLines = [
    `Type: ${typeLabel}`,
    `From: ${record.name}${record.company ? ` (${record.company})` : ''}`,
    `Email: ${record.email || 'Not provided'}`,
    `Phone: ${record.phone || 'Not provided'}`,
    slotLine ? `Requested Slot: ${slotLine}` : null,
    meetingLink ? `Meeting Link: ${meetingLink}` : null,
    `Topic / Notes: ${record.topic}`,
  ]
    .filter(Boolean)
    .join('\n');

  const html = `
    <div style="font-family:Inter,Segoe UI,Arial,sans-serif;max-width:560px;margin:0 auto;background:#0d1017;color:#f3f4f6;padding:24px;border-radius:14px;border:1px solid #262b38;">
      <p style="margin:0 0 6px;font-size:12px;letter-spacing:0.08em;text-transform:uppercase;color:#ff5a36;font-weight:700;">Byte AI · ${escapeHtml(typeLabel)}</p>
      <h2 style="margin:0 0 14px;font-size:20px;color:#ffffff;">New Outreach from ${escapeHtml(record.name)}</h2>
      <table style="width:100%;border-collapse:collapse;font-size:14px;">
        <tr><td style="padding:6px 0;color:#9ca3af;width:120px;">Name</td><td style="padding:6px 0;color:#ffffff;font-weight:600;">${escapeHtml(record.name)}</td></tr>
        ${record.company ? `<tr><td style="padding:6px 0;color:#9ca3af;">Company</td><td style="padding:6px 0;color:#ffffff;">${escapeHtml(record.company)}</td></tr>` : ''}
        ${record.email ? `<tr><td style="padding:6px 0;color:#9ca3af;">Email</td><td style="padding:6px 0;color:#ffffff;"><a href="mailto:${escapeHtml(record.email)}" style="color:#ff8a6b;">${escapeHtml(record.email)}</a></td></tr>` : ''}
        ${record.phone ? `<tr><td style="padding:6px 0;color:#9ca3af;">Phone</td><td style="padding:6px 0;color:#ffffff;">${escapeHtml(record.phone)}</td></tr>` : ''}
        ${slotLine ? `<tr><td style="padding:6px 0;color:#9ca3af;">Requested Slot</td><td style="padding:6px 0;color:#ffffff;">${escapeHtml(slotLine)}</td></tr>` : ''}
        ${meetingLink ? `<tr><td style="padding:6px 0;color:#9ca3af;">Meeting Link</td><td style="padding:6px 0;color:#ffffff;"><a href="${escapeHtml(meetingLink)}" style="color:#22c55e;">${escapeHtml(meetingLink)}</a></td></tr>` : ''}
      </table>
      <div style="margin-top:14px;padding:12px 14px;background:#151924;border-radius:10px;border-left:3px solid #ff5a36;">
        <div style="font-size:12px;color:#9ca3af;margin-bottom:4px;">Topic / Message</div>
        <div style="font-size:14px;color:#f9fafb;white-space:pre-wrap;">${escapeHtml(record.topic)}</div>
      </div>
      <p style="margin:14px 0 0;font-size:12px;color:#6b7280;">Saved to Manage → Inbox · ${escapeHtml(record.createdAt)}</p>
    </div>
  `.trim();

  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: fromAddress,
      to: [toOwner],
      reply_to: record.email || undefined,
      subject: `[Byte AI ${typeLabel}] ${record.name}${record.company ? ` · ${record.company}` : ''}`,
      text: `Hi ${ownerName},\n\nByte AI captured a new recruiter/visitor action on your portfolio:\n\n${summaryLines}\n\nSubmitted at: ${record.createdAt}`,
      html,
    }),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Resend failed (${res.status}): ${errText}`);
  }

  return { sent: true, provider: 'resend' };
}

async function sendAutomationWebhook(record) {
  const webhookUrl = trimEnv('AUTOMATION_WEBHOOK_URL');
  if (!webhookUrl) return { sent: false, provider: 'none' };

  const res = await fetch(webhookUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      source: 'Byte AI Portfolio Assistant',
      ...record,
    }),
  });
  if (!res.ok) {
    throw new Error(`Webhook failed (${res.status})`);
  }
  return { sent: true, provider: 'webhook' };
}

async function bookGoogleCalendar(record, portfolio) {
  const clientId = trimEnv('GOOGLE_CLIENT_ID');
  const clientSecret = trimEnv('GOOGLE_CLIENT_SECRET');
  const refreshToken = trimEnv('GOOGLE_REFRESH_TOKEN');
  if (!clientId || !clientSecret || !refreshToken) {
    return { booked: false, provider: 'none' };
  }

  const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      refresh_token: refreshToken,
      grant_type: 'refresh_token',
    }),
  });
  if (!tokenRes.ok) {
    throw new Error(`Google OAuth token exchange failed (${tokenRes.status})`);
  }
  const tokenJson = await tokenRes.json();
  const accessToken = tokenJson.access_token;

  const rawCalendarId = trimEnv('GOOGLE_CALENDAR_ID') || 'primary';
  const calendarId = encodeURIComponent(rawCalendarId);
  const { startIso, endIso } = computeIsoWindow(record.preferredDate, record.preferredTime);
  const ownerName = portfolio?.header?.fullName || 'Utsav';

  const freeBusyRes = await fetch('https://www.googleapis.com/calendar/v3/freeBusy', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      timeMin: startIso,
      timeMax: endIso,
      items: [{ id: rawCalendarId }],
    }),
  });
  if (freeBusyRes.ok) {
    const fbJson = await freeBusyRes.json();
    const busyList = fbJson?.calendars?.[rawCalendarId]?.busy || [];
    if (busyList.length > 0) {
      return {
        booked: false,
        provider: 'google-calendar',
        reason: 'Requested slot is already busy on Google Calendar; saved to Inbox to reschedule.',
      };
    }
  }

  const eventPayload = {
    summary: `Call: ${record.name}${record.company ? ` (${record.company})` : ''} × ${ownerName}`,
    description: `Booked via Byte AI Assistant.\n\nTopic: ${record.topic}\nPhone: ${record.phone || 'N/A'}\nEmail: ${record.email}`,
    start: { dateTime: startIso },
    end: { dateTime: endIso },
    attendees: record.email ? [{ email: record.email, displayName: record.name }] : [],
    conferenceData: {
      createRequest: {
        requestId: record.id,
        conferenceSolutionKey: { type: 'hangoutsMeet' },
      },
    },
  };

  const eventRes = await fetch(
    `https://www.googleapis.com/calendar/v3/calendars/${calendarId}/events?conferenceDataVersion=1&sendUpdates=all`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(eventPayload),
    }
  );
  if (!eventRes.ok) {
    const errText = await eventRes.text().catch(() => '');
    throw new Error(`Google Calendar booking failed (${eventRes.status}): ${errText}`);
  }
  const created = await eventRes.json();
  return {
    booked: true,
    provider: 'google-calendar',
    link: created.hangoutLink || created.htmlLink || '',
    eventId: created.id || '',
  };
}

async function bookCalCom(record) {
  const apiKey = trimEnv('CALCOM_API_KEY');
  const eventTypeId = Number(trimEnv('CALCOM_EVENT_TYPE_ID'));
  if (!apiKey || !eventTypeId) {
    const bookingUrl = trimEnv('CALCOM_BOOKING_URL');
    return { booked: false, provider: 'none', link: bookingUrl || '' };
  }

  const { startIso, endIso } = computeIsoWindow(record.preferredDate, record.preferredTime);
  const res = await fetch(`https://api.cal.com/v1/bookings?apiKey=${encodeURIComponent(apiKey)}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      eventTypeId,
      start: startIso,
      end: endIso,
      responses: {
        name: record.name,
        email: record.email,
        notes: `${record.company ? `[${record.company}] ` : ''}${record.topic}${record.phone ? ` | Phone: ${record.phone}` : ''}`,
      },
      timeZone: 'Asia/Kolkata',
      language: 'en',
      metadata: { source: 'Byte AI' },
    }),
  });
  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Cal.com booking failed (${res.status}): ${errText}`);
  }
  const data = await res.json();
  return {
    booked: true,
    provider: 'cal.com',
    link: data?.metadata?.videoCallUrl || trimEnv('CALCOM_BOOKING_URL') || '',
  };
}

async function sendTwilioSms(record, meetingLink = '') {
  const sid = trimEnv('TWILIO_ACCOUNT_SID');
  const token = trimEnv('TWILIO_AUTH_TOKEN');
  const from = trimEnv('TWILIO_FROM_NUMBER');
  const to = trimEnv('TWILIO_TO_NUMBER');
  if (!sid || !token || !from || !to) {
    return { sent: false, provider: 'none' };
  }

  const auth = Buffer.from(`${sid}:${token}`).toString('base64');
  const slotPart = record.preferredDate ? ` @ ${record.preferredDate} ${record.preferredTime || ''}` : '';
  const meetPart = meetingLink ? ` | Meet: ${meetingLink}` : '';
  const body = `Byte AI (${record.type}): ${record.name}${record.company ? ` [${record.company}]` : ''} | ${record.phone || record.email}${slotPart}${meetPart} | ${record.topic.slice(0, 100)}`;
  const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(sid)}/Messages.json`, {
    method: 'POST',
    headers: {
      Authorization: `Basic ${auth}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: new URLSearchParams({ From: from, To: to, Body: body }),
  });
  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Twilio SMS failed (${res.status}): ${errText}`);
  }
  return { sent: true, provider: 'twilio' };
}

async function sendTelegramAlert(record, meetingLink = '') {
  const token = trimEnv('TELEGRAM_BOT_TOKEN');
  const chatId = trimEnv('TELEGRAM_CHAT_ID');
  if (!token || !chatId) {
    return { sent: false, provider: 'none' };
  }

  const label =
    record.type === 'meeting'
      ? '📅 Meeting Scheduled'
      : record.type === 'callback'
        ? '📞 Callback Requested'
        : '✉️ New Portfolio Message';
  const lines = [
    `*${label}*`,
    `• *Name:* ${record.name}${record.company ? ` (${record.company})` : ''}`,
    record.email ? `• *Email:* ${record.email}` : null,
    record.phone ? `• *Phone:* ${record.phone}` : null,
    record.preferredDate || record.preferredTime
      ? `• *Slot:* ${record.preferredDate || 'Flexible'} ${record.preferredTime || ''} (${record.timezone || 'IST'})`
      : null,
    meetingLink ? `• *Meet Link:* ${meetingLink}` : null,
    `• *Topic:* ${record.topic}`,
  ]
    .filter(Boolean)
    .join('\n');

  const res = await fetch(`https://api.telegram.org/bot${encodeURIComponent(token)}/sendMessage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      chat_id: chatId,
      text: lines,
      parse_mode: 'Markdown',
      disable_web_page_preview: true,
    }),
  });
  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Telegram alert failed (${res.status}): ${errText}`);
  }
  return { sent: true, provider: 'telegram' };
}

async function runAutomationIntegrations(record, portfolio) {
  const emailResult = { sent: false, provider: 'none' };
  const calendarResult = { booked: false, provider: 'none', link: trimEnv('CALCOM_BOOKING_URL') };
  const smsResult = { sent: false, provider: 'none' };
  const telegramResult = { sent: false, provider: 'none' };

  if (record.type === 'meeting') {
    try {
      const g = await bookGoogleCalendar(record, portfolio);
      if (g.booked || g.reason) {
        Object.assign(calendarResult, g);
      } else {
        const c = await bookCalCom(record);
        Object.assign(calendarResult, c);
      }
    } catch (err) {
      calendarResult.reason = err.message;
    }
  }

  const meetingLink = calendarResult.booked ? calendarResult.link || '' : '';

  try {
    const r = await sendResendEmail(record, portfolio, meetingLink);
    Object.assign(emailResult, r);
  } catch (err) {
    emailResult.reason = err.message;
  }

  if (!emailResult.sent && trimEnv('AUTOMATION_WEBHOOK_URL')) {
    try {
      const w = await sendAutomationWebhook(record);
      Object.assign(emailResult, w);
    } catch (err) {
      emailResult.reason = err.message;
    }
  }

  if (record.type === 'callback' || record.type === 'meeting') {
    try {
      const s = await sendTwilioSms(record, meetingLink);
      Object.assign(smsResult, s);
    } catch (err) {
      smsResult.reason = err.message;
    }
  }

  try {
    const t = await sendTelegramAlert(record, meetingLink);
    Object.assign(telegramResult, t);
  } catch (err) {
    telegramResult.reason = err.message;
  }

  return {
    database: true,
    email: emailResult,
    calendar: calendarResult,
    sms: smsResult,
    telegram: telegramResult,
  };
}

module.exports = {
  getAutomationCapabilities,
  validateAutomationPayload,
  runAutomationIntegrations,
};
