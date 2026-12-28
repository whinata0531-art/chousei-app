import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowLeft, CalendarCheck, Repeat2, Clock, ShieldCheck } from 'lucide-react';
import BrandLogo from '@/app/components/BrandLogo';

export const metadata: Metadata = {
  title: '最強調整について',
  description:
    '最強調整は、登録不要ですぐ使える無料の日程調整アプリです。Googleカレンダー連携による予定の自動反映、過去回答の再利用、固定シフト登録で、「調整さん」の代わりとしても快適に使えます。',
  alternates: {
    canonical: '/about',
  },
};

const FEATURES = [
  {
    icon: CalendarCheck,
    title: 'Googleカレンダー連携（任意）',
    body: 'Googleログインしてボタンを押すだけで、すでに予定が入っている候補日時を自動で「×」に反映できます。予定タイトルや内容などの詳細は一切保存せず、ブラウザ上での重複判定のみに使用します。',
  },
  {
    icon: Repeat2,
    title: '過去回答の再利用',
    body: '複数のイベント調整が並行していても、同じ日時への回答メモを別のイベントへワンタップで反映できるため、毎回同じスケジュールを入力し直す手間を減らせます。',
  },
  {
    icon: Clock,
    title: '固定シフト登録',
    body: '毎週のバイト・授業・定例予定などを曜日ごとに登録しておけば、回答画面でワンタップ反映できます。深夜（日跨ぎ）の時間枠にも対応しています。',
  },
] as const;

export default function AboutPage() {
  return (
    <div className="max-w-2xl mx-auto px-4 space-y-5 pb-6">
      <div className="sticky top-0 z-30 h-14 -mx-4 px-4 bg-white/95 dark:bg-[#0a0a0a]/95 backdrop-blur-md border-b border-gray-100 dark:border-gray-800/80 flex items-center justify-between">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-sm bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-200 px-3.5 py-2 rounded-lg font-bold hover:bg-gray-200 dark:hover:bg-gray-700 transition-colors shadow-sm"
        >
          <ArrowLeft size={16} /> イベント作成
        </Link>
        <Link
          href="/privacy"
          className="text-xs font-bold text-gray-500 dark:text-gray-400 hover:text-blue-600 dark:hover:text-blue-400 transition-colors"
        >
          プライバシーポリシー →
        </Link>
      </div>

      <article className="bg-white dark:bg-gray-900 rounded-xl shadow-md border-t-4 border-t-blue-500 p-6 sm:p-8 space-y-7">
        <header className="space-y-3 border-b dark:border-gray-800 pb-5">
          <div className="flex items-center">
            <BrandLogo />
          </div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-gray-800 dark:text-gray-100 leading-snug">
            無料で使える、Googleカレンダー連携対応の日程調整アプリ
          </h1>
          <p className="text-sm text-gray-600 dark:text-gray-400 leading-relaxed">
            最強調整は、アカウント登録・ログインなしですぐに使えるシンプルな日程調整サービスです。飲み会・ゼミ・サークル・打ち合わせなど、複数人の予定をまとめる場面で「調整さん」の代わりとしても気軽に使えます。
          </p>
        </header>

        <section className="space-y-3">
          <h2 className="text-base font-bold text-gray-800 dark:text-gray-100">
            主な特徴
          </h2>
          <div className="space-y-3">
            {FEATURES.map(({ icon: Icon, title, body }) => (
              <div
                key={title}
                className="flex items-start gap-3 p-4 rounded-xl bg-gray-50/80 dark:bg-gray-800/50 border border-gray-100 dark:border-gray-800"
              >
                <div className="w-9 h-9 rounded-lg bg-blue-50 dark:bg-blue-500/15 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                  <Icon size={18} />
                </div>
                <div className="space-y-1 min-w-0">
                  <h3 className="text-sm font-bold text-gray-800 dark:text-gray-100">
                    {title}
                  </h3>
                  <p className="text-xs sm:text-sm text-gray-600 dark:text-gray-400 leading-relaxed">
                    {body}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="space-y-3">
          <h2 className="text-base font-bold text-gray-800 dark:text-gray-100">
            使い方
          </h2>
          <ol className="space-y-2 text-sm text-gray-600 dark:text-gray-400 list-decimal pl-5 leading-relaxed">
            <li>イベント名と候補日時を入力して作成します（期間・曜日指定の一括作成にも対応）。</li>
            <li>発行された短縮 URL を LINE やグループチャットで共有します。</li>
            <li>参加者が ⭕️・🔺・❌ で回答すると、リアルタイムで集計されます。</li>
          </ol>
        </section>

        <section className="p-4 rounded-xl bg-blue-50/70 dark:bg-blue-900/20 border border-blue-100 dark:border-blue-800/40 space-y-2 text-xs sm:text-sm text-gray-700 dark:text-gray-300 leading-relaxed">
          <div className="flex items-center gap-2 font-bold text-gray-800 dark:text-gray-100">
            <ShieldCheck size={17} className="text-blue-600 dark:text-blue-400 shrink-0" />
            <span>Googleデータの取り扱いについて</span>
          </div>
          <p className="text-gray-600 dark:text-gray-400">
            Googleカレンダー連携は任意機能です。読み取り専用権限（
            <code className="text-xs bg-white dark:bg-gray-800 px-1.5 py-0.5 rounded border dark:border-gray-700">
              calendar.events.readonly
            </code>
            ）で予定の重複を判定するためだけに利用し、予定の詳細データをサーバーへ保存・第三者提供することはありません。詳しくは
            <Link
              href="/privacy"
              className="text-blue-600 dark:text-blue-400 font-bold underline hover:opacity-80 mx-0.5"
            >
              プライバシーポリシー
            </Link>
            をご覧ください。
          </p>
        </section>

        <div className="pt-2 flex flex-col sm:flex-row gap-2.5">
          <Link
            href="/"
            className="flex-1 py-3 px-4 bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold rounded-xl text-center shadow-sm transition-colors"
          >
            今すぐイベントを作成する
          </Link>
          <Link
            href="/contact"
            className="py-3 px-4 bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-200 text-sm font-bold rounded-xl text-center transition-colors"
          >
            お問い合わせ
          </Link>
        </div>
      </article>
    </div>
  );
}
