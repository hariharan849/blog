---
title: How this site works
date: 2026-11-11
summary: A Next.js portfolio where every page is a file in the repository, and Claude drafts the Daily Dose lessons from sources I pick.
tags: [nextjs, claude, github-actions]
---

*Updated December 27, 2026.*

This site has two jobs: show what I build, and turn the engineering writing I follow into short lessons I will actually read.

## The portfolio

The site is a **Next.js** app on Vercel. Posts, lessons, interview answers and project write-ups are Markdown files in a public GitHub repository. Publishing means committing a file, so there's no CMS or content database to look after.

## The Daily Dose

Each lesson starts from an article, a talk or a GitHub repository:

1. **Collect.** A Python job reads the sources I list, or a link I send it.
2. **Skip what's done.** It keeps a record of every item, so nothing is written twice.
3. **Extract.** Plain Python pulls out the text. For a repository, it takes the README and the main files.
4. **Write.** Claude turns that text into a lesson with a title, summary, tags and topic.
5. **Publish.** The lesson is committed to the repository and Vercel rebuilds the site.

```text
sources or a link → new items only → extract text → Claude → Markdown commit → site
```

## What AI does here, and what it doesn't

Claude drafts the lessons. The ideas belong to the original authors, so every lesson names its source at the top and links back to it at the end. If a lesson interests you, read the original too.

## Still to come

Lessons so far have been started by hand from links I picked. The scheduled morning run and email delivery are built but not switched on yet. Until they are, you can follow along with the [RSS feed](/rss.xml).
