import { LOCALE } from './locale.ts'

const rules = new Intl.PluralRules(LOCALE.lang)

/** 譯文裡的 `{{0#item|items}}`：依這個語言的規則挑單數或複數寫法。 */
export function plural(value: unknown, one: string, other: string): string {
  return rules.select(Math.abs(Number(value))) === 'one' ? one : other
}
