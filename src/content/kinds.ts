// SPDX-License-Identifier: Apache-2.0
import limits from '../../contract/content.json' with { type: 'json' }

/** What a site says, by the name it has here: that of its file or its folder in `content/`. */
export const KINDS = ['posts', 'collections', 'products', 'translations', 'redirects', 'menu', 'seo', 'theme'] as const
export type Kind = (typeof KINDS)[number]
/** The look is made in the editor. It is brought here to be read, and never sent. */
export type SentKind = Exclude<Kind, 'theme'>
export const SENT_KINDS = KINDS.filter((kind): kind is SentKind => kind !== 'theme')

/** Of these there is one, whole in its file, so it is not counted. */
export const ONE_FILE: readonly Kind[] = ['redirects', 'menu', 'theme']

/** An item is what a request is about; a collection is what a person looks for. */
export const asked = (kind: Kind) => (kind === 'collections' ? 'items' : kind)
export const mostOf = (kind: SentKind): number => limits.most[kind === 'collections' ? 'items' : kind]
export const { approved: APPROVED_AT_ONCE, noted: NOTED_AT_ONCE } = limits
/** Of one request, with room for what stands around the entries. */
export const BYTES_AT_ONCE = limits.bytes * 0.75
