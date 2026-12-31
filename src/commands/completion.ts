// SPDX-License-Identifier: Apache-2.0
import * as z from 'zod'
import { command } from '../registry.ts'

export const SHELLS = ['bash', 'zsh', 'fish'] as const

export const input = z.object({ shell: z.enum(SHELLS) })
export const output = z.object({ shell: z.enum(SHELLS), script: z.string() })

export const completion = command({
  name: 'completion',
  places: ['shell'],
  input,
  output,
  approval: 1,
  needs: 'nothing',
  refusals: ['usage'],
  examples: ['cliux completion zsh > "${fpath[1]}/_cliux"', 'source <(cliux completion bash)', 'cliux completion fish > ~/.config/fish/completions/cliux.fish'],
  work: () => import('../work/completion.ts'),
})
