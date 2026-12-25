import { NextResponse } from 'next/server';

const ALLOWED_CATEGORIES = [
  '不具合の報告',
  '機能のご要望',
  'データの削除依頼',
  'その他',
] as const;

type ContactCategory = (typeof ALLOWED_CATEGORIES)[number];

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// 簡易インメモリ連投制限（同一IPあたり60秒間で最大3件）
const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX = 3;
const recentRequests = new Map<string, number[]>();

function isRateLimited(key: string): boolean {
  const now = Date.now();
  const timestamps = (recentRequests.get(key) || []).filter(t => now - t < RATE_LIMIT_WINDOW_MS);
  if (timestamps.length >= RATE_LIMIT_MAX) {
    recentRequests.set(key, timestamps);
    return true;
  }
  timestamps.push(now);
  recentRequests.set(key, timestamps);
  return false;
}

export async function POST(request: Request) {
  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: 'リクエストの形式が正しくありません。' },
      { status: 400 }
    );
  }

  // ハニーポット（ボット対策）：隠しフィールドに値があれば送信せず成功扱い
  const website = typeof body.website === 'string' ? body.website.trim() : '';
  if (website.length > 0) {
    return NextResponse.json({ ok: true });
  }

  // レート制限チェック
  const forwardedFor = request.headers.get('x-forwarded-for');
  const clientKey = forwardedFor ? forwardedFor.split(',')[0].trim() : 'unknown';
  if (isRateLimited(clientKey)) {
    return NextResponse.json(
      { error: '短時間に連続で送信されています。1分ほど待ってから再度お試しください。' },
      { status: 429 }
    );
  }

  // 入力バリデーション・整形
  const rawCategory = typeof body.category === 'string' ? body.category.trim() : '';
  const category: ContactCategory = (ALLOWED_CATEGORIES as readonly string[]).includes(rawCategory)
    ? (rawCategory as ContactCategory)
    : 'その他';

  const name = typeof body.name === 'string' ? body.name.trim().slice(0, 80) : '';
  const replyEmail = typeof body.replyEmail === 'string' ? body.replyEmail.trim().slice(0, 200) : '';
  const message = typeof body.message === 'string' ? body.message.trim() : '';

  if (replyEmail && !EMAIL_REGEX.test(replyEmail)) {
    return NextResponse.json(
      { error: '返信用メールアドレスの形式を確認してください。' },
      { status: 400 }
    );
  }

  if (message.length < 5) {
    return NextResponse.json(
      { error: 'お問い合わせ内容は 5 文字以上で入力してください。' },
      { status: 400 }
    );
  }

  if (message.length > 2000) {
    return NextResponse.json(
      { error: 'お問い合わせ内容は 2000 文字以内で入力してください。' },
      { status: 400 }
    );
  }

  // 環境変数チェック（転送先アドレスはコードに一切書かずサーバー環境変数でのみ管理）
  const apiKey = process.env.RESEND_API_KEY;
  const toEmail = process.env.CONTACT_TO_EMAIL;
  const fromEmail = process.env.CONTACT_FROM_EMAIL || '最強調整 お問い合わせ <onboarding@resend.dev>';

  if (!apiKey || !toEmail) {
    console.error('CONTACT API: RESEND_API_KEY または CONTACT_TO_EMAIL が未設定です。');
    return NextResponse.json(
      { error: '現在お問い合わせフォームの送信準備中です。しばらく経ってから再度お試しください。' },
      { status: 503 }
    );
  }

  const sentAtJst = new Date().toLocaleString('ja-JP', { timeZone: 'Asia/Tokyo' });
  const textBody = [
    '「最強調整」のお問い合わせフォームから新しいメッセージが届きました。',
    '',
    `■ 種別: ${category}`,
    `■ お名前: ${name || '（未入力・匿名）'}`,
    `■ 返信用メール: ${replyEmail || '（未入力）'}`,
    `■ 送信日時: ${sentAtJst} (JST)`,
    '',
    '■ 内容:',
    message,
  ].join('\n');

  const payload: Record<string, unknown> = {
    from: fromEmail,
    to: [toEmail],
    subject: `【最強調整】${category}（${name || '匿名ユーザー'}）`,
    text: textBody,
  };
  if (replyEmail) {
    payload.reply_to = replyEmail;
  }

  try {
    const resendRes = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    if (!resendRes.ok) {
      const errDetail = await resendRes.text();
      console.error('Resend API エラー:', resendRes.status, errDetail);
      return NextResponse.json(
        { error: '送信に失敗しました。時間をおいて再度お試しください。' },
        { status: 502 }
      );
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('お問い合わせ送信中の通信エラー:', err);
    return NextResponse.json(
      { error: '送信に失敗しました。通信環境を確認して再度お試しください。' },
      { status: 502 }
    );
  }
}
