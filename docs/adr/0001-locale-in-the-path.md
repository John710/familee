# 0001. The language lives in the URL

Status: accepted

## Context

The archive is read in Russian and in English, sometimes in the same household. The interface has to
be shareable (a link to a person must open in the language the sender saw), and a page has to be
rendered on the server — the archive shows names, dates and places, and a search engine or a
calendar client should see the real text, not an empty shell.

## Decision

The language is a path segment, not a cookie or a header:

- Russian is the default and lives at the root (`/trees/ivanov`), English at `/en/...`.
- `next-intl` middleware rewrites the path to an internal `[locale]` segment; the routing table
  (`src/i18n/routing.ts`) is the one place that lists the languages.
- A switch stores the choice in a cookie as well, so the next visit opens in the same language, but
  the cookie never changes what a URL means.
- Every user-facing string comes from `messages/{en,ru}.json`; a test fails the build when the two
  trees stop carrying the same keys.

## Alternatives

- **A cookie only.** A shared link opens in the wrong language, and the server cannot render the page.
- **`Accept-Language` only.** Depends on the browser, not on what the person chose.
- **A subdomain per language.** More configuration for a household archive.

## Consequences

- Every internal link must go through the navigation helpers (`@/i18n/navigation`), not `next/link`,
  or the language segment is lost.
- The locale is part of the cache key of a page, which is what makes the rendered text correct.
- The middleware matcher must keep excluding `/api`, `/_next` and names with a dot, or assets would
  be rewritten too.
