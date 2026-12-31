// SPDX-License-Identifier: Apache-2.0
import type { Words } from '../words/index.ts'

/** Where a plugin or a version stands, in words. A state that is newer than this program is said by its name. */
export const stateSaid = ({ plugins }: Words, of: 'plugin' | 'version', state: string): string => (plugins.states[of] as Record<string, string>)[state] ?? state
