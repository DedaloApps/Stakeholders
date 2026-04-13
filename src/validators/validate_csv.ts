import { readAndValidateCSV } from '../shared/csv_reader.js';
import { log } from '../shared/logger.js';
import { StakeholderSchema } from '../schemas/stakeholder.schema.js';
import { OrganizationSchema } from '../schemas/organization.schema.js';
import { AffiliationSchema } from '../schemas/affiliation.schema.js';
import { RelationSchema } from '../schemas/relation.schema.js';
import type { SchemaName, ValidationResult } from '../shared/types.js';

const SCHEMA_MAP = {
  stakeholder: StakeholderSchema,
  organization: OrganizationSchema,
  affiliation: AffiliationSchema,
  relation: RelationSchema,
} as const;

export function detectSchema(filename: string): SchemaName | null {
  const lower = filename.toLowerCase();
  if (lower.includes('organization')) return 'organization';
  if (lower.includes('stakeholder')) return 'stakeholder';
  if (lower.includes('affiliation')) return 'affiliation';
  if (lower.includes('relation')) return 'relation';
  return null;
}

export async function validateCSVFile(
  filepath: string,
  schemaName: SchemaName
): Promise<ValidationResult> {
  const schema = SCHEMA_MAP[schemaName];
  const result = await readAndValidateCSV(filepath, schema);

  if (result.valid) {
    log.success(`${filepath}: ${result.totalRows} rows, all valid`);
  } else {
    log.error(`${filepath}: ${result.errors.length} errors in ${result.totalRows} rows`);
    for (const err of result.errors) {
      log.dim(`  Row ${err.row}, field "${err.field}": ${err.message} (got: ${JSON.stringify(err.value)})`);
    }
  }

  return result;
}
