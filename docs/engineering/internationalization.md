---
type: Engineering Contract
title: Internationalization Contract
description: Locales, URLs, translation catalogs, and the build that inlines them.
tags: [engineering, i18n, contract]
status: stable
generated: { by: anthropic/claude-code, at: 2026-12-26T08:00:00.000Z }
sources:
  - resource: ../../site/i18n/messages.ts
  - resource: ../../site/src/i18n/locales.ts
  - resource: ../../site/scripts/build.mts
---

# Internationalization contract

The site is written once, in Simplified Chinese. Every other language is a build of the same source with its text replaced, so structure, formulas, code, demos, and numbers cannot drift between languages.

## Locales and URLs

| Locale | URL prefix | `lang` |
|---|---|---|
| Simplified Chinese (source) | none | `zh-Hans` |
| Traditional Chinese (Taiwan) | `/zh-tw` | `zh-Hant-TW` |
| Japanese | `/ja` | `ja` |
| Korean | `/ko` | `ko` |
| English | `/en` | `en` |
| French | `/fr` | `fr` |
| German | `/de` | `de` |
| Spanish | `/es` | `es` |

- Existing URLs keep serving Simplified Chinese. The server and the client never redirect by browser language.
- The switch at the top right leads to the same page in the chosen language and keeps the section anchor. The choice is remembered.
- Each page is canonical to itself and lists all eight languages plus `x-default` as alternates.

## Catalogs

`site/src/locales/<locale>/<source path>.json` maps each source message to its translation. A message is one readable unit:

- a block of JSX text together with its inline elements. Inline elements become numbered tags (`<1>…</1>`, `<2/>`) and formulas stay readable as `$…$`; a translation may reorder them but must keep each one;
- a string or template literal, whose expressions become `{{0}}`, `{{1}}`. `{{0#item|items}}` picks a singular or plural form;
- one comment in a C++ sample. The program itself is never translated.

The same source literal has the same translation everywhere, because some literals are compared in code.

## Voice and terms

Translations use the words local programmers use, not word-for-word renderings of the Chinese, and read like a good teacher talking: clear and natural, never stiff, official, or slangy. [The glossary](i18n-glossary.md) fixes the terms and the form of address for each language; add a term there before using it in a catalog. Rewrite a sentence freely when its Chinese structure sounds foreign, as long as the claim, the conditions, and the numbers stay the same.

## Guarantees

The build fails when a message has no translation, when a tag, formula, or placeholder is missing or invented, when source-language characters are left in a translation, or when a catalog holds a message the source no longer has. `pnpm check:html` looks for leftover source text in every generated page. Unit and contract tests run on the untranslated source; browser tests also open every language.
