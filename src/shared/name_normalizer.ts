const LOWERCASE_PARTICLES = new Set([
  'de', 'da', 'do', 'dos', 'das', 'e',
]);

export function normalizeName(name: string): string {
  const trimmed = name.replace(/\s+/g, ' ').trim();

  return trimmed
    .split(' ')
    .map((word, index) => {
      const lower = word.toLowerCase();
      if (index > 0 && LOWERCASE_PARTICLES.has(lower)) {
        return lower;
      }
      if (word.endsWith('.')) {
        return word.charAt(0).toUpperCase() + word.slice(1);
      }
      return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
    })
    .join(' ');
}

export function extractCommonName(fullName: string): string | null {
  const parts = fullName.replace(/\s+/g, ' ').trim().split(' ');
  if (parts.length <= 2) return null;

  const firstName = parts[0];
  const nonParticles = parts.filter(
    (p, i) => i === 0 || !LOWERCASE_PARTICLES.has(p.toLowerCase())
  );

  if (nonParticles.length <= 2) return null;

  const lastName = nonParticles[nonParticles.length - 1];
  return `${firstName} ${lastName}`;
}
