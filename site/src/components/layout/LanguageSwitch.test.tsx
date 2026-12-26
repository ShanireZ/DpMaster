import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import LanguageSwitch from './LanguageSwitch.tsx'
import { LOCALES } from '../../i18n/locales.ts'

const STORAGE_KEY = 'dp-master-locale'

// Node 自帶的 localStorage 沒有指定檔案時是 undefined，會蓋掉 jsdom 的。
const saved = new Map<string, string>()
const storage = {
  getItem: (key: string) => saved.get(key) ?? null,
  setItem: (key: string, value: string) => { saved.set(key, value) },
}

async function renderAt(path: string, languages: string[] = ['zh-CN']) {
  vi.spyOn(navigator, 'languages', 'get').mockReturnValue(languages)
  render(<MemoryRouter initialEntries={[path]}><LanguageSwitch /></MemoryRouter>)
  await act(async () => {})
}
const switchButton = () => screen.getByRole('button', { name: /简体中文/ })
// jsdom 沒有整頁導覽；攔下來只看連結本身。
const stopNavigation = (event: Event) => event.preventDefault()

describe('LanguageSwitch', () => {
  beforeEach(() => {
    saved.clear()
    vi.stubGlobal('localStorage', storage)
    window.addEventListener('click', stopNavigation)
  })
  afterEach(() => {
    window.removeEventListener('click', stopNavigation)
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('links every language to the same lesson', async () => {
    await renderAt('/part/b/lis')
    fireEvent.click(switchButton())
    const links = within(screen.getByRole('list')).getAllByRole('link')
    expect(links.map((link) => link.getAttribute('href')))
      .toEqual(LOCALES.map(({ prefix }) => `${prefix}/part/b/lis`))
    expect(links.map((link) => link.getAttribute('lang'))).toEqual(LOCALES.map(({ lang }) => lang))
    expect(links.filter((link) => link.getAttribute('aria-current') === 'true')).toHaveLength(1)
  })

  it('keeps the search on the problem index and sends unknown pages home', async () => {
    await renderAt('/problems?q=P1048')
    fireEvent.click(switchButton())
    expect(screen.getByRole('link', { name: 'English' }).getAttribute('href')).toBe('/en/problems?q=P1048')
  })

  it('sends an unknown page to the home page of the chosen language', async () => {
    await renderAt('/no-such-page?q=1')
    fireEvent.click(switchButton())
    expect(screen.getByRole('link', { name: 'Deutsch' }).getAttribute('href')).toBe('/de')
  })

  it('remembers the chosen language', async () => {
    await renderAt('/')
    fireEvent.click(switchButton())
    fireEvent.click(screen.getByRole('link', { name: '日本語' }))
    expect(saved.get(STORAGE_KEY)).toBe('ja')
  })

  it('closes on Escape and returns focus to the button', async () => {
    await renderAt('/')
    fireEvent.click(switchButton())
    expect(switchButton().getAttribute('aria-expanded')).toBe('true')
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(switchButton().getAttribute('aria-expanded')).toBe('false')
    expect(document.activeElement === switchButton()).toBe(true)
  })

  it('offers the reader their own language and never asks again once dismissed', async () => {
    await renderAt('/part/a/01', ['ko-KR', 'en'])
    expect(screen.getByRole('link', { name: '한국어로 읽기' }).getAttribute('href')).toBe('/ko/part/a/01')
    fireEvent.click(screen.getByRole('button', { name: '留在这一页的语言' }))
    expect(screen.queryAllByRole('link', { name: '한국어로 읽기' })).toHaveLength(0)
    expect(saved.get(STORAGE_KEY)).toBe('zh-Hans')
  })

  it('stays quiet when the page already matches the reader', async () => {
    await renderAt('/', ['zh-CN', 'en'])
    expect(screen.queryAllByRole('link')).toHaveLength(0)
  })

  it('drops the offer once the reader scrolls into the page', async () => {
    await renderAt('/', ['fr-FR'])
    expect(screen.queryAllByRole('link', { name: 'Lire en français' })).toHaveLength(1)
    vi.spyOn(window, 'scrollY', 'get').mockReturnValue(400)
    fireEvent.scroll(window)
    expect(screen.queryAllByRole('link', { name: 'Lire en français' })).toHaveLength(0)
  })
})
