// The realpath sandbox: every path a request names is relative to a folder and must resolve
// (after following symlinks) inside it; anything else is refused with 403.
import { lstat, realpath } from "node:fs/promises";
import { realpathSync } from "node:fs";
import path from "node:path";

export class HttpError extends Error {
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

const isMissing = (error: unknown) => (error as NodeJS.ErrnoException).code === "ENOENT" || (error as NodeJS.ErrnoException).code === "ENOTDIR";

export class Sandbox {
  readonly root: string;

  constructor(root: string) {
    this.root = realpathSync(root);
  }

  inside(absolute: string): boolean {
    return absolute === this.root || absolute.startsWith(this.root + path.sep);
  }

  /** Joins a relative request path to the root, refusing absolute paths and `..` escapes. */
  join(relative: string): string {
    if (relative.includes("\0")) throw new HttpError(400, "Invalid path");
    if (path.isAbsolute(relative) || /^[A-Za-z]:/.test(relative)) throw new HttpError(403, "Path outside the start folder");
    const joined = path.resolve(this.root, relative);
    if (!this.inside(joined)) throw new HttpError(403, "Path outside the start folder");
    return joined;
  }

  /** The real path of an existing file or folder inside the root. */
  async existing(relative: string): Promise<string> {
    const joined = this.join(relative);
    let real: string;
    try {
      real = await realpath(joined);
    } catch (error) {
      if (isMissing(error)) throw new HttpError(404, "Not found");
      throw error;
    }
    if (!this.inside(real)) throw new HttpError(403, "Path outside the start folder");
    return real;
  }

  /**
   * Where a file named `fileName` may be written next to `relative`: the folder must exist inside
   * the root, and an existing target must not be a symlink that leads out of it.
   */
  async writableSibling(relative: string, fileName: string): Promise<string> {
    const joined = this.join(relative);
    const dir = await this.existing(path.relative(this.root, path.dirname(joined)) || ".");
    const target = path.join(dir, fileName);
    try {
      if ((await lstat(target)).isSymbolicLink() && !this.inside(await realpath(target))) throw new HttpError(403, "Path outside the start folder");
    } catch (error) {
      if (!isMissing(error)) throw error;
    }
    return target;
  }
}
