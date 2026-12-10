/**
 * In-memory Origin Private File System for tests: StorageManager.getDirectory, directory and
 * file handles, writable streams. `failWrites` makes createWritable().write throw a DOM error.
 */

const domError = (name) => Object.assign(new Error(name), { name });

function fileHandle(files, name) {
  return {
    kind: "file",
    name,
    async getFile() {
      if (!files.has(name)) throw domError("NotFoundError");
      return new Blob([files.get(name)]);
    },
    async createWritable() {
      let chunks = [];
      return {
        async write(bytes) {
          if (files.failWrites) throw domError(files.failWrites);
          chunks.push(new Uint8Array(bytes));
        },
        async close() {
          files.set(name, new Uint8Array(await new Blob(chunks).arrayBuffer()));
        },
        async abort() {
          chunks = [];
        },
      };
    },
  };
}

function directory(files) {
  return {
    kind: "directory",
    async getFileHandle(name, { create = false } = {}) {
      if (!files.has(name)) {
        if (!create) throw domError("NotFoundError");
        files.set(name, new Uint8Array(0));
      }
      return fileHandle(files, name);
    },
    async removeEntry(name) {
      if (!files.delete(name)) throw domError("NotFoundError");
    },
    async *keys() {
      yield* [...files.keys()];
    },
  };
}

/** @returns {{ getDirectory(): Promise<any>, files: Map<string, Uint8Array> & { failWrites?: string } }} */
export function createFakeOpfs() {
  const dirs = new Map();
  const files = new Map();
  dirs.set("sleep-clips", files);
  const root = {
    async getDirectoryHandle(name, { create = false } = {}) {
      if (!dirs.has(name)) {
        if (!create) throw domError("NotFoundError");
        dirs.set(name, new Map());
      }
      return directory(dirs.get(name));
    },
  };
  return { files, getDirectory: async () => root };
}
