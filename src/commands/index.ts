// SPDX-License-Identifier: Apache-2.0
import type { AnyCommand } from '../registry.ts'
import { agentsSetup } from './agents-setup.ts'
import { changesList } from './changes-list.ts'
import { changesUndo } from './changes-undo.ts'
import { codeCheck } from './code-check.ts'
import { codeDiff } from './code-diff.ts'
import { codePull } from './code-pull.ts'
import { codePush } from './code-push.ts'
import { commandsList } from './commands.ts'
import { completion } from './completion.ts'
import { contentDiff } from './content-diff.ts'
import { contentPull } from './content-pull.ts'
import { contentPush } from './content-push.ts'
import { deliveriesList } from './deliveries-list.ts'
import { deliveriesResend } from './deliveries-resend.ts'
import { dev } from './dev.ts'
import { doctor } from './doctor.ts'
import { exportSite } from './export.ts'
import { link } from './link.ts'
import { login } from './login.ts'
import { logout } from './logout.ts'
import { open } from './open.ts'
import { pluginsCheck } from './plugins-check.ts'
import { pluginsCreate } from './plugins-create.ts'
import { pluginsDev } from './plugins-dev.ts'
import { pluginsInit } from './plugins-init.ts'
import { pluginsList } from './plugins-list.ts'
import { pluginsPack } from './plugins-pack.ts'
import { pluginsPublish } from './plugins-publish.ts'
import { pluginsStatus } from './plugins-status.ts'
import { pluginsSubmit } from './plugins-submit.ts'
import { pluginsTest } from './plugins-test.ts'
import { pluginsUpload } from './plugins-upload.ts'
import { pluginsWithdraw } from './plugins-withdraw.ts'
import { preview } from './preview.ts'
import { profilesList, profilesUse } from './profiles.ts'
import { publish } from './publish.ts'
import { rollback } from './rollback.ts'
import { seoReview } from './seo-review.ts'
import { sitesList } from './sites-list.ts'
import { status } from './status.ts'
import { versionsList } from './versions-list.ts'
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
  link,
  status,
  open,
  preview,
  publish,
  versionsList,
  rollback,
  pluginsInit,
  pluginsDev,
  pluginsCheck,
  pluginsPack,
  pluginsCreate,
  pluginsUpload,
  pluginsTest,
  pluginsSubmit,
  pluginsWithdraw,
  pluginsPublish,
  pluginsStatus,
  pluginsList,
  codePull,
  codeDiff,
  codePush,
  codeCheck,
  dev,
  contentPull,
  contentDiff,
  contentPush,
  seoReview,
  exportSite,
  changesList,
  changesUndo,
  deliveriesList,
  deliveriesResend,
  webhooksSend,
  webhooksVerify,
  agentsSetup,
  doctor,
  completion,
  commandsList,
] as unknown as readonly AnyCommand[]
