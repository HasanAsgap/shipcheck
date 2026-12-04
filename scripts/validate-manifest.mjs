// Local manifest validator — a stand-in for `forge lint`, which in Forge CLI 16
// requires login (no offline mode). Run with `npm run validate`.
// Checks structure + cross-references only; it does NOT replace forge lint,
// which must still be run after login (see README.md "Still blocked").
// It DOES mirror the four forge lint rules that killed deploy runs
// 47243448983 (fix round 12: function keys <= 23 chars, action
// descriptions <= 255 chars, every rovo:skill tool documented in SKILL.md)
// and 47425979931 (fix round 22: actionVerb must be one of CREATE, UPDATE,
// DELETE, TRIGGER, GET — POST is not valid) — so CI catches them.
import { readFileSync, existsSync } from 'node:fs';
import { load as yamlLoad } from 'js-yaml';

const errors = [];
const warnings = [];
const check = (ok, msg) => (ok ? null : errors.push(msg));
const warn = (ok, msg) => (ok ? null : warnings.push(msg));

const manifest = yamlLoad(readFileSync(new URL('../manifest.yml', import.meta.url), 'utf8'));
// Handler sources by module prefix: `index.handler` lives in src/index.js,
// `actions.*` lives in src/actions.js (split out so the MCP/Rovo actions
// never load @forge/resolver — see src/actions.js header).
const moduleSrc = {
  index: readFileSync(new URL('../src/index.js', import.meta.url), 'utf8'),
  actions: readFileSync(new URL('../src/actions.js', import.meta.url), 'utf8'),
  trigger: readFileSync(new URL('../src/trigger.js', import.meta.url), 'utf8'),
  sweeper: readFileSync(new URL('../src/sweeper.js', import.meta.url), 'utf8'),
  validator: readFileSync(new URL('../src/validator.js', import.meta.url), 'utf8'),
};

check(manifest.modules && typeof manifest.modules === 'object', 'modules missing');
check(manifest.permissions?.scopes?.length > 0, 'permissions.scopes missing');
// Fix round 26: putReviewerProperty (PUT project property) requires the
// classic scope `manage:jira-project` — `write:jira-work` covers issue
// comments but NOT project properties (official Jira REST reference:
// Set/Delete project property need manage:jira-project). Without it
// every Forge token 401s ("scope does not match") and the Reviewer
// mirror never lands (rounds 23–25). Fail the build, not the deploy.
check((manifest.permissions?.scopes || []).includes('manage:jira-project'), 'permissions.scopes must include manage:jira-project (fix round 26: PUT project property needs it; without it the Reviewer mirror 401s)');
check(manifest.app?.runtime?.name, 'app.runtime.name missing');

const KNOWN_MODULES = new Set(['jira:issuePanel', 'jira:projectPage', 'jira:projectSettingsPage', 'rovo:agent', 'action', 'rovo:mcp', 'rovo:skill', 'function', 'trigger', 'scheduledTrigger', 'jira:workflowValidator']);
for (const key of Object.keys(manifest.modules || {})) {
  check(KNOWN_MODULES.has(key), `unknown module type: ${key}`);
}

const resources = new Map((manifest.resources || []).map((r) => [r.key, r.path]));
const functions = new Map((manifest.modules.function || []).map((f) => [f.key, f.handler]));
const actions = new Map((manifest.modules.action || []).map((a) => [a.key, a]));

// Forge lint rules (fix round 12 — deploy run 47243448983 died on these):
// function keys are capped at 23 chars, action descriptions at 255 chars.
for (const [key] of functions) {
  check(key.length <= 23, `function '${key}' is ${key.length} chars — forge lint caps function keys at 23`);
}
for (const [key, a] of actions) {
  check(typeof a.function === 'string' && typeof a.description === 'string' && typeof a.actionVerb === 'string' && typeof a.key === 'string', `action '${key}': missing a required property (function/description/actionVerb/key)`);
  if (typeof a.description === 'string') {
    check(a.description.length <= 255, `action '${key}' description is ${a.description.length} chars — forge lint caps at 255`);
  }
  // Forge lint rule (fix round 22 — deploy run 47425979931 died on POST):
  // actionVerb must be one of CREATE, UPDATE, DELETE, TRIGGER, GET.
  if (typeof a.actionVerb === 'string') {
    check(['CREATE', 'UPDATE', 'DELETE', 'TRIGGER', 'GET'].includes(a.actionVerb), `action '${key}' actionVerb '${a.actionVerb}' is not one of CREATE | UPDATE | DELETE | TRIGGER | GET`);
  }
}

