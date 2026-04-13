import slugify from 'slugify';

export function generateSlug(name: string, suffix?: string): string {
  const base = slugify(name, {
    lower: true,
    strict: true,
    locale: 'pt',
  });

  return suffix ? `${base}-${suffix}` : base;
}

export function generateOrgSlug(name: string, _type: string): string {
  return slugify(name, {
    lower: true,
    strict: true,
    locale: 'pt',
  });
}
