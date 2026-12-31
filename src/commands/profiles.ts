// SPDX-License-Identifier: Apache-2.0
import * as z from 'zod'
import { command } from '../registry.ts'

export const listInput = z.object({})
export const listOutput = z.object({ profiles: z.array(z.object({ name: z.string(), email: z.string(), device: z.string(), endsAt: z.string(), current: z.boolean() })) })
export const useInput = z.object({ name: z.string().min(1) })
export const useOutput = z.object({ profile: z.string(), email: z.string() })

export const profilesList = command({
  name: 'profiles list',
  input: listInput,
  output: listOutput,
  approval: 1,
  needs: 'nothing',
  refusals: [],
  examples: ['cliux profiles list'],
  work: async () => {
    const { list, showList } = await import('../work/profiles.ts')
    return { run: list, show: showList }
  },
})

export const profilesUse = command({
  name: 'profiles use',
  places: ['name'],
  input: useInput,
  output: useOutput,
  approval: 1,
  needs: 'nothing',
  refusals: ['usage'],
  examples: ['cliux profiles use work'],
  work: async () => {
    const { use, showUse } = await import('../work/profiles.ts')
    return { run: use, show: showUse }
  },
})
