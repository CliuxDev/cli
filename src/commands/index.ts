// SPDX-License-Identifier: Apache-2.0
import type { AnyCommand } from '../registry.ts'
import { codeCheck } from './code-check.ts'
import { commandsList } from './commands.ts'
import { completion } from './completion.ts'
import { doctor } from './doctor.ts'
import { pluginsCheck } from './plugins-check.ts'
import { pluginsDev } from './plugins-dev.ts'
import { pluginsInit } from './plugins-init.ts'
import { pluginsPack } from './plugins-pack.ts'
import { webhooksSend } from './webhooks-send.ts'
import { webhooksVerify } from './webhooks-verify.ts'

/** Every command there is. Help, completion, the reference and the tests are read off this list. */
export const COMMANDS = [
  pluginsInit,
  pluginsDev,
  pluginsCheck,
  pluginsPack,
  codeCheck,
  webhooksSend,
  webhooksVerify,
  doctor,
  completion,
  commandsList,
] as unknown as readonly AnyCommand[]
