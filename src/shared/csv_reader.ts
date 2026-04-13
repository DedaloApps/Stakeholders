import { readFile } from 'node:fs/promises';
import { parse } from 'csv-parse/sync';
import { z } from 'zod';
import type { ValidationResult } from './types.js';

const BOOLEAN_FIELDS = new Set(['active', 'is_current', 'has_contradictions']);
const NULLABLE_NUMBER_FIELDS = new Set(['birth_year', 'founded_year', 'dissolved_year', 'strength', 'confirmed_by_count']);

function coerceRow(row: Record<string, string>): Record<string, unknown> {
  const out: Record<string, unknown> = {};

  for (const [key, value] of Object.entries(row)) {
    if (value === '' || value === 'null') {
      out[key] = null;
    } else if (BOOLEAN_FIELDS.has(key)) {
      out[key] = value === 'true';
    } else if (NULLABLE_NUMBER_FIELDS.has(key)) {
      out[key] = Number(value);
    } else {
      out[key] = value;
    }
  }

  return out;
}

export async function readCSV(filepath: string): Promise<Record<string, unknown>[]> {
  const content = await readFile(filepath, 'utf-8');
  const records = parse(content, {
    columns: true,
    skip_empty_lines: true,
    trim: true,
  }) as Record<string, string>[];

  return records.map(coerceRow);
}

export async function readAndValidateCSV(
  filepath: string,
  schema: z.ZodTypeAny
): Promise<ValidationResult> {
  const rows = await readCSV(filepath);
  const errors: ValidationResult['errors'] = [];

  rows.forEach((row, i) => {
    const result = schema.safeParse(row);
    if (!result.success) {
      result.error.issues.forEach((issue) => {
        errors.push({
          row: i + 1,
          field: issue.path.join('.'),
          message: issue.message,
          value: issue.path.reduce(
            (obj: unknown, key) =>
              obj && typeof obj === 'object' ? (obj as Record<string, unknown>)[String(key)] : undefined,
            row
          ),
        });
      });
    }
  });

  return {
    valid: errors.length === 0,
    errors,
    totalRows: rows.length,
  };
}
