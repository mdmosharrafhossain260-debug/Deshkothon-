import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import nodemailer from 'nodemailer';

export interface SubscriberRecord {
  email: string;
  subscribedAt: string;
  unsubscribeToken: string;
  active: boolean;
}

export interface ArticleNotificationPayload {
  id: string;
  title: string;
  slug: string;
  excerpt: string;
  categoryName: string;
  featuredImage?: string;
}

const EMAIL_RE = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;

function escapeHtml(raw: string): string {
  return String(raw || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function safeHttpUrl(raw: string | undefined, fallback: string): string {
  if (!raw || typeof raw !== 'string') return fallback;
  const trimmed = raw.trim();
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
  } catch {
    // ignore invalid URL
  }
  return fallback;
}

function getSafeStoragePath(baseDir: string, filename: string): string {
  const resolvedBase = path.resolve(baseDir);
  const resolvedTarget = path.resolve(resolvedBase, filename);
  if (!resolvedTarget.startsWith(resolvedBase + path.sep)) {
    throw new Error('Invalid storage path');
  }
  return resolvedTarget;
}

function readSubscribers(baseDir: string): SubscriberRecord[] {
  const filePath = getSafeStoragePath(baseDir, 'subscribers.json');
  if (!fs.existsSync(filePath)) return [];
  try {
    const raw = fs.readFileSync(filePath, 'utf-8');
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is SubscriberRecord =>
        Boolean(item && typeof item.email === 'string' && EMAIL_RE.test(item.email))
    );
  } catch {
    return [];
  }
}

function writeSubscribers(baseDir: string, list: SubscriberRecord[]): void {
  fs.mkdirSync(baseDir, { recursive: true });
  const filePath = getSafeStoragePath(baseDir, 'subscribers.json');
  const tmpPath = `${filePath}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(list, null, 2), 'utf-8');
  fs.renameSync(tmpPath, filePath);
}

function readNotifiedIds(baseDir: string): Set<string> {
  const filePath = getSafeStoragePath(baseDir, 'notified-articles.json');
  if (!fs.existsSync(filePath)) return new Set();
  try {
    const raw = fs.readFileSync(filePath, 'utf-8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? new Set(parsed.map(String)) : new Set();
  } catch {
    return new Set();
  }
}

function markArticleNotified(baseDir: string, articleId: string): void {
  fs.mkdirSync(baseDir, { recursive: true });
  const filePath = getSafeStoragePath(baseDir, 'notified-articles.json');
  const ids = Array.from(readNotifiedIds(baseDir));
  if (!ids.includes(articleId)) {
    const next = [articleId, ...ids].slice(0, 1000);
    const tmpPath = `${filePath}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(next, null, 2), 'utf-8');
    fs.renameSync(tmpPath, filePath);
  }
}

export function normalizeSubscriberEmail(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const clean = raw.replace(/[\r\n]/g, '').trim().toLowerCase();
  if (!clean || clean.length > 254 || !EMAIL_RE.test(clean)) {
    return null;
  }
  return clean;
}

export function subscribeEmail(
  baseDir: string,
  rawEmail: unknown
): { ok: true; alreadySubscribed: boolean; totalSubscribers: number } | { ok: false; error: string } {
  const email = normalizeSubscriberEmail(rawEmail);
  if (!email) {
    return { ok: false, error: 'অনুগ্রহ করে একটি সঠিক ইমেইল ঠিকানা দিন।' };
  }

  const list = readSubscribers(baseDir);
  const existing = list.find((s) => s.email === email);
  if (existing) {
    if (existing.active) {
      return {
        ok: true,
        alreadySubscribed: true,
        totalSubscribers: list.filter((s) => s.active).length,
      };
    }
    existing.active = true;
    existing.subscribedAt = new Date().toISOString();
    writeSubscribers(baseDir, list);
    return {
      ok: true,
      alreadySubscribed: false,
      totalSubscribers: list.filter((s) => s.active).length,
    };
  }

  list.push({
    email,
    subscribedAt: new Date().toISOString(),
    unsubscribeToken: crypto.randomBytes(18).toString('hex'),
    active: true,
  });
  writeSubscribers(baseDir, list);
  return {
    ok: true,
    alreadySubscribed: false,
    totalSubscribers: list.filter((s) => s.active).length,
  };
}

