# Whiteboard

Supabase 連携の共同ホワイトボードです。Jamboard っぽい操作感を意識して、手書き・付箋・パン・ズームをまとめています。

## できること

- 手書きのストローク描画
- Sticky メモの追加と編集
- パンとズーム
- ボードの作成と切り替え
- Supabase への保存と Realtime 同期
- Supabase 未接続時のローカルデモ
- ローカル保存の書き出しと読み込み

## まず動かす

1. `index.html` をローカルサーバーで開く
2. 右サイドバーの `Supabase URL` と `Anon key` を入れる
3. `Connect` を押す

ローカルだけで試すなら `Local demo` を押してください。
ローカルで育てた状態を別コピーにしたいときは `Save copy` と `Load copy` を使います。

## Supabase

このプロジェクトは `supabase init` で初期化済みです。

- マイグレーション: `supabase/migrations/20260522103534_init_whiteboard.sql`
- seed: `supabase/seed.sql`

本番やローカル DB に反映する場合は、対象環境に合わせて `supabase db push` か `supabase db reset` を使ってください。

## 操作

- `Pen` で描画
- `Highlight` で蛍光ペン
- `Sticky` で付箋を追加
- `Hand` でパン
- `Eraser` で消去
- `Space + drag` でパン
- `1`〜`5` でツール切り替え
- `Cmd/Ctrl + Z` で直前の要素を削除
- `Save copy` で JSON を書き出し
- `Load copy` で JSON を読み込み
- `Reset local` でローカル保存を初期化
