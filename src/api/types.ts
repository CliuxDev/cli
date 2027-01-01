// SPDX-License-Identifier: Apache-2.0
/*
  What /api/cli/v1 answers, as far as this program reads it. A field that is
  new on the server is let through by nobody asking for it.
*/
export interface Exchanged {
  key: string
  email: string
  device: string
  canWrite: boolean
  endsAt: string
}

export interface Me {
  email: string
  signedInWith: 'computer' | 'key'
  name: string
  canWrite: boolean
  mayPublish: boolean
  endsAt: string
  sites: Array<{ id: string; name: string }>
  agencies: Array<{ id: string; name: string; allSites: boolean; plugins: boolean }>
}

export interface SitesPage {
  sites: Array<{ id: string; name: string; agency: string | null; canWrite: boolean; websites: Array<{ id: string; name: string; address: string | null; published: boolean }> }>
  next: string | null
}

export interface WebsiteStatus {
  site: { id: string; name: string }
  website: { id: string; name: string; published: boolean; address: string | null }
  lastPublishedAt: string | null
  publishingNow: boolean
  changes: { draft: string; first: boolean; pages: Array<{ id: string; name: string; what: 'new' | 'changed' | 'removed' }>; parts: string[] } | null
  brokenCode: Array<{ file: string; line: number }>
  domains: Array<{ domain: string; main: boolean; state: string }>
  waiting: Array<{ id: string; command: string; url: string; until: string }>
  links: { console: string; editor: string | null }
}

/** What a request only a person lets happen comes to: it waits for them, or a key that may has begun. */
export interface Started {
  approval: { id: string; what: string; url: string; until: string } | null
  run: { id: string; version: number } | null
}

interface Why {
  code: string
  message: string
}

export interface Approval {
  id: string
  command: string
  place: string
  state: 'waiting' | 'running' | 'done' | 'failed' | 'declined' | 'expired' | 'cancelled'
  why: Why | null
  left: Array<{ id: string; why: Why }>
  url: string | null
  until: string
}

export interface Versions {
  versions: Array<{ id: string; version: number; at: string; what: 'publish' | 'rollback' | 'unpublish'; result: 'live' | 'failed' | 'running'; why: Why | null; current: boolean }>
}

export interface Preview {
  url: string
  page: { id: string; name: string }
  until: string
}

export interface OnlineFile {
  /** `site`, `page:<id>`, `module:<id>`. */
  id: string
  kind: 'site' | 'page' | 'public' | 'canvas'
  name: string
  address: string | null
  code: string | null
  rev: string | null
  stamp: string
  changed: { at: string; by: string | null; from: string | null } | null
  sent: { rev: string; commit: string | null; at: string } | null
}
export interface WebsiteCode {
  site: { id: string; name: string }
  website: { id: string; name: string }
  files: OnlineFile[]
}
/** One page as a document of its own, with code that is saved nowhere. */
export interface Drawn {
  page: { id: string; name: string }
  html: string
}
export interface CodeSent {
  files: Array<{ id: string; name: string; rev: string }>
}

type Named = { id: string; name: string }
export type Said = { code: string; message: string; file?: string }
export interface Plugins {
  agency: Named
  terms: { accepted: boolean; url: string }
  plugins: Array<{ slug: string; name: string; state: string; live: string | null; latest: { version: string; state: string } | null; url: string }>
}
export interface PluginMade {
  slug: string
  name: string
  url: string
}
export interface Plugin {
  agency: Named
  slug: string
  name: string
  state: string
  stopped: string | null
  live: string | null
  url: string
  /** The newest first. */
  versions: Array<{ version: string; state: string; uploadedAt: string; note: string | null; warnings: Said[]; triedOn: Named[]; url: string }>
  listing: { missing: string[]; url: string }
  waiting: WebsiteStatus['waiting']
}
export interface Uploaded {
  version: string
  state: string
  warnings: Said[]
  notes: Said[]
  url: string
  listing: { missing: string[]; url: string }
}
export interface VersionMoved {
  version: string
  state: string
  url: string
}
export interface Tried {
  version: string
  site: Named
  on: boolean
  url: string
}

/** Whatever an entry holds: `content/shape.ts` knows it by its kind. */
export type ContentData = Record<string, unknown>
export type Seen = 'draft' | 'publish' | 'approval' | 'now' | 'never'
export interface ContentEntry {
  id: string
  stamp: string
  /** When whoever visits the site sees what is sent. */
  when: Seen
  data: ContentData
  about: Record<string, any>
  /** What the command line sent of it last; `now` while it says that still. */
  sent: { commit: string | null; key: string | null; now: boolean; at: string } | null
}
export interface Collection {
  id: string
  address: string
  name: string
  fields: Array<{ field: string; name: string; type: string; required: boolean; choices: string[] }>
}
export interface ContentPage {
  site: Named
  website: Named & { published: boolean }
  entries: ContentEntry[]
  next: string | null
  collections?: Collection[]
}
export interface ContentSent {
  results: Array<{ id: string | null; when: Seen; outcome: 'same' | 'done' | 'waits' | 'refused'; why: (Why & { field: string | null }) | null; now: { stamp: string; data: ContentData; about: ContentEntry['about'] } | null }>
}

export interface SearchReview {
  site: Named
  website: Named
  reviewed: number
  whole: Why[]
  pages: Array<Named & { address: string; found: Why[] }>
}
export interface SavedPages {
  site: Named
  website: Named
  pages: Array<Named & { address: string; design: unknown }>
  next: string | null
}
export interface Deliveries {
  site: Named
  deliveries: Array<{
    id: string
    form: Named
    to: { kind: string; target: string; on: boolean }
    state: 'waiting' | 'sent' | 'failed'
    tries: number
    status: number | null
    why: Why | null
    at: string
    sentAt: string | null
  }>
  next: string | null
}
export interface Resent {
  results: Array<{ id: string; outcome: 'again' | 'not_failed' | 'not_found' }>
}
export interface SiteChanges {
  site: Named
  changes: Array<{ id: string; what: string; about: string | null; command: string; mine: boolean; from: string | null; at: string; until: string; takenBackAt: string | null; seenAtOnce: boolean }>
  next: string | null
}
export interface Undone {
  site: Named
  what: string
  about: string | null
  back: number
  left: number
  lines: Array<{ name: string; was: string | null; now: string | null }>
  seenAtOnce: boolean
}
export interface About {
  open: boolean
  agents: { connector: string | null; skills: string | null }
}
