/**
 * Internal types for the government scraper pipeline.
 * These are intermediate representations before final CSV output.
 */

export interface RawPerson {
  name: string;
  role: string;
  ministry?: string;
  party?: string;
  birth_year?: number;
  birth_place?: string;
  gender?: 'M' | 'F' | 'other';
  photo_url?: string;
  wikipedia_url?: string;
  wikidata_id?: string;
  bio_summary?: string;
  start_date?: string;
  source: SourceTag;
}

export interface SourceTag {
  source_name: string;
  source_url: string;
  accessed_at: string;
  fields_provided: string[];
  confidence: 'high' | 'medium' | 'low';
}

export interface MergedPerson {
  slug: string;
  full_name: string;
  common_name: string | null;
  role: string;
  ministry: string | null;
  party: string | null;
  birth_year: number | null;
  birth_place: string | null;
  gender: 'M' | 'F' | 'other' | null;
  photo_url: string | null;
  wikipedia_url: string | null;
  wikidata_id: string | null;
  bio_summary: string | null;
  start_date: string | null;
  sources: SourceTag[];
  primary_source: string;
  confirmed_by_count: number;
  has_contradictions: boolean;
  contradiction_notes: string | null;
}

export interface Contradiction {
  person_name: string;
  person_slug: string;
  field: string;
  source_a: string;
  value_a: string;
  source_b: string;
  value_b: string;
  resolution: string;
}

export interface PressValidation {
  person_name: string;
  source_name: string;
  source_url: string;
  found: boolean;
  snippet: string | null;
  confirms_role: boolean | null;
  article_date: string | null;
}
