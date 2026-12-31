// SPDX-License-Identifier: Apache-2.0
import { inflateRawSync } from 'node:zlib'
import platform from '../../contract/plugin-platform.json' with { type: 'json' }

const END = Buffer.from('PK\u0005\u0006', 'latin1')

/**
 * The manifest of a zipped plugin, or null when this is no zip that has one.
 * It only names the plugin the zip is for: what is in the zip, and how it is
 * packed, is for the upload to judge.
 */
export function manifestIn(zip: Buffer): string | null {
  try {
    const end = zip.lastIndexOf(END)
    if (end < 0) return null
    let at = zip.readUInt32LE(end + 16)
    let found: { path: string; from: number; size: number; packed: boolean } | null = null
    for (let left = zip.readUInt16LE(end + 10); left > 0; left -= 1) {
      const name = zip.readUInt16LE(at + 28)
      const path = zip.toString('utf8', at + 46, at + 46 + name)
      // Some programs zip the folder and not what is in it.
      if (/^(?:[^/]+\/)?manifest\.json$/.test(path) && (!found || path.length < found.path.length)) found = { path, from: zip.readUInt32LE(at + 42), size: zip.readUInt32LE(at + 20), packed: zip.readUInt16LE(at + 10) !== 0 }
      at += 46 + name + zip.readUInt16LE(at + 30) + zip.readUInt16LE(at + 32)
    }
    if (!found) return null
    const start = found.from + 30 + zip.readUInt16LE(found.from + 26) + zip.readUInt16LE(found.from + 28)
    const bytes = zip.subarray(start, start + found.size)
    return (found.packed ? inflateRawSync(bytes, { maxOutputLength: platform.limits.fileBytes }) : bytes).toString('utf8')
  } catch {
    return null
  }
}
