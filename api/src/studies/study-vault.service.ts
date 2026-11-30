import { createHash, randomUUID } from "node:crypto";
import { constants } from "node:fs";
import {
  link,
  lstat,
  open,
  readdir,
  realpath,
  rename,
  unlink,
} from "node:fs/promises";
import { basename, dirname, extname, isAbsolute, join } from "node:path";
import {
  ConflictException,
  HttpException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from "@nestjs/common";
import {
  type VaultIndex,
  type VaultNote,
  vaultPathSchema,
} from "../../../lib/studies-contract";

const imageTypes = new Map([
  [".png", "image/png"],
  [".jpg", "image/jpeg"],
  [".jpeg", "image/jpeg"],
  [".gif", "image/gif"],
  [".webp", "image/webp"],
  [".avif", "image/avif"],
  [".bmp", "image/bmp"],
]);
const maxNoteBytes = 4_000_000;

function errorCode(error: unknown) {
  return (error as NodeJS.ErrnoException).code;
}

@Injectable()
export class StudyVault {
  private readonly configuredPath = process.env.EVE_OBSIDIAN_VAULT_PATH;
  private pending: Promise<unknown> = Promise.resolve();

  private async root() {
    if (!this.configuredPath || !isAbsolute(this.configuredPath)) {
      throw new ServiceUnavailableException(
        "Configure EVE_OBSIDIAN_VAULT_PATH para conectar o vault.",
      );
    }
    try {
      const root = await realpath(this.configuredPath);
      if (!(await lstat(root)).isDirectory()) throw new Error();
      return root;
    } catch {
      throw new ServiceUnavailableException(
        "O vault configurado está indisponível.",
      );
    }
  }

  private async resolvePath(root: string, path: string) {
    let directory = root;
    const parts = path.split("/");
    for (const part of parts.slice(0, -1)) {
      directory = join(directory, part);
      if (!(await lstat(directory)).isDirectory())
        throw new NotFoundException();
    }
    return join(directory, parts[parts.length - 1]);
  }

  private async access<T>(action: (root: string) => Promise<T>) {
    try {
      return await action(await this.root());
    } catch (error) {
      if (error instanceof HttpException) throw error;
      if (["ENOENT", "ENOTDIR", "ELOOP"].includes(errorCode(error) ?? "")) {
        throw new NotFoundException("Nota ou pasta indisponível no vault.");
      }
      throw new ServiceUnavailableException(
        "Não foi possível acessar o vault. Verifique as permissões da pasta.",
      );
    }
  }

  async index() {
    return this.access(async (root) => {
      const index: VaultIndex = {
        name: basename(root),
        notes: [],
        folders: [],
        images: [],
      };
      async function walk(relative: string) {
        for (const entry of await readdir(join(root, relative), {
          withFileTypes: true,
        })) {
          const path = relative ? `${relative}/${entry.name}` : entry.name;
          if (!vaultPathSchema.safeParse(path).success) continue;
          if (entry.isDirectory()) {
            index.folders.push(path);
            await walk(path);
          } else if (entry.isFile()) {
            const extension = extname(entry.name).toLowerCase();
            if (extension === ".md") index.notes.push(path);
            if (imageTypes.has(extension)) index.images.push(path);
          }
        }
      }
      await walk("");
      for (const paths of [index.notes, index.folders, index.images]) {
        paths.sort((a, b) => a.localeCompare(b, "pt-BR"));
      }
      return index;
    });
  }

  private async file(path: string, limit: number) {
    const handle = await open(
      path,
      constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK,
    );
    try {
      const stat = await handle.stat();
      if (!stat.isFile()) throw new NotFoundException();
      if (stat.size > limit)
        throw new HttpException("O arquivo excede o tamanho permitido.", 413);
      const bytes = await handle.readFile();
      if (bytes.length > limit)
        throw new HttpException("O arquivo excede o tamanho permitido.", 413);
      return { bytes, mode: stat.mode & 0o777 };
    } finally {
      await handle.close();
    }
  }

  private note(path: string, bytes: Buffer): VaultNote {
    return {
      path,
      content: bytes.toString("utf8"),
      revision: createHash("sha256").update(bytes).digest("hex"),
    };
  }

  async read(path: string) {
    return this.access(async (root) => {
      const file = await this.file(
        await this.resolvePath(root, path),
        maxNoteBytes,
      );
      return this.note(path, file.bytes);
    });
  }

  async image(path: string) {
    const type = imageTypes.get(extname(path).toLowerCase());
    if (!type) throw new NotFoundException();
    return this.access(async (root) => {
      const { bytes } = await this.file(
        await this.resolvePath(root, path),
        20_000_000,
      );
      return { bytes, type };
    });
  }

  write(path: string, content: string, revision?: string) {
    const write = this.pending.then(() =>
      this.access(async (root) => {
        const destination = await this.resolvePath(root, path);
        const original =
          revision === undefined
            ? null
            : await this.file(destination, maxNoteBytes);
        const bytes = Buffer.from(content, "utf8");
        const temp = join(dirname(destination), `.eve-${randomUUID()}`);
        const handle = await open(temp, "wx", 0o600);
        try {
          try {
            await handle.writeFile(bytes);
            if (original) await handle.chmod(original.mode);
            await handle.sync();
          } finally {
            await handle.close();
          }

          if (revision === undefined) {
            try {
              await link(temp, destination);
            } catch (error) {
              if (errorCode(error) === "EEXIST") {
                throw new ConflictException(
                  "Já existe uma nota com esse nome nesta pasta.",
                );
              }
              throw error;
            }
          } else {
            const current = this.note(
              path,
              (await this.file(destination, maxNoteBytes)).bytes,
            );
            if (current.revision !== revision) {
              throw new ConflictException({
                message: "A nota foi alterada no vault.",
                current,
              });
            }
            await rename(temp, destination);
          }
          return this.note(path, bytes);
        } finally {
          await unlink(temp).catch(() => undefined);
        }
      }),
    );
    this.pending = write.catch(() => undefined);
    return write;
  }
}
