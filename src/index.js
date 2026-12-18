import Resolver from '@forge/resolver';
import api, { route } from '@forge/api';

const resolver = new Resolver();

const REGULATED_KEYWORDS = [
  'hipaa', 'phi', 'pii', 'soc 2', 'iso', 'encryption',
  'audit', 'auth', 'payment', 'consent', 'retention', 'access control'
];

const GATE_STATUSES = ['in review', 'ready for release', 'done'];

async function analyzeComplianceContext(issueKey) {
  const issueRes = await api.asApp().requestJira(
    route`/rest/api/3/issue/${issueKey}?fields=summary,description,status,labels,priority,issuelinks`
  );
  if (!issueRes.ok) {
    throw new Error(`Failed to fetch Jira issue ${issueKey}: ${issueRes.status}`);
  }
  const issue = await issueRes.json();

  const summary = issue.fields.summary || '';
  const status = issue.fields.status?.name || 'Unknown';
  const labels = issue.fields.labels || [];
  const descriptionText = JSON.stringify(issue.fields.description || '').toLowerCase();
  const combinedText = `${summary} ${labels.join(' ')} ${descriptionText}`.toLowerCase();

  const matchedRules = REGULATED_KEYWORDS.filter((kw) => combinedText.includes(kw));

  const cql = 'type = "page" AND (title ~ "SOP" OR title ~ "Policy" OR title ~ "Compliance")';
  const confRes = await api.asApp().requestConfluence(
    route`/wiki/rest/api/content/search?cql=${cql}&limit=5&expand=body.storage,version`
  );

  let policies = [];
  if (confRes.ok) {
    const confData = await confRes.json();
    policies = (confData.results || []).map((page) => ({
      id: page.id,
      title: page.title,
      version: page.version?.number || 1,
      url: page._links?.webui ? `/wiki${page._links.webui}` : ''
    }));
  }

  const hasApprovalLabel = labels.some((l) =>
    ['compliance-approved', 'audit-verified', 'sop-checked'].includes(l.toLowerCase())
  );
  const inGateStatus = GATE_STATUSES.includes(status.toLowerCase());

  let riskLevel = 'LOW';
  const driftFlags = [];

  if (matchedRules.length > 0 && policies.length === 0) {
    riskLevel = 'HIGH';
    driftFlags.push('Regulated keywords detected, but no Confluence SOP/Policy pages were found.');
  }
  if (matchedRules.length > 0 && inGateStatus && !hasApprovalLabel) {
    riskLevel = 'HIGH';
    driftFlags.push(`Ticket is in "${status}" without a "compliance-approved" or "audit-verified" label.`);
  }
  if (matchedRules.length > 0 && !inGateStatus && !hasApprovalLabel) {
    riskLevel = 'MEDIUM';
    driftFlags.push('Regulated scope detected. Ensure SOP verification before moving to Review.');
  }

  return {
    issueKey,
    summary,
    status,
    riskLevel,
    matchedRules,
    policies,
    driftFlags,
    hasApprovalLabel
  };
}

async function postJiraComment(issueKey, heading, bodyText) {
  const payload = {
    body: {
      type: 'doc',
      version: 1,
      content: [
        {
          type: 'heading',
          attrs: { level: 3 },
          content: [{ type: 'text', text: heading }]
        },
        {
          type: 'paragraph',
          content: [{ type: 'text', text: bodyText }]
        }
      ]
    }
  };

  const res = await api.asApp().requestJira(
    route`/rest/api/3/issue/${issueKey}/comment`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    }
  );
  return res.ok;
}

resolver.define('getComplianceReport', async ({ context }) => {
  const issueKey = context.extension.issue.key;
  return await analyzeComplianceContext(issueKey);
});

resolver.define('postAuditEvidence', async ({ context }) => {
  const issueKey = context.extension.issue.key;
  const report = await analyzeComplianceContext(issueKey);
  const policyList = report.policies.map((p) => `${p.title} (v${p.version})`).join(', ') || 'None found';
  const flags = report.driftFlags.length > 0 ? report.driftFlags.join(' | ') : 'No drift detected.';

  const text = `Risk Level: ${report.riskLevel} | Status: ${report.status} | Matched Controls: ${report.matchedRules.join(', ') || 'None'} | Checked SOPs: ${policyList} | Findings: ${flags}`;
  const ok = await postJiraComment(issueKey, 'Compliance Guard — Audit Evidence Summary', text);
  return { success: ok };
});

export const handler = resolver.getDefinitions();

export async function onIssueUpdated(event) {
  const issueKey = event.issue?.key;
  if (!issueKey) return;

  const statusChange = event.changelog?.items?.find((item) => item.field === 'status');
  if (!statusChange) return;

  const newStatus = (statusChange.toString || '').toLowerCase();
  if (!GATE_STATUSES.includes(newStatus)) return;

  const report = await analyzeComplianceContext(issueKey);
  if (report.riskLevel === 'HIGH') {
    await postJiraComment(
      issueKey,
      '⚠️ Compliance Drift Alert',
      `Automated check flagged HIGH risk when moving to "${report.status}": ${report.driftFlags.join(' ')}`
    );
  }
}

export async function rovoGetComplianceContext(payload) {
  const { issueKey } = payload;
  return await analyzeComplianceContext(issueKey);
}

export async function rovoCreateChecklist(payload) {
  const { issueKey, findings } = payload;
  const ok = await postJiraComment(
    issueKey,
    '🛡️ Rovo Compliance Guard — Remediation Checklist',
    findings
  );
  return {
    success: ok,
    message: ok
      ? `Remediation checklist posted to ${issueKey}.`
      : `Failed to post checklist to ${issueKey}.`
  };
}
