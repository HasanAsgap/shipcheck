// Jira entity-property helpers — PURE, no Forge imports.
//
// A Jira entity property (project property, issue property) is stored as
// a JSON value, but GET returns it WRAPPED:
//
//   GET /rest/api/3/project/<KEY>/properties/<PROPERTY_KEY>
//     -> { "key": "<PROPERTY_KEY>", "value": <the stored JSON> }
//
// (Atlassian REST API v2/v3 reference, "Get project property" — the 200
// response is `{ "key", "value" }`, not the value itself.)
//
// Fix round 19 found this the hard way: every property read in the app
// (`fetchProjectProperty` / `fetchGateProperty` in src/jira.js,
// `readGateProperty` in src/validator.js) returned `res.json()` directly
// — the wrapper — so `validateConfig({ key, value })` saw only unknown
// keys and fell back to defaults, and `parseGateMode({ key, value })`
// saw no `.mode` and fell back to `warn`. The project-property path
// ("the single source of truth readable from every install", round 8)
// NEVER worked: an admin mirroring weights/mode/SLA to the property
// changed nothing. The KVS path worked (no wrapper there), which is why
// nothing noticed until the round-19 proof PUT a 1h SLA on SBOX and the
// live check read `runbookSlaHours=undefined`.
//
// The rule: unwrap ONLY the exact wrapper shape — an object with a
// string `key` AND a `value` property. A real config
// ({ weights, bands, runbookSlaHours }) or mode ({ mode }) never has a
// top-level `key`, and a bare string passes through, so the unwrap is
// idempotent and can run at both the fetch layer AND the consumer
// (defense in depth: a stubbed fetchProperty returning the wrapper
// still works).
export function unwrapEntityProperty(json) {
  if (json && typeof json === 'object' && typeof json.key === 'string' && 'value' in json) {
    return json.value;
  }
  return json;
}
