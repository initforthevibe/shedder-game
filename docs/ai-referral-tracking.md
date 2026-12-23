# AI referral tracking in PostHog

How to see visits that come from AI assistants without adding any tracking. The site sends cookieless
PostHog pageviews (no identify, no ids), so the only signal is what the browser reports on arrival:
`$referring_domain` (from the `Referer` header) and the UTM parameters PostHog reads from the landing URL.

Nothing in this document is created automatically. Paste the queries into PostHog (project "Shithead
Game", EU) as SQL insights if you want them on a dashboard.

## What the signal can and cannot show

- ChatGPT, Perplexity, Claude, Copilot and Gemini links open with a `Referer` in most browsers, so
  `$referring_domain` is the main signal. Some apps strip it; those visits land as direct traffic and
  cannot be recovered. Treat the numbers as a lower bound.
- ChatGPT adds `utm_source=chatgpt.com` to links it shows. That one survives a stripped referrer.
- Crawler fetches (GPTBot, ClaudeBot, PerplexityBot, and so on) are not pageviews: the PostHog snippet
  does not run for them. Bot traffic is a separate question, see "Crawler hits" below.

## 1. AI referral sessions per day

Sessions in the last 30 days whose first pageview was referred by an AI assistant, by domain or UTM source.

```sql
SELECT
  toDate(session.$start_timestamp) AS day,
  multiIf(
    session.$entry_referring_domain IN ('chatgpt.com', 'chat.openai.com') OR session.$entry_utm_source = 'chatgpt.com', 'ChatGPT',
    session.$entry_referring_domain IN ('perplexity.ai', 'www.perplexity.ai') OR session.$entry_utm_source = 'perplexity.ai', 'Perplexity',
    session.$entry_referring_domain IN ('claude.ai', 'www.claude.ai') OR session.$entry_utm_source = 'claude.ai', 'Claude',
    session.$entry_referring_domain = 'copilot.microsoft.com' OR session.$entry_utm_source = 'copilot.microsoft.com', 'Copilot',
    session.$entry_referring_domain = 'gemini.google.com' OR session.$entry_utm_source = 'gemini.google.com', 'Gemini',
    'other'
  ) AS assistant,
  count(DISTINCT session.session_id) AS sessions
FROM events
WHERE event = '$pageview'
  AND timestamp >= now() - INTERVAL 30 DAY
  AND (
    session.$entry_referring_domain IN (
      'chatgpt.com', 'chat.openai.com', 'perplexity.ai', 'www.perplexity.ai',
      'claude.ai', 'www.claude.ai', 'copilot.microsoft.com', 'gemini.google.com'
    )
    OR session.$entry_utm_source IN (
      'chatgpt.com', 'perplexity.ai', 'claude.ai', 'copilot.microsoft.com', 'gemini.google.com'
    )
  )
GROUP BY day, assistant
ORDER BY day, sessions DESC
```

Set the insight to a stacked bar chart, x axis `day`, series `assistant`, value `sessions`.

## 2. Landing pages AI visitors reach

Which pages the assistants send people to, to see whether `/rules` and `/variants` are the ones being cited.

```sql
SELECT
  session.$entry_pathname AS landing_page,
  session.$entry_referring_domain AS referring_domain,
  count(DISTINCT session.session_id) AS sessions
FROM events
WHERE event = '$pageview'
  AND timestamp >= now() - INTERVAL 90 DAY
  AND (
    session.$entry_referring_domain IN (
      'chatgpt.com', 'chat.openai.com', 'perplexity.ai', 'www.perplexity.ai',
      'claude.ai', 'www.claude.ai', 'copilot.microsoft.com', 'gemini.google.com'
    )
    OR session.$entry_utm_source IN (
      'chatgpt.com', 'perplexity.ai', 'claude.ai', 'copilot.microsoft.com', 'gemini.google.com'
    )
  )
GROUP BY landing_page, referring_domain
ORDER BY sessions DESC
LIMIT 50
```

## 3. Do AI visitors play?

Share of AI-referred sessions that went on to a practice game or sign-up, against all sessions. The event
names are the ones in `src/lib/analytics/events.ts`; check the catalogue if one has changed.

```sql
SELECT
  is_ai,
  count() AS sessions,
  countIf(played) AS played_practice,
  round(100 * countIf(played) / count(), 1) AS pct_played
FROM (
  SELECT
    session.session_id AS sid,
    max(
      session.$entry_referring_domain IN (
        'chatgpt.com', 'chat.openai.com', 'perplexity.ai', 'www.perplexity.ai',
        'claude.ai', 'www.claude.ai', 'copilot.microsoft.com', 'gemini.google.com'
      )
      OR session.$entry_utm_source IN (
        'chatgpt.com', 'perplexity.ai', 'claude.ai', 'copilot.microsoft.com', 'gemini.google.com'
      )
    ) AS is_ai,
    max(event = 'practice_started') AS played
  FROM events
  WHERE timestamp >= now() - INTERVAL 30 DAY
  GROUP BY sid
)
GROUP BY is_ai
```

## Crawler hits (not in PostHog)

Fetches by AI crawlers never run the browser snippet, so they do not appear above. They show up in the
Vercel request logs (filter on the user agent tokens in `AI_CRAWLERS`, `src/lib/seo/robotsRules.ts`, or on
the `.md` and `llms.txt` paths). The proxy skips `llms.txt`, `.md` URLs and `/md/*`, so none of those
requests touches Supabase.

## Notes

- The `session.$entry_*` fields come from PostHog's session table and exist when pageviews are captured
  with the standard snippet. If a field is empty in your project, use `properties.$referring_domain` and
  `properties.$utm_source` on the pageview event instead.
- No new events, properties or cookies are needed. Do not add any: the privacy page promises cookieless
  analytics with no identifiers.
