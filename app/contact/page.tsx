'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Mail, Send, CheckCircle2, Loader2, AlertCircle } from 'lucide-react';
import { consumeLegalReturnPath, syncLegalReturnPathFromReferrer } from '@/lib/utils';

const CATEGORIES = [
  '不具合の報告',
  '機能のご要望',
  'データの削除依頼',
  'その他',
] as const;

type ContactCategory = (typeof CATEGORIES)[number];

export default function ContactPage() {
  const router = useRouter();
  const [category, setCategory] = useState<ContactCategory>('不具合の報告');
  const [name, setName] = useState('');
  const [replyEmail, setReplyEmail] = useState('');
  const [message, setMessage] = useState('');
  const [website, setWebsite] = useState(''); // ハニーポット用
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    syncLegalReturnPathFromReferrer();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    const trimmedMsg = message.trim();
    if (trimmedMsg.length < 5) {
      setErrorMsg('お問い合わせ内容は 5 文字以上で入力してください。');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          category,
          name: name.trim(),
          replyEmail: replyEmail.trim(),
          message: trimmedMsg,
          website,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorMsg(data.error || '送信に失敗しました。時間をおいて再度お試しください。');
        setSubmitting(false);
        return;
      }

      setSubmitted(true);
      setMessage('');
    } catch {
      setErrorMsg('通信に失敗しました。電波状況を確認して再度お試しください。');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto p-4 mt-4 space-y-5 pb-20">
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={() => router.push(consumeLegalReturnPath())}
          className="inline-flex items-center gap-1.5 text-sm bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-200 px-3.5 py-2 rounded-lg font-bold hover:bg-gray-200 dark:hover:bg-gray-700 transition-colors shadow-sm"
        >
          <ArrowLeft size={16} /> 戻る
        </button>
        <Link
          href="/privacy"
          replace
          className="text-xs font-bold text-gray-500 dark:text-gray-400 hover:text-blue-600 dark:hover:text-blue-400 transition-colors"
        >
          プライバシーポリシーを見る →
        </Link>
      </div>

      <div className="bg-white dark:bg-gray-900 rounded-xl shadow-md border-t-4 border-t-blue-500 p-6 sm:p-8 space-y-6">
        <div className="border-b dark:border-gray-800 pb-4">
          <div className="flex items-center gap-2 text-blue-600 dark:text-blue-400 mb-1">
            <Mail size={21} />
            <span className="text-xs font-bold tracking-wider uppercase">Contact</span>
          </div>
          <h1 className="text-2xl font-extrabold text-gray-800 dark:text-gray-100">
            お問い合わせ
          </h1>
          <p className="text-xs sm:text-sm text-gray-500 dark:text-gray-400 mt-1 leading-relaxed">
            不具合の報告、機能のご要望、データの削除依頼などはこちらからお送りください。
          </p>
        </div>

        {submitted ? (
          <div className="py-6 text-center space-y-5">
            <div className="w-16 h-16 mx-auto rounded-full bg-green-100 dark:bg-green-900/30 flex items-center justify-center">
              <CheckCircle2 className="w-9 h-9 text-green-600 dark:text-green-400" />
            </div>
            <div className="space-y-2">
              <h2 className="text-lg font-extrabold text-gray-800 dark:text-gray-100">
                お問い合わせを送信しました！
              </h2>
              <p className="text-sm text-gray-600 dark:text-gray-400 leading-relaxed">
                ご連絡ありがとうございます。内容を確認のうえ、返信が必要な場合はご入力いただいたメールアドレス宛にご連絡いたします。
              </p>
            </div>
            <div className="flex flex-col sm:flex-row gap-2.5 max-w-sm mx-auto pt-2">
              <button
                type="button"
                onClick={() => router.push(consumeLegalReturnPath())}
                className="flex-1 py-3 px-4 bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold rounded-xl shadow-sm transition-colors"
              >
                元のページへ戻る
              </button>
              <button
                type="button"
                onClick={() => {
                  setSubmitted(false);
                  setErrorMsg('');
                }}
                className="flex-1 py-3 px-4 bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-200 text-sm font-bold rounded-xl transition-colors"
              >
                続けて送る
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-5">
            {/* ハニーポット（ボット対策・人間には非表示） */}
            <input
              type="text"
              name="website"
              value={website}
              onChange={e => setWebsite(e.target.value)}
              className="hidden"
              tabIndex={-1}
              autoComplete="off"
              aria-hidden="true"
            />

            {/* 種別 */}
            <div className="space-y-2">
              <label className="block text-sm font-bold text-gray-800 dark:text-gray-200">
                お問い合わせ種別
              </label>
              <div className="grid grid-cols-2 gap-2">
                {CATEGORIES.map(item => {
                  const selected = category === item;
                  return (
                    <button
                      key={item}
                      type="button"
                      onClick={() => setCategory(item)}
                      className={`py-2.5 px-3 rounded-xl text-xs sm:text-sm font-bold border transition-colors ${
                        selected
                          ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
                          : 'bg-gray-50 dark:bg-gray-800 text-gray-700 dark:text-gray-300 border-gray-200 dark:border-gray-700 hover:bg-blue-50 dark:hover:bg-gray-700'
                      }`}
                    >
                      {item}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* お名前（任意） */}
            <div className="space-y-1.5">
              <label
                htmlFor="contact-name"
                className="block text-sm font-bold text-gray-800 dark:text-gray-200"
              >
                お名前 <span className="text-xs font-normal text-gray-400">（任意）</span>
              </label>
              <input
                id="contact-name"
                type="text"
                value={name}
                onChange={e => setName(e.target.value)}
                maxLength={80}
                placeholder="例: たろう（匿名でもOK）"
                className="w-full p-3 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 dark:text-gray-100 rounded-xl text-sm outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            {/* 返信用メールアドレス（任意） */}
            <div className="space-y-1.5">
              <label
                htmlFor="contact-email"
                className="block text-sm font-bold text-gray-800 dark:text-gray-200"
              >
                返信用メールアドレス <span className="text-xs font-normal text-gray-400">（任意）</span>
              </label>
              <input
                id="contact-email"
                type="email"
                value={replyEmail}
                onChange={e => setReplyEmail(e.target.value)}
                maxLength={200}
                placeholder="返信が必要な場合のみ入力してください"
                className="w-full p-3 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 dark:text-gray-100 rounded-xl text-sm outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            {/* お問い合わせ内容（必須） */}
            <div className="space-y-1.5">
              <label
                htmlFor="contact-message"
                className="block text-sm font-bold text-gray-800 dark:text-gray-200"
              >
                お問い合わせ内容 <span className="text-red-500">*</span>
                <span className="text-xs font-normal text-gray-400 ml-1">（5文字以上）</span>
              </label>
              <textarea
                id="contact-message"
                required
                rows={5}
                value={message}
                onChange={e => setMessage(e.target.value)}
                maxLength={2000}
                placeholder="具体的な内容をご記入ください"
                className="w-full p-3 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 dark:text-gray-100 rounded-xl text-sm outline-none focus:ring-2 focus:ring-blue-500 resize-y leading-relaxed"
              />
              <div className="flex items-center justify-between gap-2 text-[11px] text-gray-400 dark:text-gray-500">
                <span className="whitespace-nowrap">※運営者への送信のみに使用します</span>
                <span className="tabular-nums shrink-0">{message.length} / 2000</span>
              </div>
            </div>

            {errorMsg && (
              <div className="flex items-start gap-2 p-3 rounded-xl bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800/50 text-red-700 dark:text-red-300 text-xs sm:text-sm font-bold">
                <AlertCircle size={17} className="shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3.5 px-6 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed text-white font-bold text-sm sm:text-base rounded-xl shadow-md transition-all flex items-center justify-center gap-2"
            >
              {submitting ? (
                <>
                  <Loader2 size={18} className="animate-spin" />
                  <span>送信中...</span>
                </>
              ) : (
                <>
                  <Send size={17} />
                  <span>送信する</span>
                </>
              )}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
