# CSV Schemas

All CSV files follow one of four schemas. Every record must have traceable evidence.

## Stakeholder (person)

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| slug | string | yes | Unique kebab-case identifier (e.g. `antonio-costa`) |
| full_name | string | yes | Full legal name |
| common_name | string | no | How they are commonly known |
| gender | M/F/other | no | Gender |
| birth_year | number | no | Year of birth (1900-2020) |
| birth_place | string | no | Place of birth |
| current_role | string | no | Current political role |
| current_organization_slug | string | no | FK to organization |
| primary_party_slug | string | no | FK to political party |
| biographical_summary | string | no | Max 500 chars |
| photo_url | url | no | Public photo URL |
| wikipedia_url | url | no | Wikipedia article |
| wikidata_id | string | no | Wikidata Q-id (e.g. Q12345) |
| parliament_external_id | string | no | ID on parlamento.pt |
| government_external_id | string | no | ID on governo.pt |
| official_url | url | no | Official webpage |
| active | boolean | yes | Currently active in politics |
| evidence_url | url | yes | Source URL for this record |
| evidence_date | date | yes | Date the source was checked (YYYY-MM-DD) |
| notes | string | no | Max 1000 chars |
| data_source | string | yes | Source identifier (e.g. `parlamento.pt`) |
| scraper_version | string | yes | Scraper version that produced this |

## Organization

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| slug | string | yes | Unique kebab-case identifier |
| name | string | yes | Full name |
| short_name | string | no | Abbreviation or acronym |
| organization_type | enum | yes | See types below |
| description | string | no | Max 500 chars |
| founded_year | number | no | Year founded |
| dissolved_year | number | no | Year dissolved (if applicable) |
| parent_organization_slug | string | no | FK to parent organization |
| official_url | url | no | Official website |
| wikipedia_url | url | no | Wikipedia article |
| wikidata_id | string | no | Wikidata Q-id |
| evidence_url | url | yes | Source URL |
| evidence_date | date | yes | Date checked |
| data_source | string | yes | Source identifier |
| scraper_version | string | yes | Scraper version |

**Organization types**: `political_party`, `parliamentary_group`, `government_ministry`, `parliamentary_committee`, `regulator`, `sectoral_association`, `court`, `municipality`, `parish`, `public_institute`, `state_company`, `foundation`, `other`

## Affiliation

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| stakeholder_slug | string | yes | FK to stakeholder |
| organization_slug | string | yes | FK to organization |
| role | string | yes | Role description |
| affiliation_type | enum | yes | See types below |
| start_date | date | no | YYYY-MM-DD |
| end_date | date | no | YYYY-MM-DD |
| is_current | boolean | yes | Still active |
| evidence_url | url | yes | Source URL |
| data_source | string | yes | Source identifier |

**Affiliation types**: `member`, `leader`, `deputy_leader`, `minister`, `secretary_of_state`, `committee_member`, `committee_chair`, `parliamentarian`, `mayor`, `councillor`, `parish_president`, `consultant`, `board_member`, `observer`, `other`

## Relation

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| stakeholder_a_slug | string | yes | FK to stakeholder |
| stakeholder_b_slug | string | yes | FK to stakeholder |
| relation_type | enum | yes | See types below |
| strength | number | no | 0.0 to 1.0 |
| description | string | yes | Max 500 chars |
| evidence_url | url | yes | Source URL |
| start_date | date | no | YYYY-MM-DD |
| end_date | date | no | YYYY-MM-DD |
| data_source | string | yes | Source identifier |

**Relation types**: `ally`, `rival`, `mentor`, `mentee`, `family_parent`, `family_child`, `family_sibling`, `family_spouse`, `family_other`, `former_colleague`, `co_author`, `public_dispute`, `public_endorsement`, `business_partner`, `other`

**Important**: Both persons in a relation must exist as stakeholders (public figures). Private family members are never included.
