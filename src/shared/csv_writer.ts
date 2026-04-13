import { writeFile } from 'node:fs/promises';
import { stringify } from 'csv-stringify/sync';
import { z } from 'zod';
import { log } from './logger.js';
import { StakeholderSchema } from '../schemas/stakeholder.schema.js';
import { OrganizationSchema } from '../schemas/organization.schema.js';
import { AffiliationSchema } from '../schemas/affiliation.schema.js';
import { RelationSchema } from '../schemas/relation.schema.js';
import type { Stakeholder, Organization, Affiliation, Relation } from './types.js';

function validateAndStringify<T extends z.ZodTypeAny>(
  schema: T,
  data: z.infer<T>[],
  label: string
): string {
  const errors: string[] = [];

  data.forEach((row, i) => {
    const result = schema.safeParse(row);
    if (!result.success) {
      result.error.issues.forEach((issue) => {
        errors.push(`Row ${i + 1}, ${issue.path.join('.')}: ${issue.message}`);
      });
    }
  });

  if (errors.length > 0) {
    throw new Error(
      `Validation failed for ${label}:\n${errors.join('\n')}`
    );
  }

  if (data.length === 0) return '';

  return stringify(data, {
    header: true,
    cast: {
      boolean: (v) => (v ? 'true' : 'false'),
    },
  });
}

async function writeCsv(filepath: string, content: string, count: number, label: string): Promise<void> {
  await writeFile(filepath, content, 'utf-8');
  log.success(`Wrote ${count} ${label} to ${filepath}`);
}

export async function writeStakeholderCSV(
  filepath: string,
  stakeholders: Stakeholder[]
): Promise<void> {
  const csv = validateAndStringify(StakeholderSchema, stakeholders, 'stakeholders');
  await writeCsv(filepath, csv, stakeholders.length, 'stakeholders');
}

export async function writeOrganizationCSV(
  filepath: string,
  organizations: Organization[]
): Promise<void> {
  const csv = validateAndStringify(OrganizationSchema, organizations, 'organizations');
  await writeCsv(filepath, csv, organizations.length, 'organizations');
}

export async function writeAffiliationCSV(
  filepath: string,
  affiliations: Affiliation[]
): Promise<void> {
  const csv = validateAndStringify(AffiliationSchema, affiliations, 'affiliations');
  await writeCsv(filepath, csv, affiliations.length, 'affiliations');
}

export async function writeRelationCSV(
  filepath: string,
  relations: Relation[]
): Promise<void> {
  const csv = validateAndStringify(RelationSchema, relations, 'relations');
  await writeCsv(filepath, csv, relations.length, 'relations');
}
