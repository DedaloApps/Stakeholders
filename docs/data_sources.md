# Data Sources

Sources for each stakeholder category. To be filled as scrapers are created.

## Deputies (parlamento.pt)

- **Primary**: https://www.parlamento.pt/DeputadoGP/Paginas/Deputados.aspx
- **Secondary**: Wikidata, Wikipedia PT
- **Limitations**: TBD
- **Update frequency**: After each election or major reshuffle

## Government (multi-source) - IMPLEMENTED

- **Primary (Layer 1)**: https://www.portugal.gov.pt/pt/gc25/governo/composicao — official composition
- **Structured (Layer 2a)**: Wikidata SPARQL — Q-IDs, birth dates, images (only ~11 members)
- **Encyclopedia (Layer 2b)**: https://pt.wikipedia.org/wiki/XXV_Governo_Constitucional_de_Portugal — full tables
- **Enrichment (Layer 2c)**: Wikipedia individual pages — bios, birth places, photos
- **Validation (Layer 3)**: publico.pt JSON API + eco.sapo.pt WP REST API — role confirmation
- **Not accessible**: expresso.pt (WAF block), observador.pt (402 on all endpoints)
- **Limitations**: Wikidata incomplete for SEs; Wikipedia SE table often lacks person names; press validation only for ministers
- **Update frequency**: After government formation or reshuffles
- **Coverage**: 1 PM + 18 ministers + 46 SEs = 65 people

## Political Parties

- **Primary**: Wikidata, Wikipedia PT
- **Secondary**: Party websites, CNE
- **Limitations**: TBD
- **Update frequency**: Annual

## Municipalities

- **Primary**: DGAL, autarquicas.pt
- **Secondary**: Wikidata, Wikipedia PT
- **Limitations**: TBD
- **Update frequency**: After local elections

## Regulators

- **Primary**: Individual regulator websites (ERC, ANACOM, AdC, etc.)
- **Secondary**: Wikidata
- **Limitations**: TBD
- **Update frequency**: Semi-annual
