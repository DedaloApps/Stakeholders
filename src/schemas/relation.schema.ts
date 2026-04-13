import { z } from 'zod';

export const RelationSchema = z.object({
  stakeholder_a_slug: z.string(),
  stakeholder_b_slug: z.string(),
  relation_type: z.enum([
    'ally',
    'rival',
    'mentor',
    'mentee',
    'family_parent',
    'family_child',
    'family_sibling',
    'family_spouse',
    'family_other',
    'former_colleague',
    'co_author',
    'public_dispute',
    'public_endorsement',
    'business_partner',
    'other',
  ]),
  strength: z.number().min(0).max(1).nullable(),
  description: z.string().max(500),
  evidence_url: z.string().url(),
  start_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'must be YYYY-MM-DD').nullable(),
  end_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'must be YYYY-MM-DD').nullable(),
  data_source: z.string(),
});
