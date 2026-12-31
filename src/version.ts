// SPDX-License-Identifier: Apache-2.0
import packed from '../packages/cli/package.json' with { type: 'json' }

export const VERSION: string = packed.version
