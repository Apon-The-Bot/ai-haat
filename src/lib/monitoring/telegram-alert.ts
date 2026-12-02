// Non-blocking Telegram critical alerts. Never throws into request flows.
// Env: ALERT_TELEGRAM_BOT_TOKEN, ALERT_TELEGRAM_CHAT_ID. Unset = silent no-op.

const COOLDOWN_MS = 15 * 60 * 1000;
const SEND_TIMEOUT_MS = 3000;
const MAX_TRACKED_KEYS = 200;

const lastSentAt = new Map<string, number>();

export function telegramAlertsConfigured(): boolean {
  return Boolean(process.env.ALERT_TELEGRAM_BOT_TOKEN && process.env.ALERT_TELEGRAM_CHAT_ID);
}

/** Returns true when the key is outside its cooldown, and records the send. Bounded in size. */
export function claimAlertSlot(key: string, now = Date.now()): boolean {
  const last = lastSentAt.get(key);
  if (last !== undefined && now - last < COOLDOWN_MS) return false;
  lastSentAt.delete(key);
  lastSentAt.set(key, now);
  while (lastSentAt.size > MAX_TRACKED_KEYS) {
    const oldest = lastSentAt.keys().next().value;
    if (oldest === undefined) break;
    lastSentAt.delete(oldest);
  }
  return true;
}

function formatDhaka(date: Date): string {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Dhaka",
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

/** Escape for Telegram HTML parse mode. */
function escapeHtml(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function renderDetails(details?: Record<string, unknown>): string {
  if (!details) return "";
  return Object.entries(details)
    .filter(([, v]) => v !== undefined && v !== null)
    .map(([k, v]) => {
      const text = typeof v === "string" ? v : JSON.stringify(v);
      return `• <b>${escapeHtml(k)}</b>: ${escapeHtml(String(text).slice(0, 300))}`;
    })
    .join("\n");
}

/**
 * Sends a critical alert at most once per key per 15 minutes.
 * Resolves to true if a message was accepted by Telegram, false otherwise. Never rejects.
 */
export async function sendCriticalAlert(
  key: string,
  title: string,
  details?: Record<string, unknown>
): Promise<boolean> {
  try {
    const token = process.env.ALERT_TELEGRAM_BOT_TOKEN;
    const chatId = process.env.ALERT_TELEGRAM_CHAT_ID;
    if (!token || !chatId) return false;
    if (!claimAlertSlot(key)) return false;

    const text = [
      `🚨 <b>AI Haat alert</b>`,
      `<b>${escapeHtml(title)}</b>`,
      renderDetails(details),
      `🕒 ${formatDhaka(new Date())} (Asia/Dhaka)`,
    ].filter(Boolean).join("\n");

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), SEND_TIMEOUT_MS);
    try {
      const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ chat_id: chatId, text, parse_mode: "HTML", disable_web_page_preview: true }),
        signal: controller.signal,
      });
      if (!res.ok) {
        console.warn(`[Telegram alert] rejected with status ${res.status}`);
        return false;
      }
      return true;
    } finally {
      clearTimeout(timer);
    }
  } catch {
    console.warn("[Telegram alert] could not be sent");
    return false;
  }
}

/** Test-only reset for the cooldown map. */
export function resetAlertCooldownsForTests(): void {
  lastSentAt.clear();
}
