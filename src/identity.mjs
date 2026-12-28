// Display-only compatibility. Keep tenant keys, audit records and stored revisions intact.
const previous = /\bvedzora(?:\s+(?:academy|ai))?\b/gi;
export function displayCopy(value) {
  if (typeof value !== 'string') return value;
  return value.replace(previous,'Aptilore').replace(/\bVZ-(?=\d{4}-\d+\b)/gi,'AP-')
    .replace(/Teach Smarter\. Learn Better\. Achieve More\./gi,'Your classes, assignments and progress in one place.')
    .replace(/Discover\. Understand\. Evolve\./gi,'Science and mathematics');
}

export function displayInstitute(row) {
  if (!row) return row;
  const legacy = /vedzora/i.test(row.name);
  return {...row, name:legacy?'Aptilore':row.name, tagline:displayCopy(row.tagline),
    logo_url:legacy || /vedzora/i.test(row.logo_url) ? '' : row.logo_url};
}

export function displayRevision(page, base) {
  const result = {...page, kind:displayCopy(page.kind), extras:{...page.extras}};
  // Exact legacy templates get current copy. Never change URLs, record IDs or author fields.
  if (page.slug==='hero' && page.title==='Beyond Textbooks. Beyond Boundaries.') {
    result.title=base.title;
    if (page.summary.startsWith('Discover a new dimension of learning')) result.summary=base.summary;
    if (page.body==='Discover. Understand. Evolve.') result.body=base.body;
  }
  if (page.slug==='meaning' && page.body.includes('VED + ZORA')) {
    for (const field of ['title','summary','body']) result[field]=base[field];
    result.extras.navLabel=base.extras.navLabel;
  }
  if (page.slug==='methodology' && page.body.includes('**V — Visualise**')) result.body=base.body;
  for (const field of ['title','summary','body']) result[field]=displayCopy(result[field]);
  for (const field of ['navLabel','alt','seo','rights','hiTitle','hiBody','hiSummary','bnTitle','bnBody','bnSummary']) {
    if (result.extras[field]) result.extras[field]=displayCopy(result.extras[field]);
  }
  return result;
}
