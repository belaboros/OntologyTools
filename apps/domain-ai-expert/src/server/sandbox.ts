// The realpath sandbox: every path a request names is relative to a folder and must resolve (after
// following symlinks) inside it; anything else is refused with 403.
import { realpathSync } from "node:fs";
import { realpath } from "node:fs/promises";
import path from "node:path";

export class HttpError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

const isMissing = (error: unknown): boolean => ["ENOENT", "ENOTDIR"].includes((error as NodeJS.ErrnoException).code ?? "");

export class Sandbox {
  readonly root: string;

  constructor(root: string) {
    this.root = realpathSync(root);
  }

  inside(absolute: string): boolean {
    return absolute === this.root || absolute.startsWith(this.root + path.sep);
  }

  join(relative: string): string {
    if (relative.includes("\0")) throw new HttpError(400, "Invalid path");
    if (path.isAbsolute(relative) || /^[A-Za-z]:/.test(relative)) throw new HttpError(403, "Path outside the start folder");
    const joined = path.resolve(this.root, relative);
    if (!this.inside(joined)) throw new HttpError(403, "Path outside the start folder");
    return joined;
  }

  /** The real path of an existing file or folder inside the root. */
  async existing(relative: string): Promise<string> {
    let real: string;
    try {
      real = await realpath(this.join(relative));
    } catch (error) {
      if (isMissing(error)) throw new HttpError(404, "Not found");
      throw error;
    }
    if (!this.inside(real)) throw new HttpError(403, "Path outside the start folder");
    return real;
  }
}
