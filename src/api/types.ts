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
  waiting: Array<{ id: string; command: string; approveAt: string; until: string }>
  links: { console: string; editor: string | null }
}

/** What a request only a person lets happen comes to: it waits for them, or a key that may has begun. */
export interface Started {
  approval: { id: string; what: string; approveAt: string; until: string } | null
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
  approveAt: string | null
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
export interface CodeSent {
  files: Array<{ id: string; name: string; rev: string }>
}

type Named = { id: string; name: string }
export type Said = { code: string; message: string; path?: string }
export interface Plugins {
  agency: Named
  terms: { accepted: boolean; page: string }
  plugins: Array<{ slug: string; name: string; state: string; live: string | null; latest: { version: string; state: string } | null; page: string }>
}
export interface PluginMade {
  slug: string
  name: string
  page: string
}
export interface Plugin {
  agency: Named
  slug: string
  name: string
  state: string
  stopped: string | null
  live: string | null
  page: string
  /** The newest first. */
  versions: Array<{ version: string; state: string; uploadedAt: string; note: string | null; warnings: Said[]; triedOn: Named[]; page: string }>
  listing: { missing: string[]; page: string }
  waiting: WebsiteStatus['waiting']
}
export interface Uploaded {
  version: string
  state: string
  warnings: Said[]
  notes: Said[]
  page: string
}
export interface VersionMoved {
  version: string
  state: string
  page: string
}
export interface Tried {
  version: string
  site: Named
  on: boolean
  page: string
}
