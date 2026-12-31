// SPDX-License-Identifier: Apache-2.0
import type { AnyCommand } from '../registry.ts'
import { codeCheck } from './code-check.ts'
import { commandsList } from './commands.ts'
import { completion } from './completion.ts'
import { doctor } from './doctor.ts'
import { login } from './login.ts'
import { logout } from './logout.ts'
import { pluginsCheck } from './plugins-check.ts'
import { pluginsDev } from './plugins-dev.ts'
import { pluginsInit } from './plugins-init.ts'
import { pluginsPack } from './plugins-pack.ts'
import { profilesList, profilesUse } from './profiles.ts'
import { sitesList } from './sites-list.ts'
import { webhooksSend } from './webhooks-send.ts'
import { webhooksVerify } from './webhooks-verify.ts'
import { whoami } from './whoami.ts'

/** Every command there is. Help, completion, the reference and the tests are read off this list. */
export const COMMANDS = [
  login,
  logout,
  whoami,
  profilesList,
  profilesUse,
  sitesList,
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
