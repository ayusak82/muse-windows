# Muse Windows版 安全強化版（非公式・個人利用）

> **これは公式アプリではありません。** Muse / Meta 公式とは関係のない、個人が制作した非公式アプリです。
> [yorukaze-luru/muse-windows](https://github.com/yorukaze-luru/muse-windows) v1.2.1 のフォークに、安全強化を加えたものです。

Muse（muse.ai）を Windows の単独ウィンドウで使えるようにする Electron ラッパーです。ログインは公式ページ上で行います（パスワードを扱う仕組みはありません）。

## 上流版からの変更点（安全強化）

- **プラグイン機能を全面的に削除しました。** `plugins` フォルダの走査、プラグインEXEの自動起動、署名なしzipのダウンロード／展開、Muse Link のカタログ・旧形式検出、レジストリ照会、プロセス終了処理はすべてありません。本体は子プロセスを一切起動しません。
- **自動更新の参照先をこのフォーク（ayusak82/muse-windows）の Releases に変更しました。** 上流作者のリリースは自動では入りません。
- **ポップアップ／画面遷移の許可を厳格化しました。** URLに `auth` や `login` が含まれるだけで許可する上流のフォールバックを削除し、許可ドメイン（muse.ai とログイン用IDプロバイダ）のみアプリ内で開きます。それ以外は既定ブラウザで開きます。
- **Web権限は既定で拒否します。** 例外は muse.ai 上でのマイク（音声入力）のみです。
- **開発者ツールメニューを削除し、Electron の sandbox を有効化しました。**
- アプリ名と `appId` を変更しました（`com.ayusak82.muse-windows-hardened`、v1.3.0〜）。

## ダウンロード

このフォークの Releases からどうぞ（ビルドは GitHub Actions で行われます）。

| ファイル | 内容 |
|---|---|
| `Muse-Windows-Setup-x.y.z.zip` | インストーラー（zipを解凍して実行。自動更新あり） |
| `Muse-Windows-Portable-x.y.z.zip` | インストール不要の単一EXE版（別リリース `portable-vx.y.z`、自動更新なし） |

## 注意

- 未署名のため、Windows SmartScreen の警告が出ることがあります
- 非公式・個人利用のプロジェクトです。Muse / Meta 公式とは関係ありません
- Mac版 Muse の専用機能（どこでも音声入力など）は再現できません
- プラグイン（Muse Link 等）は使えません。必要な場合は上流版を検討してください

## 構成

- `app/` — Muse アプリ（Electron ラッパー）
- リリースは GitHub Actions で自動化しています
