# DpMaster

[![License: GPL-3.0](https://img.shields.io/badge/license-GPL--3.0-blue.svg?style=flat-square)](LICENSE)
![React 19](https://img.shields.io/badge/React-19-61DAFB.svg?style=flat-square&logo=react&logoColor=black)
![Vite 8](https://img.shields.io/badge/Vite-8-9135FF.svg?style=flat-square&logo=vite&logoColor=white)
![TypeScript 7](https://img.shields.io/badge/TypeScript-7-3178C6.svg?style=flat-square&logo=typescript&logoColor=white)
[![CI](https://img.shields.io/github/actions/workflow/status/ShanireZ/DpMaster/ci.yml?branch=main&style=flat-square&label=ci)](https://github.com/ShanireZ/DpMaster/actions/workflows/ci.yml)
[![Site: dp.round1.cc](https://img.shields.io/badge/site-dp.round1.cc-blue.svg?style=flat-square)](https://dp.round1.cc)

[English](README.md) | [简体中文](README.zh-CN.md) | [繁體中文(TW)](README.zh-TW.md) | [日本語](README.ja.md)

DpMaster は、C++ でアルゴリズムを学ぶ人のためのインタラクティブな動的計画法コースです。簡体字中国語、繁体字中国語、英語、日本語、韓国語、フランス語、ドイツ語、スペイン語で読めます。七つの DP 分野にわたる 37 レッスンで、解説、編集可能なデモ、分野別ゲーム、コード例、検索可能な Luogu の問題索引を提供します。学習にアカウントは不要です。

[コースを開く](https://dp.round1.cc) · [貢献者向けドキュメント](docs/index.md) · [デプロイ](deploy.md)

## ローカルで実行

Node は [site/.node-version](site/.node-version)、pnpm は [site/package.json](site/package.json) に指定されたバージョンを使用します。Node と pnpm をグローバルにインストールしてください。Corepack は使わず、pnpm を直接実行します。

```bash
cd site
pnpm install --frozen-lockfile
pnpm dev
```

Vite が表示するローカル URL を開きます。完全なローカル検証は `site/` で `pnpm verify` を実行してください。前提条件と検証範囲は[検証手順](docs/operations/verification.md)を参照してください。

## 公開インターフェース

React/Vite の静的ビルドは各公開 URL に事前レンダリングした HTML と等価な `text/markdown` 表現を提供します。対話型デモとゲームはブラウザーでハイドレーションされます。デプロイ先は単一の正規オリジン [dp.round1.cc](https://dp.round1.cc) と一つの Cloudflare Worker です。

[カタログ](site/src/data/catalog.ts)がレッスンの識別子と順序を管理します。各レッスンの `ExampleCard` / `Exercise` が問題データの正本で、[problems.ts](site/src/data/problems.ts) は生成ファイルです。教材と UI の文章は簡体字中国語で書き、ほかの言語には[翻訳カタログ](docs/engineering/internationalization.md)で対応します。各文書はその言語で統一し、翻訳版もそれぞれの言語とナビゲーションを維持します。

## ライセンス

[GNU General Public License v3.0](LICENSE) に基づいて配布し、本書では `GPL-3.0` と表記します。同梱フォントは [assets/brand/fonts](assets/brand/fonts) 内の各ライセンスに従います。
