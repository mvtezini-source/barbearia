import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const projectRoot = path.dirname(path.dirname(fileURLToPath(import.meta.url)));

export class JsonStore {
  constructor(fileName, envName) {
    this.filePath = (envName && process.env[envName])
      || (path.isAbsolute(fileName) ? fileName : path.join(projectRoot, 'data', fileName));
  }

  list() {
    try {
      const data = JSON.parse(fs.readFileSync(this.filePath, 'utf8'));
      return Array.isArray(data) ? data : [];
    } catch (error) {
      if (error.code === 'ENOENT') return [];
      throw error;
    }
  }

  saveAll(items) {
    fs.mkdirSync(path.dirname(this.filePath), { recursive: true });
    const temporary = `${this.filePath}.tmp`;
    fs.writeFileSync(temporary, `${JSON.stringify(items, null, 2)}\n`, 'utf8');
    fs.renameSync(temporary, this.filePath);
  }

  add(item) {
    const record = { id: crypto.randomUUID(), createdAt: new Date().toISOString(), ...item };
    const items = this.list();
    items.push(record);
    this.saveAll(items);
    return record;
  }

  update(id, patch) {
    const items = this.list();
    const item = items.find((entry) => entry.id === id);
    if (!item) return null;
    Object.assign(item, patch, { updatedAt: new Date().toISOString() });
    this.saveAll(items);
    return item;
  }

  delete(id) {
    const items = this.list();
    const index = items.findIndex((entry) => entry.id === id);
    if (index === -1) return null;
    const [removed] = items.splice(index, 1);
    this.saveAll(items);
    return removed;
  }
}
