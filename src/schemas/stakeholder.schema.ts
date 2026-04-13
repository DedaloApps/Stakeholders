import { z } from 'zod';

export const SourceEntrySchema = z.object({
  source_name: z.string(),
  source_url: z.string().url(),
  accessed_at: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'must be YYYY-MM-DD'),
  fields_provided: z.array(z.string()),
  confidence: z.enum(['high', 'medium', 'low']),
});

export type SourceEntry = z.infer<typeof SourceEntrySchema>;

export const StakeholderSchema = z.object({
  slug: z.string().min(3).regex(/^[a-z0-9-]+$/, 'slug must be kebab-case'),
  full_name: z.string().min(3),
  common_name: z.string().nullable(),
  gender: z.enum(['M', 'F', 'other']).nullable(),
  birth_year: z.number().int().min(1900).max(2020).nullable(),
  birth_place: z.string().nullable(),
  current_role: z.string().nullable(),
  current_organization_slug: z.string().nullable(),
  primary_party_slug: z.string().nullable(),
  biographical_summary: z.string().max(500).nullable(),
  photo_url: z.string().url().nullable(),
  wikipedia_url: z.string().url().nullable(),
  wikidata_id: z.string().regex(/^Q\d+$/).nullable(),
  parliament_external_id: z.string().nullable(),
  government_external_id: z.string().nullable(),
  official_url: z.string().url().nullable(),
  active: z.boolean().default(true),
  evidence_url: z.string().url(),
  evidence_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'must be YYYY-MM-DD'),
  notes: z.string().max(1000).nullable(),
  data_source: z.string(),
  scraper_version: z.string(),
  // Multi-source fields (serialized as JSON string in CSV)
  sources_json: z.string().nullable(),           // JSON array of SourceEntry
  primary_source: z.string().nullable(),
  confirmed_by_count: z.number().int().nullable(),
  has_contradictions: z.boolean().default(false),
  contradiction_notes: z.string().max(2000).nullable(),
});