export function unsubscribeSubscriber(
  baseDir: string,
  opts: { email?: unknown; token?: unknown }
): boolean {
  const email = normalizeSubscriberEmail(opts.email);
  const token = typeof opts.token === 'string' ? opts.token.trim() : '';
  if (!email && !token) return false;

  const list = readSubscribers(baseDir);
  let changed = false;
  for (const sub of list) {
    if ((email && sub.email === email) || (token && sub.unsubscribeToken === token)) {
      if (sub.active) {
        sub.active = false;
        changed = true;
      }
    }
  }
  if (changed) {
    writeSubscribers(baseDir, list);
  }
  return changed;
}

export function isSmtpConfigured(): boolean {
  return Boolean(
    process.env.SMTP_HOST?.trim() &&
      process.env.SMTP_USER?.trim() &&
      process.env.SMTP_PASS?.trim()
  );
}

export function getSubscriptionStats(baseDir: string): {
  subscriberCount: number;
  smtpConfigured: boolean;
} {
  const activeCount = readSubscribers(baseDir).filter((s) => s.active).length;
  return {
    subscriberCount: activeCount,
    smtpConfigured: isSmtpConfigured(),
  };
}

export async function verifyAdminFirebaseToken(
  authHeader: string | undefined,
  firebaseApiKey: string,
  adminEmail: string
): Promise<{ ok: true; email: string } | { ok: false; status: number; error: string }> {
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return { ok: false, status: 401, error: 'অ্যাডমিন প্রমাণীকরণ টোকেন প্রয়োজন।' };
  }
  const idToken = authHeader.slice('Bearer '.length).trim();
  if (!idToken || idToken.length > 5000 || !firebaseApiKey) {
    return { ok: false, status: 401, error: 'অবৈধ প্রমাণীকরণ টোকেন।' };
  }

  try {
    const resp = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(firebaseApiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
        signal: AbortSignal.timeout(8000),
      }
    );
    if (!resp.ok) {
      return { ok: false, status: 401, error: 'Firebase টোকেন যাচাই করা যায়নি।' };
    }
    const data = (await resp.json()) as {
      users?: Array<{ email?: string; emailVerified?: boolean }>;
    };
    const account = data.users?.[0];
    if (
      !account?.email ||
      !account.emailVerified ||
      account.email.toLowerCase() !== adminEmail.toLowerCase()
    ) {
      return { ok: false, status: 403, error: 'শুধুমাত্র অ্যাডমিন ইমেইল অনুমতিপ্রাপ্ত।' };
    }
    return { ok: true, email: account.email };
  } catch {
    return { ok: false, status: 401, error: 'টোকেন যাচাইকরণে সমস্যা হয়েছে।' };
  }
}

