import { z } from 'zod';
import { StakeholderSchema } from '../schemas/stakeholder.schema.js';
import { OrganizationSchema } from '../schemas/organization.schema.js';
import { AffiliationSchema } from '../schemas/affiliation.schema.js';
import { RelationSchema } from '../schemas/relation.schema.js';

export type Stakeholder = z.infer<typeof StakeholderSchema>;
export type Organization = z.infer<typeof OrganizationSchema>;
export type Affiliation = z.infer<typeof AffiliationSchema>;
export type Relation = z.infer<typeof RelationSchema>;

export interface ScraperResult {
  organizations: Organization[];
  stakeholders: Stakeholder[];
  affiliations: Affiliation[];
  relations: Relation[];
}

export interface ValidationError {
  row: number;
  field: string;
  message: string;
  value: unknown;
}

export interface ValidationResult {
  valid: boolean;
  errors: ValidationError[];
  totalRows: number;
}

export type SchemaName = 'stakeholder' | 'organization' | 'affiliation' | 'relation';