for (const [modType, list] of Object.entries(manifest.modules || {})) {
  if (!Array.isArray(list)) continue;
  for (const m of list) {
    if (m.resource) {
      check(resources.has(m.resource), `${modType}/${m.key}: resource '${m.resource}' not declared`);
      if (resources.has(m.resource)) {
        check(existsSync(new URL(`../${resources.get(m.resource)}`, import.meta.url)), `${modType}/${m.key}: resource path '${resources.get(m.resource)}' does not exist on disk`);
      }
    }
    if (m.resolver?.function) check(functions.has(m.resolver.function), `${modType}/${m.key}: resolver function '${m.resolver.function}' not declared`);
    if (m.function) {
      check(functions.has(m.function), `${modType}/${m.key}: function '${m.function}' not declared`);
      if (functions.has(m.function)) {
        const handler = functions.get(m.function);
        const [modName, name] = String(handler).split('.');
        const src = moduleSrc[modName];
        check(src !== undefined, `${modType}/${m.key}: handler module '${modName}' has no source file`);
        if (src !== undefined) {
          check(src.includes(name), `${modType}/${m.key}: handler '${handler}' not found in src/${modName}.js`);
        }
      }
    }
  }
}

// jira:workflowValidator checks (preview module, fix round 8): key +
// name + description are all required by the Forge manifest reference,
// and exactly one of function / expression must be present.
// scheduledTrigger checks (fix round 18): interval must be one of the
// four values in the Forge manifest reference (fiveMinute is the
// shortest — there is NO one-minute interval; a `trigger` entry with
// `schedule.cron` is NOT valid and died in deploy run 47352213492).
for (const st of manifest.modules['scheduledTrigger'] || []) {
  check(['fiveMinute', 'hour', 'day', 'week'].includes(st.interval), `scheduledTrigger/${st.key}: interval '${st.interval}' is not one of fiveMinute | hour | day | week`);
}
for (const v of manifest.modules['jira:workflowValidator'] || []) {
  check(typeof v.key === 'string' && v.key.length > 0, `jira:workflowValidator: key missing`);
  check(typeof v.name === 'string' && v.name.length > 0, `jira:workflowValidator/${v.key}: name is required`);
  check(typeof v.description === 'string' && v.description.length > 0, `jira:workflowValidator/${v.key}: description is required`);
  check(Boolean(v.function) !== Boolean(v.expression), `jira:workflowValidator/${v.key}: exactly one of function / expression is required`);
  if (Array.isArray(v.projectTypes)) {
    for (const pt of v.projectTypes) check(pt === 'company-managed' || pt === 'team-managed', `jira:workflowValidator/${v.key}: unknown projectType '${pt}'`);
  }
}

// rovo:agent checks
for (const agent of manifest.modules['rovo:agent'] || []) {
  check(agent.name && agent.name.length <= 30, `rovo:agent/${agent.key}: name must be <= 30 chars`);
  check(typeof agent.prompt === 'string' && agent.prompt.startsWith('resource:'), `rovo:agent/${agent.key}: prompt must reference a resource`);
  const m = String(agent.prompt || '').match(/^resource:([^;]+);(.+)$/);
  if (m) {
    check(resources.has(m[1]), `rovo:agent/${agent.key}: prompt resource '${m[1]}' not declared`);
    check(existsSync(new URL(`../${resources.get(m[1])}/${m[2]}`, import.meta.url)), `rovo:agent/${agent.key}: prompt file '${m[2]}' missing`);
  }
  for (const a of agent.actions || []) check(actions.has(a), `rovo:agent/${agent.key}: action '${a}' not declared`);
}

