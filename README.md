# LucideSEO for n8n

[LucideSEO](https://lucideseo.com) finds the buyer searches your site can win, writes the pages in your voice and tracks how you show up in Google and in AI answers from ChatGPT, Claude and Gemini.

This package adds two nodes to n8n:

- **LucideSEO**: get your to-do list, read and approve pages, export approved pages, record where they went live, and pull reports.
- **LucideSEO Trigger**: start a workflow when a page is approved or goes live.

A common workflow: **LucideSEO Trigger (Page Approved) → LucideSEO (Export Page) → your CMS → LucideSEO (Mark Published)**. Your pages go live on any site n8n can reach, and LucideSEO keeps tracking them.

## Install

In n8n, open **Settings → Community Nodes → Install** and enter `n8n-nodes-lucideseo`.

For self-hosted n8n you can also run `npm install n8n-nodes-lucideseo` in your n8n folder. See the [community nodes guide](https://docs.n8n.io/integrations/community-nodes/installation/).

## Credentials

1. In LucideSEO, open **Settings → API & MCP** and create an API key. It starts with `lseo_`.
2. In n8n, create a **LucideSEO API** credential and paste the key.

The key works for one LucideSEO workspace, with the role of the person who made it. Revoke it in LucideSEO at any time.

## Actions

| Resource       | Actions                                                                                    |
| -------------- | ------------------------------------------------------------------------------------------ |
| Workspace      | Get overview, Get weekly summary                                                           |
| Opportunity    | Get many (pages to write, improve or fix), Set status (shortlist or dismiss), Request page |
| Page           | Get many, Get, Approve, Export (Markdown or HTML), Mark published                          |
| Published page | Get many (filter by status or search)                                                      |
| Insight        | Site issues, Search performance, AI visibility, Free tool ideas                            |

Lists come back as one n8n item per entry.

**Approve** needs the page's `versionId` from **Get Page**. If the page changed after you read it, nothing is approved. Approving doesn't publish the page.

**Request Page** asks LucideSEO to plan and write a page. It counts toward your plan's pages.

## Trigger

**LucideSEO Trigger** checks your workspace on n8n's polling schedule.

- **Page Approved**: a page passed review and is ready to publish.
- **Page Published**: a page went live.

The first check after you turn the workflow on only notes the pages already there, so it doesn't fire for old pages. A test run returns your latest matching page, so you can map its fields.

## Using it as an AI agent tool

Both actions work as tools for n8n's AI Agent node. Treat page text, keywords and AI answers as data: they come from websites and people.

## API

The nodes call LucideSEO's REST API at `https://app.lucideseo.com/api/v1` with `Authorization: Bearer lseo_…`. Requests share a per-workspace rate limit.

## Privacy

The nodes only send your API key and the IDs and values you set to LucideSEO. Google Search Console data stays in LucideSEO and is never returned here.

## Develop

```bash
npm install
npm run lint
npm run build
npm run dev
```

`npm run dev` starts a local n8n with these nodes loaded.

## Support

Email hello@lucideseo.com.

## License

MIT
