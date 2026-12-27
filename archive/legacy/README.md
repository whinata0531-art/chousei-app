# 退避済みの過去コード（archive/legacy）

このフォルダは、現在使用していない過去の機能・コードを **削除せずに保管** するための退避場所です。  
`tsconfig.json` の `exclude` に `"archive"` を追加しているため、TypeScript チェックおよび Next.js ビルドには影響しません。

## 退避一覧

| ファイル | 元の場所 | 内容 |
| --- | --- | --- |
| `MyScheduleTab.tsx` | `app/components/MyScheduleTab.tsx` | イベント画面用のマイスケジュール（確定日程）タブ |
| `TopMyScheduleTab.tsx` | `app/components/TopMyScheduleTab.tsx` | トップ画面用のマイスケジュール（確定日程）タブ |
| `legacyHooksSnippets.ts` | `app/hooks/useEventLogic.ts`, `app/hooks/useTopPageLogic.ts` | `mySchedules`・`fetchMySchedules`・`activeTab`（トップ）・`isEditingTitle`・`handleSaveEventInfo`・`handleDeleteEvent` の断片 |

※ もし将来「確定日程・マイスケジュール」を再導入したくなった場合は、ここから元の場所へ戻して利用できます。
