import * as XLSX from 'xlsx';
import type { Transaction } from '../types';

function normalizeHeader(h: string): string {
  return h.toLowerCase().replace(/\s+/g, '');
}

export function parseActuals(file: File): Promise<Transaction[]> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const data = new Uint8Array(e.target!.result as ArrayBuffer);
        const wb = XLSX.read(data, { type: 'array', cellDates: true });
        const ws = wb.Sheets[wb.SheetNames[0]];
        const rows: Record<string, unknown>[] = XLSX.utils.sheet_to_json(ws, { raw: false });

        const transactions: Transaction[] = rows.map((row) => {
          const norm: Record<string, unknown> = {};
          for (const key of Object.keys(row)) {
            norm[normalizeHeader(key)] = row[key];
          }
          return {
            account: String(norm['account'] ?? ''),
            state: String(norm['state'] ?? ''),
            postedOn: String(norm['postedon'] ?? norm['posted_on'] ?? norm['date'] ?? ''),
            payee: String(norm['payee'] ?? ''),
            usage: String(norm['usage'] ?? ''),
            category: String(norm['category'] ?? ''),
            tags: String(norm['tags'] ?? ''),
            notes: String(norm['notes'] ?? ''),
            amount: parseFloat(String(norm['amount'] ?? '0').replace(/[,$]/g, '')) || 0,
          };
        });
        resolve(transactions);
      } catch (err) {
        reject(err);
      }
    };
    reader.onerror = reject;
    reader.readAsArrayBuffer(file);
  });
}
