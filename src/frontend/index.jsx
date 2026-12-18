import React, { useEffect, useState } from 'react';
import ForgeReconciler, {
  Text,
  Heading,
  Stack,
  Inline,
  Lozenge,
  SectionMessage,
  Button,
  Spinner,
  Box
} from '@forge/react';
import { invoke } from '@forge/bridge';

const App = () => {
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [posting, setPosting] = useState(false);
  const [postedMsg, setPostedMsg] = useState('');

  useEffect(() => {
    invoke('getComplianceReport')
      .then((data) => {
        setReport(data);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  const handlePostEvidence = async () => {
    setPosting(true);
    const res = await invoke('postAuditEvidence');
    setPosting(false);
    setPostedMsg(res.success ? 'Audit evidence posted to issue comments.' : 'Failed to post evidence.');
  };

  if (loading) return <Spinner size="medium" />;
  if (!report) return <Text>Unable to load compliance context.</Text>;

  const riskAppearance =
    report.riskLevel === 'HIGH' ? 'removed' : report.riskLevel === 'MEDIUM' ? 'moved' : 'success';

  return (
    <Stack space="space.200">
      <Inline space="space.100" alignBlock="center">
        <Heading as="h3">Audit Drift Status:</Heading>
        <Lozenge appearance={riskAppearance}>{report.riskLevel} RISK</Lozenge>
      </Inline>

      {report.driftFlags.length > 0 ? (
        <SectionMessage title="Compliance Drift Detected" appearance="warning">
          {report.driftFlags.map((flag, i) => (
            <Text key={i}>• {flag}</Text>
          ))}
        </SectionMessage>
      ) : (
        <SectionMessage title="Aligned with SOPs" appearance="confirmation">
          <Text>No policy drift detected for this issue.</Text>
        </SectionMessage>
      )}

      <Box>
        <Heading as="h4">Matched Regulated Controls</Heading>
        <Text>
          {report.matchedRules.length > 0 ? report.matchedRules.join(', ') : 'None detected'}
        </Text>
      </Box>

      <Box>
        <Heading as="h4">Confluence SOPs Checked ({report.policies.length})</Heading>
        {report.policies.length > 0 ? (
          report.policies.map((p) => (
            <Text key={p.id}>• {p.title} (v{p.version})</Text>
          ))
        ) : (
          <Text>No Confluence pages titled "SOP", "Policy", or "Compliance" found.</Text>
        )}
      </Box>

      <Inline space="space.150" alignBlock="center">
        <Button appearance="primary" onClick={handlePostEvidence} isDisabled={posting}>
          {posting ? 'Posting...' : 'Post Audit Evidence Summary'}
        </Button>
        {postedMsg && <Text>{postedMsg}</Text>}
      </Inline>
    </Stack>
  );
};

ForgeReconciler.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
