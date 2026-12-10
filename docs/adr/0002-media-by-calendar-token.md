# 0002. A photograph is served by a calendar token

Status: accepted

## Context

A calendar application (and the HomeHub panel) asks the archive for the birthdays and the media of a
tree without a browser session: it holds a **tree token** from the calendar feed and nothing else.
Avatars and photographs then could not be shown — only a signed-in browser could fetch them, because
the media route asked for a session.

## Decision

The calendar token opens the media of its own tree, and only that:

- `GET /api/calendar/<token>/media/<mediaId>/<variant>` serves one file of one tree, keyed by the same
  token as the feed.
- The bytes are built by the shared `lib/media-response.ts`, which the session route
  (`/api/trees/<slug>/media/...`) uses as well — one implementation, two doors.
- An unknown or revoked token answers **404 that says nothing**: it must not reveal whether the tree,
  the person or the file exists.
- The token grants the whole tree (that is what the feed means), never the whole archive.

## Alternatives

- **A session for the calendar app.** Calendar clients do not sign in.
- **Public media by id.** A guessable id would expose photographs of any tree.
- **A second, narrower token per photograph.** A token per person per picture is not something a
  calendar can carry; the tree token already means "this tree is shared with this calendar".

## Consequences

- The token is a bearer credential for a tree's pictures: the README says not to share the feed link,
  and revoking it closes both the feed and the media.
- Two routes now share one response builder; a change to caching or content types happens once.
- The media route is excluded from the session check by design, so it must stay read-only and must
  never answer with anything but the file or a bare 404.
