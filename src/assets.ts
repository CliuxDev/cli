// SPDX-License-Identifier: Apache-2.0
import { fileURLToPath } from 'node:url'

/** True in the packed program, where `assets/` lies beside it (tools/build.mjs). */
declare const PACKED: boolean

const FROM = typeof PACKED === 'undefined' ? '../assets/' : './assets/'
export const assetUrl = (path: string): URL => new URL(FROM + path, import.meta.url)
export const assetPath = (path: string): string => fileURLToPath(assetUrl(path))
