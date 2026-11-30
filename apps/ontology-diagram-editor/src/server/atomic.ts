// Atomic file write (NFR reliability, ADR-0003): write a temp file in the same folder, fsync it,
// then rename it over the target. A crash or error at any point leaves the old file or the new
// one, never a partial file; the temp file is removed on failure.
import { randomBytes } from "node:crypto";
import { open, rename, rm } from "node:fs/promises";
import path from "node:path";

/** Test hook: runs after half of the content is written, before the rest (fault injection). */
export interface WriteFaults {
  afterPartialWrite?: () => Promise<void>;
}

export async function writeAtomic(target: string, text: string, faults: WriteFaults = {}): Promise<void> {
  const temp = path.join(path.dirname(target), `.${path.basename(target)}.${randomBytes(6).toString("hex")}.tmp`);
  const data = Buffer.from(text, "utf8");
  const half = Math.floor(data.length / 2);
  let handle;
  try {
    handle = await open(temp, "wx", 0o644);
    await handle.write(data, 0, half);
    if (faults.afterPartialWrite) await faults.afterPartialWrite();
    await handle.write(data, half, data.length - half);
    await handle.sync();
    await handle.close();
    handle = undefined;
    await rename(temp, target);
  } catch (error) {
    await handle?.close().catch(() => undefined);
    await rm(temp, { force: true });
    throw error;
  }
}