// rovo:mcp checks
for (const mcp of manifest.modules['rovo:mcp'] || []) {
  check(mcp.name && mcp.name.length <= 30, `rovo:mcp/${mcp.key}: name must be <= 30 chars`);
  check(Array.isArray(mcp.tools) && mcp.tools.length > 0, `rovo:mcp/${mcp.key}: tools list empty`);
  for (const t of mcp.tools || []) check(actions.has(t), `rovo:mcp/${mcp.key}: tool '${t}' is not a declared action`);
}

// rovo:skill checks
for (const skill of manifest.modules['rovo:skill'] || []) {
  const dir = skill.source?.dir;
  check(typeof dir === 'string' && dir.length > 0, `rovo:skill/${skill.key}: source.dir missing`);
  if (dir) {
    check(existsSync(new URL(`../${dir}`, import.meta.url)), `rovo:skill/${skill.key}: dir '${dir}' does not exist`);
    check(existsSync(new URL(`../${dir}/SKILL.md`, import.meta.url)), `rovo:skill/${skill.key}: SKILL.md missing in '${dir}'`);
  }
  for (const t of skill.dependencies?.tools || []) check(actions.has(t), `rovo:skill/${skill.key}: tool '${t}' is not a declared action`);
  // Forge lint (valid-module-required): SKILL.md must document how it uses
  // each tool declared in dependencies.tools (fix round 12 — deploy lint warning).
  if (dir && existsSync(new URL(`../${dir}/SKILL.md`, import.meta.url))) {
    const skillMd = readFileSync(new URL(`../${dir}/SKILL.md`, import.meta.url), 'utf8');
    for (const t of skill.dependencies?.tools || []) {
      check(skillMd.includes(t), `rovo:skill/${skill.key}: SKILL.md does not document tool '${t}'`);
    }
  }
}

// app.rovo metadata (required when rovo:mcp is defined)
const rovo = manifest.app?.rovo;
if (manifest.modules['rovo:mcp']) {
  check(rovo, 'app.rovo metadata is required when rovo:mcp is defined');
  if (rovo) {
    check(rovo.tag && rovo.tag.length <= 8, 'app.rovo.tag must be <= 8 chars');
    check(rovo.description && rovo.description.length <= 100, 'app.rovo.description must be <= 100 chars');
    const kwLen = (rovo.keywords || []).join('').length;
    check(kwLen <= 50, `app.rovo.keywords combined length ${kwLen} must be <= 50`);
  }
}

// Scopes: no retired broad graph scopes; graph scopes follow read:graph:<object>:<product>.
for (const s of manifest.permissions?.scopes || []) {
  check(s !== 'read:graph:jira' && s !== 'read:graph:confluence', `retired broad scope in use: ${s}`);
  if (String(s).startsWith('read:graph:')) {
    check(/^read:graph:[a-z-]+:[a-z]+$/.test(s), `malformed graph scope: ${s}`);
  }
}

// App id: placeholder is expected pre-login; flag it loudly.
const appId = manifest.app?.id || '';
warn(!/^ari:cloud:ecosystem::app\/00000000-0000-0000-0000-000000000000$/.test(appId), 'app.id is the placeholder zero-UUID — replace via forge create/register after login');
check(/^ari:cloud:ecosystem::app\/[0-9a-f-]{36}$/.test(appId), `app.id is not a valid app ARI: ${appId}`);

console.log(`modules: ${Object.keys(manifest.modules || {}).join(', ')}`);
console.log(`functions: ${[...functions.keys()].join(', ')}`);
console.log(`actions: ${[...actions.keys()].join(', ')}`);
console.log(`scopes: ${(manifest.permissions?.scopes || []).length}`);
for (const w of warnings) console.log(`WARN: ${w}`);
if (errors.length > 0) {
  for (const e of errors) console.log(`ERROR: ${e}`);
  console.log(`VALIDATION FAILED: ${errors.length} error(s), ${warnings.length} warning(s)`);
  process.exit(1);
}
console.log(`VALIDATION PASSED: 0 errors, ${warnings.length} warning(s)`);
