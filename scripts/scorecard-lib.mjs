// Shared by scorecard.mjs (HTML report) and poc.mjs (POC summary). No Lighthouse import here.

// "What the clone leaves out": the hosts the ORIGINAL requested that the clone did not,
// grouped by Lighthouse entity, from the first successful run of the first preset with data.
// The clone's own host list is stated next to it, so the claim is measured, not assumed.
export function leftOutData(r) {
  const preset = r.presets.find((p) => r.results[p]?.original?.hosts && r.results[p]?.clone?.hosts);
  if (!preset) return null;
  const o = r.results[preset].original;
  const c = r.results[preset].clone;
  const cloneHosts = c.hosts.map((h) => h.host);
  const originHost = new URL(r.urls.original).host;
  const groups = new Map();
  for (const h of o.hosts) {
    if (cloneHosts.includes(h.host) || h.host === originHost) continue;
    const key = h.entity || h.host;
    const g = groups.get(key) || { entity: key, category: h.category || (h.firstParty ? "first party" : "—"), firstParty: h.firstParty, hosts: [], requests: 0, bytes: 0 };
    g.hosts.push(h.host);
    g.requests += h.requests;
    g.bytes += h.bytes;
    groups.set(key, g);
  }
  const rows = [...groups.values()].sort((a, b) => b.bytes - a.bytes);
  return {
    preset,
    originalHostCount: o.hosts.length,
    cloneHosts,
    cloneOwnDomainOnly: cloneHosts.length > 0 && cloneHosts.every((h) => h === new URL(r.urls.clone).host),
    rows,
    requests: rows.reduce((n, g) => n + g.requests, 0),
    bytes: rows.reduce((n, g) => n + g.bytes, 0),
  };
}
