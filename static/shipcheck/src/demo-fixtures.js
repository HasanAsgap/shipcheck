// Demo fixtures — the exact sample data behind the "View demo data" mode.
// These are NOT live Jira data. Scores below are computed by the real scoring
// engine (src/scoring.js) at runtime; the numbers in docs/DEMO-SEED.md were
// verified by running the engine on these fixtures.
export const DEMO_EPICS = [
  {
    key: 'SHIP-12',
    label: 'Checkout revamp',
    input: {
      issue: { key: 'SHIP-12', summary: 'Checkout revamp', status: 'In Progress', duedate: '2026-12-10', updated: '2026-11-25T00:00:00.000Z' },
      children: [
        { key: 'SHIP-13', summary: 'New payment form', status: 'Done', issuetype: 'Story', assignee: null, labels: [], updated: '2026-11-24T00:00:00.000Z' },
        { key: 'SHIP-14', summary: 'Add checkout regression tests', status: 'Done', issuetype: 'Task', assignee: null, labels: ['qa'], updated: '2026-11-24T00:00:00.000Z' },
        { key: 'SHIP-15', summary: 'Cart totals refresh', status: 'Done', issuetype: 'Story', assignee: null, labels: [], updated: '2026-11-23T00:00:00.000Z' },
        { key: 'SHIP-16', summary: 'Guest checkout', status: 'Done', issuetype: 'Story', assignee: null, labels: [], updated: '2026-11-22T00:00:00.000Z' },
        { key: 'SHIP-17', summary: 'Address validation', status: 'Done', issuetype: 'Story', assignee: null, labels: [], updated: '2026-11-21T00:00:00.000Z' },
        { key: 'SHIP-18', summary: 'Promo codes', status: 'Done', issuetype: 'Story', assignee: null, labels: [], updated: '2026-11-20T00:00:00.000Z' },
        { key: 'SHIP-19', summary: 'Order confirmation email', status: 'Done', issuetype: 'Story', assignee: null, labels: [], updated: '2026-11-20T00:00:00.000Z' },
        { key: 'SHIP-20', summary: 'Mobile checkout layout', status: 'In Progress', issuetype: 'Story', assignee: null, labels: [], updated: '2026-11-25T00:00:00.000Z' },
        { key: 'SHIP-21', summary: 'Payment error states', status: 'In Progress', issuetype: 'Story', assignee: null, labels: [], updated: '2026-11-25T00:00:00.000Z' },
        { key: 'SHIP-22', summary: 'Checkout analytics events', status: 'To Do', issuetype: 'Story', assignee: null, labels: [], updated: '2026-11-24T00:00:00.000Z' },
      ],
      blockers: [],
      pullRequests: [
        { id: 'pr-1', title: 'Payment form', state: 'MERGED', approved: true, checksFailed: false, url: null },
        { id: 'pr-2', title: 'Cart totals', state: 'MERGED', approved: true, checksFailed: false, url: null },
        { id: 'pr-3', title: 'Mobile layout', state: 'OPEN', approved: false, checksFailed: false, url: null },
      ],
      pages: [{ id: '10', title: 'Decision: new checkout flow', url: null, lastUpdated: '2026-11-20T00:00:00.000Z' }],
      assigneeLoad: [{ accountId: 'a1', displayName: 'Ana', openCount: 5 }],
      comments: [{ createdAt: '2026-11-25T00:00:00.000Z' }],
      notes: ['Demo data — not your Jira.'],
      now: '2026-11-26T00:00:00.000Z',
    },
  },
  {
    key: 'SHIP-27',
    label: 'Billing migration',
    input: {
      issue: { key: 'SHIP-27', summary: 'Billing migration', status: 'In Progress', duedate: '2026-11-20', updated: '2026-11-24T00:00:00.000Z' },
      children: [
        { key: 'SHIP-28', summary: 'Migrate invoices', status: 'Done', issuetype: 'Story', assignee: null, labels: [], updated: '2026-11-24T00:00:00.000Z' },
        { key: 'SHIP-29', summary: 'Migrate subscriptions', status: 'Done', issuetype: 'Story', assignee: null, labels: [], updated: '2026-11-23T00:00:00.000Z' },
        { key: 'SHIP-30', summary: 'Migrate tax rules', status: 'Done', issuetype: 'Story', assignee: null, labels: [], updated: '2026-11-22T00:00:00.000Z' },
        { key: 'SHIP-31', summary: 'Migrate dunning flow', status: 'Done', issuetype: 'Story', assignee: null, labels: [], updated: '2026-11-21T00:00:00.000Z' },
        { key: 'SHIP-32', summary: 'Migrate refunds', status: 'Done', issuetype: 'Story', assignee: null, labels: [], updated: '2026-11-20T00:00:00.000Z' },
        { key: 'SHIP-33', summary: 'Migrate receipts', status: 'Done', issuetype: 'Story', assignee: null, labels: [], updated: '2026-11-20T00:00:00.000Z' },
        { key: 'SHIP-34', summary: 'Dual-run billing', status: 'In Progress', issuetype: 'Story', assignee: null, labels: [], updated: '2026-11-24T00:00:00.000Z' },
        { key: 'SHIP-35', summary: 'Cutover runbook', status: 'To Do', issuetype: 'Story', assignee: null, labels: [], updated: '2026-11-24T00:00:00.000Z' },
        { key: 'SHIP-36', summary: 'Rollback plan', status: 'To Do', issuetype: 'Story', assignee: null, labels: [], updated: '2026-11-24T00:00:00.000Z' },
        { key: 'SHIP-37', summary: 'Customer comms', status: 'To Do', issuetype: 'Story', assignee: null, labels: [], updated: '2026-11-24T00:00:00.000Z' },
        { key: 'SHIP-38', summary: 'Finance sign-off', status: 'To Do', issuetype: 'Story', assignee: null, labels: [], updated: '2026-11-24T00:00:00.000Z' },
        { key: 'SHIP-39', summary: 'Support macros', status: 'To Do', issuetype: 'Story', assignee: null, labels: [], updated: '2026-11-24T00:00:00.000Z' },
      ],
      blockers: [{ key: 'SHIP-40', summary: 'Payment provider sandbox down', status: 'In Progress', priority: 'Highest', url: null }],
      pullRequests: [{ id: 'pr-9', title: 'Dual-run billing', state: 'OPEN', approved: false, checksFailed: false, url: null }],
      pages: [],
      assigneeLoad: [{ accountId: 'a2', displayName: 'Budi', openCount: 6 }],
      comments: [{ createdAt: '2026-11-24T00:00:00.000Z' }],
      notes: ['Demo data — not your Jira.'],
      now: '2026-11-26T00:00:00.000Z',
    },
  },
];
