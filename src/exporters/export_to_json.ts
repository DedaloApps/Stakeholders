import { readdir } from 'node:fs/promises';
import { writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { readCSV } from '../shared/csv_reader.js';
import { log } from '../shared/logger.js';

const DATA_DIR = resolve(import.meta.dirname ?? '.', '../../data');
const EXPORTS_DIR = resolve(import.meta.dirname ?? '.', '../../exports');

interface ExportData {
  metadata: {
    exported_at: string;
    version: string;
    source: string;
  };
  organizations: Record<string, unknown>[];
  stakeholders: Record<string, unknown>[];
  affiliations: Record<string, unknown>[];
  relations: Record<string, unknown>[];
}

type DataCategory = 'organizations' | 'stakeholders' | 'affiliations' | 'relations';

function categorizeFile(filename: string): DataCategory | null {
  const lower = filename.toLowerCase();
  if (lower.includes('organization')) return 'organizations';
  if (lower.includes('stakeholder')) return 'stakeholders';
  if (lower.includes('affiliation')) return 'affiliations';
  if (lower.includes('relation')) return 'relations';
  return null;
}

export async function exportToJSON(outputPath?: string): Promise<void> {
  log.heading('Export to JSON');

  const files = (await readdir(DATA_DIR)).filter((f) => f.endsWith('.csv'));

  if (files.length === 0) {
    log.warn('No CSV files found in data/');
    return;
  }

  const data: ExportData = {
    metadata: {
      exported_at: new Date().toISOString(),
      version: '0.1.0',
      source: 'https://github.com/DedaloApps/Stakeholders',
    },
    organizations: [],
    stakeholders: [],
    affiliations: [],
    relations: [],
  };

  for (const file of files) {
    const category = categorizeFile(file);
    if (!category) {
      log.warn(`Skipping unrecognized file: ${file}`);
      continue;
    }
    const rows = await readCSV(resolve(DATA_DIR, file));
    data[category].push(...rows);
    log.info(`Loaded ${rows.length} rows from ${file} → ${category}`);
  }

  const target = outputPath ?? resolve(EXPORTS_DIR, 'stakeholders_full.json');
  await writeFile(target, JSON.stringify(data, null, 2), 'utf-8');

  log.heading('Export Summary');
  log.info(`Organizations: ${data.organizations.length}`);
  log.info(`Stakeholders:  ${data.stakeholders.length}`);
  log.info(`Affiliations:  ${data.affiliations.length}`);
  log.info(`Relations:     ${data.relations.length}`);
  log.success(`Written to ${target}`);
}
