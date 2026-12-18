# Compliance & Audit Drift Guard (Atlassian Forge)

**Codegeist 2026 — Apps for Specialized Industries**

A context-aware **Atlassian Forge** app that links **Jira** work items to **Confluence** Standard Operating Procedures (SOPs) and regulatory policies (HIPAA, SOC 2, ISO) to detect compliance drift *before* code ships or audits happen.

## The Problem
In regulated industries (Healthcare, FinTech, Manufacturing), approved policies and SOPs live in Confluence, while daily execution happens in Jira. When a team updates a feature, changes a workflow, or moves a ticket to review without checking the latest policy, silent **compliance drift** occurs—often caught only during expensive audits.

## Features
- **Jira Issue Panel (`jira:issuePanel`)** — Displays live risk level (`LOW` / `MEDIUM` / `HIGH`), matched regulated controls, checked Confluence SOPs, and drift flags directly inside the Jira ticket.
- **Automated Status-Change Trigger (`avi:jira:updated:issue`)** — Automatically evaluates tickets when moved to *In Review*, *Ready for Release*, or *Done* and posts a Compliance Drift Alert if high-risk drift is detected.
- **Rovo Agent & Actions (`rovo:agent`, `action`)** — A custom **Compliance Guard Agent** that inspects Jira + Confluence context (`get-compliance-context`) and posts audit-ready remediation checklists (`create-remediation-checklist`).
- **One-Click Audit Evidence** — Generates and posts an audit evidence summary directly to the Jira issue comments.

## Project Structure
```text
compliance-guard-forge/
├── manifest.yml
├── package.json
├── README.md
└── src/
    ├── index.js
    └── frontend/
        └── index.jsx
```

## Quick Start
1. Clone this repository and run `cd compliance-guard-forge`
2. Run `npm install`
3. Install the Forge CLI: `npm install -g @forge/cli`
4. Run `forge login` and `forge register`
5. Run `forge deploy`
6. Install on your Atlassian site: `forge install --product jira` and `forge install --product confluence`

## Bonus Prize Targets (Codegeist 2026)
- **Best Agents (Rovo/Assignable agents)** — Uses `rovo:agent` and reusable `action` modules.
- **Apps for Specialized Industries** — Built specifically for regulated Healthcare, FinTech, and Manufacturing workflows.
