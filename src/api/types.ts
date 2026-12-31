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
  mayPlugins: boolean
  endsAt: string
}

export interface Me {
  email: string
  signedInWith: 'computer' | 'key'
  name: string
  canWrite: boolean
  mayPlugins: boolean
  mayPublish: boolean
  endsAt: string
  sites: Array<{ id: string; name: string }>
  agencies: Array<{ id: string; name: string; allSites: boolean }>
}

export interface SitesPage {
  sites: Array<{ id: string; name: string; agency: string | null; canWrite: boolean; websites: Array<{ id: string; name: string; address: string | null; published: boolean }> }>
  next: string | null
}
