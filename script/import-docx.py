#!/usr/bin/env python
"""Import the GWH book draft (.docx) into VitePress chapter previews.

Splits the draft at Heading 1 boundaries. Front matter (Prologue,
Introduction) is published in full; chapters are truncated to a preview
(beginning only) with a buy-the-book banner appended.

Usage:
    python script/import-docx.py "path/to/draft.docx"

The draft stays OUT of the repo — only the generated previews land in
docs/. Re-run after receiving an updated draft.
"""
import re
import sys
from pathlib import Path

import docx

DOCS = Path(__file__).resolve().parent.parent / 'docs'
CHAPTERS_DIR = DOCS / 'chapters'

# Preview length: paragraphs until this many words OR this fraction of
# the chapter — whichever comes first. Short chapters leak proportionally
# less, so a 500-word stub doesn't publish its whole draft.
PREVIEW_WORDS = 380
PREVIEW_MAX_FRACTION = 0.45

# Headings that are published in full (the free sample) vs. previewed.
FULL_SECTIONS = {'Prologue', 'Introduction'}
# Headings skipped entirely (placeholder/empty in the current draft).
SKIP_SECTIONS = {'Dedication', 'Acknowledgement', 'About the Author'}

ROMAN = {'ONE': 1, 'TWO': 2, 'THREE': 3, 'FOUR': 4, 'FIVE': 5,
         'SIX': 6, 'SEVEN': 7, 'EIGHT': 8, 'NINE': 9, 'TEN': 10}


def para_runs_md(p):
    """Render a paragraph's runs as markdown, preserving bold/italic."""
    # Word splits runs at every style-record boundary, so an author
    # bolding 'First,' arrives as 'First' + ',' in two bold runs —
    # adjacent same-format runs must merge or markdown sees the
    # '**First****,**' seam and prints literal asterisks.
    merged = []
    for r in p.runs:
        if not r.text:
            continue
        if merged and merged[-1][0] == (r.bold, r.italic):
            merged[-1][1] += r.text
        else:
            merged.append([(r.bold, r.italic), r.text])
    parts = []
    for (bold, italic), t in merged:
        # leading/trailing spaces must live OUTSIDE the markers or
        # markdown treats them as literal asterisks
        m = re.match(r'^(\s*)(.*?)(\s*)$', t, re.S)
        lead, core, trail = m.groups()
        if core:
            if bold:
                core = f'**{core}**'
            if italic:
                core = f'*{core}*'
        parts.append(lead + core + trail)
    return ''.join(parts).strip()


def is_all_bold(p):
    runs = [r for r in p.runs if r.text.strip()]
    return bool(runs) and all(r.bold for r in runs)


def section_md(paras, preview):
    """Convert section paragraphs to markdown lines.

    preview=True truncates at PREVIEW_WORDS / PREVIEW_MAX_FRACTION and
    appends the preview banner.
    """
    blocks = []          # list of (kind, text)
    total_words = sum(len(p.text.split()) for p in paras if p.text.strip())
    words = 0
    for p in paras:
        text = p.text.strip()
        if not text:
            continue
        if preview and (words >= PREVIEW_WORDS
                        or words >= total_words * PREVIEW_MAX_FRACTION):
            break
        words += len(text.split())

        if is_all_bold(p):
            # numbered bold paragraphs (e.g. Green New Deal items) read
            # as an ordered list, not headings
            m = re.match(r'^(\d+)\.\s*(.*)$', text, re.S)
            if m:
                blocks.append(('li', f'{m.group(1)}. {m.group(2).strip()}'))
            else:
                blocks.append(('h', text))
        else:
            blocks.append(('p', para_runs_md(p)))

    out = []
    for kind, text in blocks:
        if kind == 'h':
            out.append(f'\n## {text}\n')
        else:
            out.append(text + '\n')
    if preview:
        # Plain paragraph, not a ::: container: the container's
        # <p class="custom-block-title"> is a DOM sync element with no
        # narrated AST counterpart — it shifts every highlight after it.
        out.append(
            '\n---\n\n'
            '**Preview.** This is the opening of the chapter. '
            '[Buy the book](/buy) to keep reading — or pick another chapter.\n'
        )
    return '\n'.join(out).strip() + '\n'


def slugify(title):
    s = re.sub(r'[^a-z0-9]+', '-', title.lower()).strip('-')
    return s


def frontmatter(title):
    return f'---\ntitle: {title}\n---\n'


PLAYER = ('\n<ClientOnly>\n'
          '  <StickyAudioPlayer :audioSrc="$frontmatter.audio" />\n'
          '</ClientOnly>\n')


def main(docx_path):
    doc = docx.Document(docx_path)
    paras = doc.paragraphs

    # split at Heading 1
    sections = []  # (heading_text, [paragraphs])
    cur_head, cur = None, []
    for p in paras:
        if p.style.name == 'Heading 1':
            if cur_head is not None:
                sections.append((cur_head, cur))
            cur_head, cur = p.text.strip(), []
        else:
            cur.append(p)
    if cur_head is not None:
        sections.append((cur_head, cur))

    CHAPTERS_DIR.mkdir(parents=True, exist_ok=True)
    manifest = []

    for head, body in sections:
        if head in SKIP_SECTIONS:
            print(f'skip   {head}')
            continue

        m = re.match(r'^CHAPTER\s+([A-Z]+)\s*\n\s*(.*)$', head)
        if m:
            num, title = ROMAN.get(m.group(1), 0), m.group(2).strip()
            slug = f'chapter-{num:02d}-{slugify(title)}'
            page_title = f'Chapter {num} — {title}'
            h1 = f'# Chapter {num}: {title}'
            rel = f'chapters/{slug}'
            preview = True
        else:
            slug = slugify(head)
            page_title = head
            h1 = f'# {head}'
            rel = slug
            preview = head not in FULL_SECTIONS

        body_md = section_md(body, preview)
        page = frontmatter(page_title) + PLAYER + f'\n{h1}\n\n' + body_md
        out = DOCS / f'{rel}.md'
        out.parent.mkdir(parents=True, exist_ok=True)
        out.write_text(page, encoding='utf-8')
        manifest.append((page_title, f'/{rel}'))
        words = len(body_md.split())
        print(f'wrote  docs/{rel}.md  ({words} words, {"preview" if preview else "full"})')

    print('\nmanifest for config.mjs readingOrder:')
    for title, link in manifest:
        print(f"  {{ text: '{title}', link: '{link}' }},")


if __name__ == '__main__':
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    main(sys.argv[1])