export async function notifySubscribersOfArticle(
  baseDir: string,
  article: ArticleNotificationPayload,
  appBaseUrl: string
): Promise<{
  notified: boolean;
  alreadySent?: boolean;
  sentCount: number;
  failedCount: number;
  totalActive: number;
  smtpConfigured: boolean;
}> {
  const activeSubs = readSubscribers(baseDir).filter((s) => s.active);
  const notifiedIds = readNotifiedIds(baseDir);

  if (notifiedIds.has(article.id)) {
    return {
      notified: false,
      alreadySent: true,
      sentCount: 0,
      failedCount: 0,
      totalActive: activeSubs.length,
      smtpConfigured: isSmtpConfigured(),
    };
  }

  markArticleNotified(baseDir, article.id);

  if (activeSubs.length === 0 || !isSmtpConfigured()) {
    return {
      notified: false,
      sentCount: 0,
      failedCount: 0,
      totalActive: activeSubs.length,
      smtpConfigured: isSmtpConfigured(),
    };
  }

  const host = process.env.SMTP_HOST!.trim();
  const port = Number(process.env.SMTP_PORT || 587);
  const secure = process.env.SMTP_SECURE === 'true' || port === 465;
  const user = process.env.SMTP_USER!.trim();
  const pass = process.env.SMTP_PASS!.trim();
  const from = (process.env.SMTP_FROM || `"দেশকথন সংবাদ" <${user}>`).replace(/[\r\n]/g, '');

  const transporter = nodemailer.createTransport({
    host,
    port,
    secure,
    auth: { user, pass },
  });

  const cleanBase = safeHttpUrl(appBaseUrl, 'https://deshkothon.vercel.app').replace(/\/+$/, '');
  const articleUrl = `${cleanBase}/article/${encodeURIComponent(article.slug || article.id)}`;
  const safeTitle = article.title.replace(/[\r\n]+/g, ' ').trim();
  const safeExcerpt = (article.excerpt || '').replace(/[\r\n]+/g, ' ').trim();
  const safeCategory = (article.categoryName || 'সংবাদ').replace(/[\r\n]+/g, ' ').trim();
  const safeImg = safeHttpUrl(article.featuredImage, '');

  let sentCount = 0;
  let failedCount = 0;

  for (const sub of activeSubs) {
    const unsubUrl = `${cleanBase}/?unsubscribe=${encodeURIComponent(sub.unsubscribeToken)}`;
    const htmlBody = `
<!DOCTYPE html>
<html lang="bn">
<head><meta charset="utf-8" /></head>
<body style="margin:0;padding:0;background:#f5f5f4;font-family:Arial,sans-serif;color:#1c1917;">
  <table width="100%" cellpadding="0" cellspacing="0" style="padding:24px 12px;">
    <tr>
      <td align="center">
        <table width="600" cellpadding="0" cellspacing="0" style="max-width:600px;background:#ffffff;border:1px solid #e7e5e4;border-radius:4px;overflow:hidden;">
          <tr>
            <td style="background:#881337;padding:18px 24px;color:#ffffff;">
              <strong style="font-size:20px;letter-spacing:0.5px;">দেশকথন</strong>
              <span style="display:block;font-size:12px;color:#fecdd3;margin-top:4px;">সর্বশেষ ব্রেকিং সংবাদ অ্যালার্ট · ${escapeHtml(safeCategory)}</span>
            </td>
          </tr>
          ${
            safeImg
              ? `<tr><td><img src="${escapeHtml(safeImg)}" alt="" style="width:100%;max-height:280px;object-fit:cover;display:block;" /></td></tr>`
              : ''
          }
          <tr>
            <td style="padding:24px;">
              <h1 style="margin:0 0 12px 0;font-size:20px;line-height:1.4;color:#1c1917;">${escapeHtml(safeTitle)}</h1>
              <p style="margin:0 0 20px 0;font-size:14px;line-height:1.6;color:#44403c;">${escapeHtml(safeExcerpt)}</p>
              <a href="${escapeHtml(articleUrl)}" style="display:inline-block;background:#881337;color:#ffffff;text-decoration:none;font-weight:bold;font-size:14px;padding:11px 22px;border-radius:4px;">সম্পূর্ণ সংবাদ পড়ুন</a>
            </td>
          </tr>
          <tr>
            <td style="padding:16px 24px;background:#fafaf9;border-top:1px solid #e7e5e4;font-size:12px;color:#78716c;">
              আপনি দেশকথনের লাইভ সংবাদ ইমেইল অ্যালার্টে সাবস্ক্রাইব করেছেন। বন্ধ করতে <a href="${escapeHtml(unsubUrl)}" style="color:#881337;">এখানে ক্লিক করুন</a>।
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

    const textBody = `দেশকথন — ${safeCategory}\n\n${safeTitle}\n\n${safeExcerpt}\n\nবিস্তারিত পড়ুন: ${articleUrl}\n\nসাবস্ক্রিপশন বাতিল করতে ভিজিট করুন: ${unsubUrl}`;

    try {
      await transporter.sendMail({
        from,
        to: sub.email,
        subject: `[দেশকথন] ${safeTitle.slice(0, 120)}`,
        text: textBody,
        html: htmlBody,
      });
      sentCount += 1;
    } catch {
      failedCount += 1;
    }
  }

  return {
    notified: sentCount > 0,
    sentCount,
    failedCount,
    totalActive: activeSubs.length,
    smtpConfigured: true,
  };
}
