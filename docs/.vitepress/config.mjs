import { defineConfig } from 'vitepress'
import { createRequire } from 'module'

const pkg = createRequire(import.meta.url)('../../package.json')

// One sequence drives two surfaces: the navbar folds it into
// dropdowns, and transformPageData turns it into prev/next footers —
// so reading order and navigation order can never diverge.
// Add each new chapter/page here IN ORDER.
const readingOrder = [
  { text: 'About the Book', link: '/about' },
  { text: 'Chapter 1 — Placeholder', link: '/chapters/chapter-1' },
]

// Pages deliberately OUT of the footer chain (e.g. the home hero).
const CHAIN_EXCLUDE = new Set([
  'index.md',
])

// Guard the chain: transformPageData resolves links via findIndex (FIRST
// match wins), so a duplicate link silently loops prev/next. And any
// docs/*.md not listed here (or whitelisted above) is invisible to the
// footer path — fail loudly on both.
{
  const seen = new Set()
  for (const { link } of readingOrder) {
    if (seen.has(link)) throw new Error(`readingOrder duplicate link: ${link}`)
    seen.add(link)
  }
  const { readdirSync, readFileSync, statSync } = createRequire(import.meta.url)('fs')
  const { join, dirname } = createRequire(import.meta.url)('path')
  const { fileURLToPath } = createRequire(import.meta.url)('url')
  const DOCS = dirname(dirname(fileURLToPath(import.meta.url))) // repo docs/
  const skip = (rel) => rel.startsWith('public') || rel.startsWith('.vitepress')
  const walk = (d, out = []) => {
    for (const name of readdirSync(d)) {
      const p = join(d, name)
      const rel = p.slice(DOCS.length + 1).replace(/\\/g, '/')
      if (skip(rel)) continue
      if (statSync(p).isDirectory()) walk(p, out)
      else if (name.endsWith('.md') && !CHAIN_EXCLUDE.has(name)) out.push(rel)
    }
    return out
  }
  for (const rel of walk(DOCS)) {
    if (/^redirect:/m.test(readFileSync(`${DOCS}/${rel}`, 'utf8').slice(0, 800)))
      continue
    const route = '/' + rel.slice(0, -3).replace(/\/index$/, '')
    if (!seen.has(route))
      throw new Error(`page missing from readingOrder: ${rel} (route ${route})`)
  }
}

const bookItems = readingOrder.filter(item => item.link.startsWith('/chapters/'))

export default defineConfig({
  title: "Global Warming Heretic",
  description: "A narrated reading of the published book Global Warming Heretic.",
  // Project site → https://gwheretic.github.io/GWHeretic/
  // Change to '/' if a custom domain is wired up.
  base: '/GWHeretic/',
  cleanUrls: true,

  vite: {
    define: {
      __APP_VERSION__: JSON.stringify(pkg.version),
    },
  },

  head: [
    ['meta', { name: 'theme-color', content: '#b45309' }],
  ],

  themeConfig: {
    nav: [
      { text: 'Home', link: '/' },
      { text: 'The Book', items: bookItems },
      { text: 'About', link: '/about' },
    ],

    footer: {
      copyright: 'Global Warming Heretic'
    },

    socialLinks: [
      {
        icon: 'github',
        link: 'https://github.com/GWHeretic/GWHeretic',
        ariaLabel: 'Site Sourcecode'
      },
    ]
  },

  transformPageData(pageData) {
    const route = `/${pageData.relativePath.replace(/\.md$/, '').replace(/\/index$/, '/')}`
    const currentIndex = readingOrder.findIndex(item => item.link === route)

    if (currentIndex > -1) {
      if (currentIndex > 0) {
        pageData.frontmatter.prev = readingOrder[currentIndex - 1]
      }
      if (currentIndex < readingOrder.length - 1) {
        pageData.frontmatter.next = readingOrder[currentIndex + 1]
      }
    }
  }
})
