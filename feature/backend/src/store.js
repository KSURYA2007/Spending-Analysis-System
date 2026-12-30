import { randomUUID } from "node:crypto";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { dirname } from "node:path";

const emptyData = () => ({ transactions: [], budgets: [] });

export class JsonStore {
  constructor(filePath) {
    this.filePath = filePath;
    this.pendingWrite = Promise.resolve();
  }

  async read() {
    try {
      const contents = await readFile(this.filePath, "utf8");
      const data = JSON.parse(contents);
      if (!Array.isArray(data.transactions) || !Array.isArray(data.budgets)) {
        throw new Error("Stored finance data has an invalid shape");
      }
      return data;
    } catch (error) {
      if (error.code === "ENOENT") {
        return emptyData();
      }
      throw error;
    }
  }

  update(mutator) {
    const operation = this.pendingWrite.then(async () => {
      const data = await this.read();
      const result = await mutator(data);
      await mkdir(dirname(this.filePath), { recursive: true });
      const temporaryPath = `${this.filePath}.${randomUUID()}.tmp`;
      await writeFile(temporaryPath, `${JSON.stringify(data, null, 2)}\n`, "utf8");
      await rename(temporaryPath, this.filePath);
      return result;
    });

    this.pendingWrite = operation.catch(() => {});
    return operation;
  }
}
