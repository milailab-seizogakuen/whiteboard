---
version: alpha
name: Whiteboard
description: "Supabase連携の共同ホワイトボードアプリ"
colors:
  primary: "#101418"
  secondary: "#F6F1E8"
  tertiary: "#FFCC66"
  neutral: "#6D8CFF"
  surface: "#20C997"
typography:
  h1:
    fontFamily: Noto Sans JP
    fontSize: 48px
    fontWeight: 600
    lineHeight: 1.1
    letterSpacing: -0.02em
  h2:
    fontFamily: Inter
    fontSize: 36px
    fontWeight: 600
    lineHeight: 1.2
    letterSpacing: -0.01em
rounded:
  sm: 4px
  md: 8px
  lg: 12px
  full: 9999px
spacing:
  xs: 4px
  sm: 8px
  md: 16px
  lg: 32px
  xl: 64px
---
## Overview

Whiteboard は **Supabase連携の共同ホワイトボードアプリ** を体現する ハンズオン参加者 に向けた **playful, clear, collaborative** なデザインシステム。

## Colors

- **Primary (#101418):** 主要なテキスト・見出しに使用
- **Secondary (#F6F1E8):** ボーダー・キャプション・メタデータに使用
- **Tertiary (#FFCC66):** インタラクション要素の強調・CTAに使用
- **Neutral (#6D8CFF):** ページのベース背景色
- **Surface (#20C997):** コンテンツカードの背景色

## Typography

タイポグラフィは **Inter, Noto Sans JP** を使用。

- **見出し:** Noto Sans JP 600weight、48px でインパクトを与える。

## Layout & Spacing

8pxベースのスペーシングスケールでレイアウトの一貫性を維持。
最大幅は 1200px、モバイルファーストでレスポンシブ対応。

## Components

プライマリーボタンは **#FFCC66** を背景に、白または `on-surface` 色のテキスト。
ボタンは `rounded.md`（8px）のコーナー丸めで親しみやすさを演出。

## Do's and Don'ts

- プライマリーカラー（#101418）は画面内で最も重要な要素にのみ使用
- 同一画面で2つ以上のフォントウェイトを混在させない
- WCAG AA コントラスト比（通常テキスト 4.5:1）を維持
- 角丸は同一ビュー内で統一する
