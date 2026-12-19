import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const projectRoot = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
export const DEFAULT_BLOCKS_FILE = path.join(projectRoot, 'data', 'blocks.json');

function minutes(time) {
  const [hour, minute] = String(time || '').split(':').map(Number);
  return hour * 60 + minute;
}

export function blockAppliesTo(block, date, time) {
  if (minutes(time) < minutes(block.startTime) || minutes(time) >= minutes(block.endTime)) {
    return false;
  }

  if (block.date) return block.date === date;

  if (block.weekday !== null && block.weekday !== undefined) {
    const [year, month, day] = date.split('-').map(Number);
    return new Date(Date.UTC(year, month - 1, day)).getUTCDay() === Number(block.weekday);
  }

  return false;
}

export function configuredBlocks(business) {
  const lunch = business.lunchBreak;
  if (!lunch?.enabled) return [];
  return (lunch.weekdays || []).map((weekday) => ({
    id: `almoco-semana-${weekday}`,
    barberId: null,
    date: null,
    weekday,
    startTime: lunch.startTime,
    endTime: lunch.endTime,
    reason: 'almoço',
    configured: true
  }));
}

export class BlockStore {
  constructor(filePath = process.env.BLOCKS_FILE || DEFAULT_BLOCKS_FILE) {
    this.filePath = filePath;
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

  saveAll(blocks) {
    fs.mkdirSync(path.dirname(this.filePath), { recursive: true });
    const temporary = `${this.filePath}.tmp`;
    fs.writeFileSync(temporary, `${JSON.stringify(blocks, null, 2)}\n`, 'utf8');
    fs.renameSync(temporary, this.filePath);
  }

  create({ barberId = null, date = null, weekday = null, startTime, endTime, reason = '' }) {
    if (!/^\d{2}:\d{2}$/.test(startTime || '') || !/^\d{2}:\d{2}$/.test(endTime || '')) {
      return { ok: false, error: 'Informe horário inicial e final válidos.' };
    }
    if (minutes(startTime) >= minutes(endTime)) {
      return { ok: false, error: 'O horário final precisa ser depois do horário inicial.' };
    }
    if (!date && (weekday === null || weekday === undefined || weekday === '')) {
      return { ok: false, error: 'Informe uma data específica ou um dia da semana.' };
    }
    if (date && !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return { ok: false, error: 'Informe uma data válida.' };
    }

    const block = {
      id: crypto.randomUUID(),
      barberId: barberId || null,
      date: date || null,
      weekday: date ? null : Number(weekday),
      startTime,
      endTime,
      reason: String(reason || '').trim(),
      createdAt: new Date().toISOString()
    };

    const blocks = this.list();
    blocks.push(block);
    this.saveAll(blocks);
    return { ok: true, block };
  }

  delete(id) {
    const blocks = this.list();
    const index = blocks.findIndex((item) => item.id === id);
    if (index === -1) return null;
    const [removed] = blocks.splice(index, 1);
    this.saveAll(blocks);
    return removed;
  }

  applicable(date) {
    return this.list().filter((block) => {
      if (block.date) return block.date === date;
      const [year, month, day] = date.split('-').map(Number);
      return new Date(Date.UTC(year, month - 1, day)).getUTCDay() === Number(block.weekday);
    });
  }
}
