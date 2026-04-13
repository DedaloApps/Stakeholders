import { z } from 'zod';

export const AffiliationSchema = z.object({
  stakeholder_slug: z.string(),
  organization_slug: z.string(),
  role: z.string(),
  affiliation_type: z.enum([
    'member',
    'leader',
    'deputy_leader',
    'minister',
    'secretary_of_state',
    'committee_member',
    'committee_chair',
    'parliamentarian',
    'mayor',
    'councillor',
    'parish_president',
    'consultant',
    'board_member',
    'observer',
    'other',
  ]),
  start_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'must be YYYY-MM-DD').nullable(),
  end_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'must be YYYY-MM-DD').nullable(),
  is_current: z.boolean().default(true),
  evidence_url: z.string().url(),
  data_source: z.string(),
});
