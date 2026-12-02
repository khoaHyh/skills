#!/usr/bin/env node

import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const RUBRIC = [
  {
    key: 'alignment',
    short: 'ALN',
    label: 'Alignment',
    weight: 1,
    values: { poor: 3, decent: 2, good: 1 },
  },
  {
    key: 'impact',
    short: 'IMP',
    label: 'Impact',
    weight: 2,
    values: { large: 3, medium: 2, small: 1 },
  },
  {
    key: 'verification',
    short: 'VER',
    label: 'Verification',
    weight: 2,
    values: { poor: 3, decent: 2, good: 1 },
  },
  {
    key: 'rollback',
    short: 'RBK',
    label: 'Rollback cost',
    weight: 1.5,
    values: { high: 3, medium: 2, low: 1 },
  },
  {
    key: 'errorDetection',
    short: 'ERR',
    label: 'Error detection',
    weight: 1,
    values: { poor: 3, decent: 2, good: 1, 'n/a': 1 },
  },
];

const VALUE_EMOJI = { 3: '⚠️', 2: '👀', 1: '✅' };
const TOTAL_WEIGHT = RUBRIC.reduce((sum, item) => sum + item.weight, 0);

const MAX_BODY_CHARS = 8000;
const MAX_FILES = 200;
const MAX_COMMITS = 50;
const MAX_REVIEWS = 50;
const MAX_ISSUES = 10;

const PR_JSON_FIELDS = [
  'number',
  'title',
  'url',
  'author',
  'state',
  'isDraft',
  'mergedAt',
  'createdAt',
  'baseRefName',
  'headRefName',
  'body',
  'labels',
  'additions',
  'deletions',
  'changedFiles',
  'files',
  'commits',
  'closingIssuesReferences',
  'statusCheckRollup',
  'reviews',
  'reviewDecision',
].join(',');

const SENSITIVE_PATTERNS = {
  auth: /(^|[\/._-])(auth|oauth|authn|authz|sso|saml|oidc|jwt|session|sessions|token|tokens|permission|permissions|rbac|acl|policy|policies|login|signin|signup|password|credential|credentials)([\/._-]|$)/i,
  payments: /(^|[\/._-])(payment|payments|billing|invoice|invoices|stripe|checkout|subscription|subscriptions|money|currency|ledger|payout|payouts|refund|refunds|pricing|charge|charges|tax)([\/._-]|$)/i,
  migrations: /(^|[\/._-])(migration|migrations|migrate|schema|schemas|prisma|drizzle|alembic|flyway|liquibase)([\/._-]|$)|\.sql$/i,
  secrets_config: /(^|\/)\.env(\.|$)|(^|[\/._-])(secret|secrets|vault|kms|keychain|keystore|config|configs|settings|feature-?flags?)([\/._-]|$)|\.(pem|key|crt|p12)$/i,
  infra_ci: /(^|\/)(\.github\/workflows\/|\.gitlab-ci\.ya?ml$|\.circleci\/|terraform\/|infra\/|helm\/|k8s\/|kubernetes\/|ansible\/|pulumi\/|deploy\/|docker-compose|dockerfile\b|containerfile\b|jenkinsfile\b|procfile\b)|\.tf$|\.tfvars$|\.hcl$/i,
  dependencies: /(^|\/)(package\.json|package-lock\.json|pnpm-lock\.yaml|yarn\.lock|bun\.lockb?|cargo\.toml|cargo\.lock|go\.mod|go\.sum|pyproject\.toml|poetry\.lock|uv\.lock|requirements[^\/]*\.txt|pipfile(\.lock)?|gemfile(\.lock)?|composer\.(json|lock)|pom\.xml|build\.gradle(\.kts)?|flake\.(nix|lock)|mix\.(exs|lock)|podfile(\.lock)?|package\.(swift|resolved))$/i,
};

const GENERATED_PATTERN =
  /(^|\/)(package-lock\.json|pnpm-lock\.yaml|yarn\.lock|bun\.lockb?|cargo\.lock|go\.sum|poetry\.lock|uv\.lock|pipfile\.lock|gemfile\.lock|composer\.lock|flake\.lock|mix\.lock|podfile\.lock|package\.resolved|__generated__\/|dist\/|build\/)|(\.min\.(js|css)|\.snap|\.generated\.[^\/]+|\.gen\.[^\/]+|\.pb\.go|_pb2\.py)$/i;
const TEST_PATTERN =
  /(^|\/)(__tests__|tests?|specs?|e2e|cypress|playwright)\/|\.(test|spec|e2e)\.[a-z0-9]+$|_test\.[a-z0-9]+$|(^|\/)test_[^\/]+\.py$/i;
const DOCS_PATTERN =
  /\.(mdx?|rst|adoc|txt)$|(^|\/)(docs?\/|readme|changelog|license|contributing|authors)(\.|\/|$)/i;
const UI_PATTERN = /\.(tsx|jsx|css|scss|sass|less|styl|vue|svelte|astro|html|svg|storyboard|xib)$/i;

const TEMPLATE_PATH = new URL('../templates/report.html', import.meta.url);
let cachedTemplate = null;

function getTemplate() {
  if (cachedTemplate === null) {
    cachedTemplate = readFileSync(TEMPLATE_PATH, 'utf8');
  }
  return cachedTemplate;
}

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

export function escapeHtml(value) {
  if (value === null || value === undefined) return '';
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export function sanitizeUrl(raw) {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.href;
    }
    return null;
  } catch {
    return null;
  }
}

export function gradeFromScore(score) {
  if (score >= 2.25) return 'high';
  if (score >= 1.5) return 'medium';
  return 'low';
}

export function scoreVerdicts(verdicts) {
  if (!isPlainObject(verdicts)) {
    throw new Error('verdicts must be an object');
  }
  let weightedSum = 0;
  const categories = [];
  for (const spec of RUBRIC) {
    const entry = verdicts[spec.key];
    if (!isPlainObject(entry)) {
      throw new Error(`Missing verdict for ${spec.key}`);
    }
    const rawVerdict = typeof entry.verdict === 'string' ? entry.verdict.trim().toLowerCase() : '';
    const value = spec.values[rawVerdict];
    if (value === undefined) {
      const allowed = Object.keys(spec.values).join('|');
      throw new Error(`Invalid verdict ${JSON.stringify(entry.verdict)} for ${spec.key} (expected ${allowed})`);
    }
    weightedSum += value * spec.weight;
    const gaps = Array.isArray(entry.gaps) ? entry.gaps.map((g) => String(g)) : [];
    categories.push({
      key: spec.key,
      short: spec.short,
      label: spec.label,
      verdict: rawVerdict,
      value,
      emoji: VALUE_EMOJI[value],
      gaps,
    });
  }
  const score = weightedSum / TOTAL_WEIGHT;
  return { score, grade: gradeFromScore(score), categories };
}

export function validateAssessment(assessment) {
  const errors = [];

  if (!isPlainObject(assessment)) {
    throw new Error('Invalid assessment JSON:\n- Root value must be a JSON object');
  }

  for (const field of ['title', 'repo', 'generatedAt']) {
    if (assessment[field] !== undefined && assessment[field] !== null && typeof assessment[field] !== 'string') {
      errors.push(`${field} must be a string`);
    }
  }

  if (assessment.notes !== undefined && assessment.notes !== null) {
    const validNotes =
      typeof assessment.notes === 'string' ||
      (Array.isArray(assessment.notes) && assessment.notes.every((n) => typeof n === 'string'));
    if (!validNotes) {
      errors.push('notes must be a string or an array of strings');
    }
  }

  if (!Array.isArray(assessment.prs) || assessment.prs.length === 0) {
    errors.push('prs must be a non-empty array');
  } else {
    assessment.prs.forEach((pr, index) => {
      const tag = Number.isInteger(pr?.number) ? `prs[${index}] (#${pr.number})` : `prs[${index}]`;
      if (!isPlainObject(pr)) {
        errors.push(`${tag}: must be an object`);
        return;
      }

      if (!Number.isInteger(pr.number) || pr.number <= 0) {
        errors.push(`${tag}: number must be a positive integer`);
      }

      if (typeof pr.summary !== 'string' || pr.summary.trim().length === 0) {
        errors.push(`${tag}: missing required non-empty string "summary"`);
      }

      for (const field of ['repo', 'url', 'title', 'why', 'architecture', 'impact']) {
        if (pr[field] !== undefined && pr[field] !== null && typeof pr[field] !== 'string') {
          errors.push(`${tag}: ${field} must be a string`);
        }
      }

      for (const field of ['tradeoffs', 'blastRadius', 'unknowns']) {
        if (pr[field] !== undefined && pr[field] !== null) {
          if (!Array.isArray(pr[field]) || !pr[field].every((item) => typeof item === 'string')) {
            errors.push(`${tag}: ${field} must be an array of strings`);
          }
        }
      }

      if (pr.options !== undefined && pr.options !== null) {
        if (!Array.isArray(pr.options)) {
          errors.push(`${tag}: options must be an array`);
        } else {
          pr.options.forEach((opt, j) => {
            if (!isPlainObject(opt) || typeof opt.option !== 'string' || !opt.option.trim()) {
              errors.push(`${tag}: options[${j}] must be an object with non-empty "option"`);
              return;
            }
            for (const key of ['verdict', 'whyNot', 'why-not', 'reason']) {
              if (opt[key] !== undefined && opt[key] !== null && typeof opt[key] !== 'string') {
                errors.push(`${tag}: options[${j}].${key} must be a string`);
              }
            }
          });
        }
      }

      if (pr.lookFirst !== undefined && pr.lookFirst !== null) {
        if (!Array.isArray(pr.lookFirst)) {
          errors.push(`${tag}: lookFirst must be an array`);
        } else {
          pr.lookFirst.forEach((item, j) => {
            if (!isPlainObject(item) || typeof item.what !== 'string' || !item.what.trim()) {
              errors.push(`${tag}: lookFirst[${j}] must be an object with non-empty "what"`);
              return;
            }
            if (item.ref !== undefined && item.ref !== null && typeof item.ref !== 'string') {
              errors.push(`${tag}: lookFirst[${j}].ref must be a string`);
            }
            if (item.why !== undefined && item.why !== null && typeof item.why !== 'string') {
              errors.push(`${tag}: lookFirst[${j}].why must be a string`);
            }
          });
        }
      }

      if (pr.sources !== undefined && pr.sources !== null) {
        if (!Array.isArray(pr.sources)) {
          errors.push(`${tag}: sources must be an array`);
        } else {
          pr.sources.forEach((src, j) => {
            if (!isPlainObject(src) || typeof src.label !== 'string' || typeof src.url !== 'string') {
              errors.push(`${tag}: sources[${j}] must be an object with string "label" and "url"`);
            }
          });
        }
      }

      if (!isPlainObject(pr.verdicts)) {
        errors.push(`${tag}: missing required object "verdicts"`);
      } else {
        for (const spec of RUBRIC) {
          const entry = pr.verdicts[spec.key];
          if (!isPlainObject(entry)) {
            errors.push(`${tag}: missing required verdicts.${spec.key}`);
            continue;
          }
          const rawVerdict = typeof entry.verdict === 'string' ? entry.verdict.trim().toLowerCase() : '';
          if (spec.values[rawVerdict] === undefined) {
            const allowed = Object.keys(spec.values).join('|');
            errors.push(
              `${tag}: invalid verdicts.${spec.key}.verdict (${JSON.stringify(entry.verdict)}; expected ${allowed})`,
            );
          }
          if (entry.gaps !== undefined && entry.gaps !== null) {
            if (!Array.isArray(entry.gaps) || !entry.gaps.every((g) => typeof g === 'string')) {
              errors.push(`${tag}: verdicts.${spec.key}.gaps must be an array of strings`);
            }
          }
        }
      }
    });
  }

  if (errors.length > 0) {
    throw new Error(`Invalid assessment JSON:\n- ${errors.join('\n- ')}`);
  }

  return assessment;
}

export function summarizeChecks(rollup = []) {
  const summary = { pass: 0, fail: 0, pending: 0, neutral: 0, total: 0, failedNames: [] };
  if (!Array.isArray(rollup)) return summary;

  for (const item of rollup) {
    if (!isPlainObject(item)) continue;
    summary.total += 1;
    const name = item.name || item.context || 'check';
    const conclusion = typeof item.conclusion === 'string' ? item.conclusion.toUpperCase() : '';
    const status = typeof item.status === 'string' ? item.status.toUpperCase() : '';
    const state = typeof item.state === 'string' ? item.state.toUpperCase() : '';

    if (conclusion) {
      if (conclusion === 'SUCCESS') {
        summary.pass += 1;
      } else if (conclusion === 'NEUTRAL' || conclusion === 'SKIPPED') {
        summary.neutral += 1;
      } else {
        summary.fail += 1;
        summary.failedNames.push(name);
      }
    } else if (state) {
      if (state === 'SUCCESS') {
        summary.pass += 1;
      } else if (state === 'FAILURE' || state === 'ERROR') {
        summary.fail += 1;
        summary.failedNames.push(name);
      } else {
        summary.pending += 1;
      }
    } else if (status && status !== 'COMPLETED') {
      summary.pending += 1;
    } else {
      summary.pending += 1;
    }
  }
  return summary;
}

export function classifySignals(files = [], statusCheckRollup = []) {
  const sensitiveAreas = {};
  const fileKinds = { docs: 0, tests: 0, ui: 0, source: 0, generated: 0 };

  for (const entry of Array.isArray(files) ? files : []) {
    const rawPath = typeof entry === 'string' ? entry : entry?.path;
    if (typeof rawPath !== 'string' || !rawPath) continue;
    const norm = rawPath.replaceAll('\\', '/');

    for (const [area, pattern] of Object.entries(SENSITIVE_PATTERNS)) {
      if (pattern.test(norm)) {
        if (!sensitiveAreas[area]) sensitiveAreas[area] = [];
        if (sensitiveAreas[area].length < 25) {
          sensitiveAreas[area].push(norm);
        }
      }
    }

    if (GENERATED_PATTERN.test(norm)) {
      fileKinds.generated += 1;
    } else if (TEST_PATTERN.test(norm)) {
      fileKinds.tests += 1;
    } else if (DOCS_PATTERN.test(norm)) {
      fileKinds.docs += 1;
    } else if (UI_PATTERN.test(norm)) {
      fileKinds.ui += 1;
    } else {
      fileKinds.source += 1;
    }
  }

  return {
    sensitiveAreas,
    fileKinds,
    checks: summarizeChecks(statusCheckRollup),
  };
}

function truncateText(text, maxChars = MAX_BODY_CHARS) {
  if (typeof text !== 'string') return { text: '', truncated: false };
  if (text.length <= maxChars) return { text, truncated: false };
  return { text: `${text.slice(0, maxChars)}\n… [truncated]`, truncated: true };
}

function runGh(args) {
  const result = spawnSync('gh', args, {
    encoding: 'utf8',
    shell: false,
    maxBuffer: 25 * 1024 * 1024,
  });
  if (result.error) {
    throw new Error(`Failed to execute gh: ${result.error.message}`);
  }
  if (result.status !== 0) {
    const detail = (result.stderr || result.stdout || '').trim();
    throw new Error(`gh ${args.slice(0, 3).join(' ')} failed (exit ${result.status}): ${detail}`);
  }
  return result.stdout;
}

function detectCurrentRepo() {
  const out = runGh(['repo', 'view', '--json', 'nameWithOwner', '-q', '.nameWithOwner']).trim();
  if (!/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(out)) {
    throw new Error('Could not determine repository from gh; pass --repo owner/name or full PR URLs');
  }
  return out;
}

export function parsePrRef(ref, defaultRepo = null) {
  const trimmed = String(ref || '').trim();
  const urlMatch = trimmed.match(/^https?:\/\/github\.com\/([A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+)\/pull\/(\d+)(?:[/?#].*)?$/i);
  if (urlMatch) {
    return { repo: urlMatch[1], number: Number(urlMatch[2]) };
  }
  const slugMatch = trimmed.match(/^([A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+)#(\d+)$/);
  if (slugMatch) {
    return { repo: slugMatch[1], number: Number(slugMatch[2]) };
  }
  const numMatch = trimmed.match(/^#?(\d+)$/);
  if (numMatch) {
    const num = Number(numMatch[1]);
    if (!Number.isInteger(num) || num <= 0) {
      throw new Error(`Invalid PR reference: ${ref}`);
    }
    if (!defaultRepo) {
      throw new Error(`PR #${num} requires --repo owner/name (or a full GitHub PR URL)`);
    }
    return { repo: defaultRepo, number: num };
  }
  throw new Error(`Invalid PR reference "${ref}": expected PR number, owner/repo#number, or GitHub PR URL`);
}

function extractIssueRepo(issueRef, fallbackRepo) {
  const owner = issueRef?.repository?.owner?.login;
  const name = issueRef?.repository?.name;
  if (owner && name) return `${owner}/${name}`;
  if (typeof issueRef?.url === 'string') {
    const match = issueRef.url.match(/^https?:\/\/github\.com\/([A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+)\/issues\/\d+/i);
    if (match) return match[1];
  }
  return fallbackRepo;
}

export function gatherFacts(prRefs, options = {}) {
  if (!Array.isArray(prRefs) || prRefs.length === 0) {
    throw new Error('gather requires at least one PR number or GitHub PR URL');
  }

  let defaultRepo = options.repo || null;
  if (defaultRepo && !/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(defaultRepo)) {
    throw new Error(`Invalid --repo "${defaultRepo}": expected owner/name`);
  }

  const needsDefaultRepo = prRefs.some((ref) => /^#?\d+$/.test(String(ref).trim()));
  if (needsDefaultRepo && !defaultRepo) {
    defaultRepo = detectCurrentRepo();
  }

  const targets = prRefs.map((ref) => parsePrRef(ref, defaultRepo));
  const prs = [];

  for (const target of targets) {
    const rawJson = runGh([
      'pr',
      'view',
      String(target.number),
      '--repo',
      target.repo,
      '--json',
      PR_JSON_FIELDS,
    ]);
    const pr = JSON.parse(rawJson);

    const rawFiles = Array.isArray(pr.files) ? pr.files : [];
    const signals = classifySignals(rawFiles, pr.statusCheckRollup);
    const bodyResult = truncateText(pr.body || '', MAX_BODY_CHARS);

    const files = rawFiles.slice(0, MAX_FILES).map((f) => ({
      path: f.path,
      additions: f.additions ?? 0,
      deletions: f.deletions ?? 0,
    }));

    const rawCommits = Array.isArray(pr.commits) ? pr.commits : [];
    const commits = rawCommits.slice(0, MAX_COMMITS).map((c) => ({
      oid: c.oid ? String(c.oid).slice(0, 12) : '',
      messageHeadline: c.messageHeadline || '',
      committedDate: c.committedDate || null,
    }));

    const rawReviews = Array.isArray(pr.reviews) ? pr.reviews : [];
    const reviews = rawReviews.slice(0, MAX_REVIEWS).map((r) => ({
      author: r.author?.login || '',
      state: r.state || '',
      submittedAt: r.submittedAt || null,
    }));

    const closingIssues = [];
    const seenIssues = new Set();
    const issueRefs = Array.isArray(pr.closingIssuesReferences) ? pr.closingIssuesReferences : [];
    for (const issueRef of issueRefs) {
      if (closingIssues.length >= MAX_ISSUES) break;
      const issueNum = issueRef?.number;
      if (!Number.isInteger(issueNum)) continue;
      const issueRepo = extractIssueRepo(issueRef, target.repo);
      const dedupeKey = `${issueRepo.toLowerCase()}#${issueNum}`;
      if (seenIssues.has(dedupeKey)) continue;
      seenIssues.add(dedupeKey);

      try {
        const issueRaw = runGh([
          'issue',
          'view',
          String(issueNum),
          '--repo',
          issueRepo,
          '--json',
          'number,title,body,url,state',
        ]);
        const issue = JSON.parse(issueRaw);
        const issueBody = truncateText(issue.body || '', MAX_BODY_CHARS);
        closingIssues.push({
          repo: issueRepo,
          number: issue.number,
          title: issue.title || '',
          url: issue.url || issueRef.url || '',
          state: issue.state || '',
          body: issueBody.text,
          bodyTruncated: issueBody.truncated,
        });
      } catch (err) {
        process.stderr.write(`Warning: could not fetch closing issue ${issueRepo}#${issueNum}: ${err.message}\n`);
        closingIssues.push({
          repo: issueRepo,
          number: issueNum,
          url: issueRef.url || '',
          error: err.message,
        });
      }
    }

    prs.push({
      repo: target.repo,
      number: pr.number,
      title: pr.title || '',
      url: pr.url || '',
      author: pr.author?.login || '',
      state: pr.state || '',
      isDraft: Boolean(pr.isDraft),
      mergedAt: pr.mergedAt || null,
      createdAt: pr.createdAt || null,
      baseRefName: pr.baseRefName || '',
      headRefName: pr.headRefName || '',
      body: bodyResult.text,
      bodyTruncated: bodyResult.truncated,
      labels: Array.isArray(pr.labels) ? pr.labels.map((l) => l.name).filter(Boolean) : [],
      additions: pr.additions ?? 0,
      deletions: pr.deletions ?? 0,
      changedFiles: pr.changedFiles ?? rawFiles.length,
      files,
      filesTruncated: rawFiles.length > MAX_FILES,
      commits,
      commitsTruncated: rawCommits.length > MAX_COMMITS,
      closingIssues,
      reviews,
      reviewDecision: pr.reviewDecision || null,
      signals,
    });
  }

  return {
    generatedAt: new Date().toISOString(),
    prs,
  };
}

function buildFactsLookup(facts) {
  const byRepoNum = new Map();
  const byNum = new Map();
  if (!isPlainObject(facts) || !Array.isArray(facts.prs)) {
    return { byRepoNum, byNum };
  }
  for (const fact of facts.prs) {
    if (!isPlainObject(fact) || !Number.isInteger(fact.number)) continue;
    if (typeof fact.repo === 'string' && fact.repo) {
      byRepoNum.set(`${fact.repo.toLowerCase()}#${fact.number}`, fact);
    }
    const existing = byNum.get(fact.number) || [];
    existing.push(fact);
    byNum.set(fact.number, existing);
  }
  return { byRepoNum, byNum };
}

function findMatchingFact(lookup, pr, batchRepo) {
  const repo = pr.repo || batchRepo;
  if (repo) {
    const exact = lookup.byRepoNum.get(`${repo.toLowerCase()}#${pr.number}`);
    if (exact) return exact;
  }
  const candidates = lookup.byNum.get(pr.number);
  if (candidates && candidates.length === 1) return candidates[0];
  return null;
}

function formatDateDisplay(raw) {
  if (!raw) return new Date().toISOString().slice(0, 10);
  const parsed = new Date(raw);
  if (!Number.isNaN(parsed.getTime()) && /^\d{4}-\d{2}-\d{2}/.test(String(raw))) {
    const iso = parsed.toISOString();
    return String(raw).length <= 10 ? iso.slice(0, 10) : `${iso.slice(0, 10)} ${iso.slice(11, 16)} UTC`;
  }
  return String(raw);
}

function hasDiffstat(item) {
  return (
    (typeof item.additions === 'number' && typeof item.deletions === 'number') ||
    typeof item.changedFiles === 'number'
  );
}

function renderDiffstat(item) {
  const hasLines = typeof item.additions === 'number' && typeof item.deletions === 'number';
  const hasFiles = typeof item.changedFiles === 'number';
  if (!hasLines && !hasFiles) return '<span class="diffstat">—</span>';

  const parts = [];
  if (hasLines) {
    parts.push(`<span class="diff-add">+${item.additions}</span> <span class="diff-del">−${item.deletions}</span>`);
  }
  if (hasFiles) {
    const label = item.changedFiles === 1 ? '1 file' : `${item.changedFiles} files`;
    parts.push(`<span class="diff-files">${label}</span>`);
  }
  return `<span class="diffstat">${parts.join('')}</span>`;
}

function renderStateBadges(item) {
  const badges = [];
  if (item.isDraft) {
    badges.push('<span class="badge badge-neutral">Draft</span>');
  }
  if (item.mergedAt || item.state === 'MERGED') {
    badges.push('<span class="badge badge-neutral">Merged</span>');
  } else if (item.state === 'CLOSED') {
    badges.push('<span class="badge badge-neutral">Closed</span>');
  }
  return badges.join('');
}

function renderChecksBadge(checks) {
  if (!checks || typeof checks.total !== 'number' || checks.total === 0) return '';
  if (checks.fail > 0) {
    return `<span class="badge badge-fail">✕ ${checks.fail} fail / ${checks.total} checks</span>`;
  }
  if (checks.pending > 0) {
    return `<span class="badge badge-pending">◷ ${checks.pending} pending / ${checks.total} checks</span>`;
  }
  return `<span class="badge badge-pass">✓ ${checks.pass}/${checks.total} checks</span>`;
}

function renderSignalsBar(signals) {
  if (!isPlainObject(signals)) return '';
  const areaNames = isPlainObject(signals.sensitiveAreas) ? Object.keys(signals.sensitiveAreas) : [];
  const kindEntries = isPlainObject(signals.fileKinds)
    ? Object.entries(signals.fileKinds).filter(([, count]) => count > 0)
    : [];

  if (areaNames.length === 0 && kindEntries.length === 0) return '';

  const chips = [];
  for (const area of areaNames) {
    const count = Array.isArray(signals.sensitiveAreas[area]) ? signals.sensitiveAreas[area].length : 0;
    const label = area.replaceAll('_', '/');
    chips.push(`<span class="signal-chip">${escapeHtml(label)}${count > 0 ? ` (${count})` : ''}</span>`);
  }
  for (const [kind, count] of kindEntries) {
    chips.push(`<span class="signal-chip">${escapeHtml(kind)}: ${count}</span>`);
  }
  return `<div class="signals-bar"><span>Signals (hints):</span>${chips.join('')}</div>`;
}

function renderVerdictDisplay(category) {
  const word = category.verdict === 'n/a' ? 'N/A' : category.verdict;
  return `${escapeHtml(word)} ${category.emoji}`;
}

function renderTriageRow(item) {
  const verdictCells = item.scored.categories
    .map((cat) => {
      const tip = `${cat.label}: ${cat.verdict === 'n/a' ? 'N/A' : cat.verdict}`;
      return `<span class="verdict-cell" title="${escapeHtml(tip)}" aria-label="${escapeHtml(tip)}">${cat.emoji}</span>`;
    })
    .join('');

  const stateBadges = renderStateBadges(item);
  const checkBadge = item.checks && item.checks.fail > 0 ? '<span class="badge badge-fail">CI fail</span>' : '';

  return `<tr class="risk-${item.scored.grade}">
  <td><span class="badge badge-${item.scored.grade}">${item.scored.grade}</span></td>
  <td class="col-verdicts"><div class="verdict-strip">${verdictCells}</div></td>
  <td>
    <div class="triage-pr-cell">
      <span class="pr-num">#${item.number}</span>
      <a class="triage-title" href="#${item.anchorId}">${escapeHtml(item.title)}</a>
      ${stateBadges}${checkBadge}
    </div>
  </td>
  <td class="col-size">${renderDiffstat(item)}</td>
</tr>`;
}

function renderLookFirst(lookFirst) {
  if (!Array.isArray(lookFirst) || lookFirst.length === 0) return '';
  const items = lookFirst
    .map((entry) => {
      const refHtml = entry.ref ? `<code class="ref-chip">${escapeHtml(entry.ref)}</code>` : '';
      const whyHtml = entry.why ? `<div class="look-why">${escapeHtml(entry.why)}</div>` : '';
      return `<li class="look-item">
        <div class="look-head"><span class="look-what">${escapeHtml(entry.what)}</span>${refHtml}</div>
        ${whyHtml}
      </li>`;
    })
    .join('');
  return `<div class="look-first">
    <h4 class="block-label">Look at first</h4>
    <ul class="look-list">${items}</ul>
  </div>`;
}

function renderVerdictsGrid(categories) {
  const boxes = categories
    .map((cat) => {
      const gapsHtml =
        cat.gaps.length > 0
          ? `<ul class="gap-list">${cat.gaps.map((g) => `<li>${escapeHtml(g)}</li>`).join('')}</ul>`
          : '<p class="no-gaps">No gaps noted.</p>';
      return `<div class="verdict-box v-${cat.value}">
        <div class="verdict-head">
          <span class="verdict-cat">${escapeHtml(cat.label)}</span>
          <span class="verdict-pill">${renderVerdictDisplay(cat)}</span>
        </div>
        ${gapsHtml}
      </div>`;
    })
    .join('');
  return `<div class="verdicts-grid">${boxes}</div>`;
}

function renderDeepDive(pr, grade) {
  const blocks = [];

  if (pr.why && pr.why.trim()) {
    blocks.push(`<div class="detail-block">
      <h4>Why</h4>
      <p>${escapeHtml(pr.why)}</p>
    </div>`);
  }

  if (pr.architecture && pr.architecture.trim()) {
    blocks.push(`<div class="detail-block">
      <h4>Architecture</h4>
      <p>${escapeHtml(pr.architecture)}</p>
    </div>`);
  }

  const hasTradeoffs = Array.isArray(pr.tradeoffs) && pr.tradeoffs.length > 0;
  const hasOptions = Array.isArray(pr.options) && pr.options.length > 0;
  if (hasTradeoffs || hasOptions) {
    const parts = [];
    if (hasTradeoffs) {
      parts.push(`<ul>${pr.tradeoffs.map((t) => `<li>${escapeHtml(t)}</li>`).join('')}</ul>`);
    }
    if (hasOptions) {
      const optItems = pr.options
        .map((opt) => {
          const detail = opt.verdict || opt.whyNot || opt['why-not'] || opt.reason || '';
          const detailHtml = detail ? ` — ${escapeHtml(detail)}` : '';
          return `<li><span class="option-name">${escapeHtml(opt.option)}</span>${detailHtml}</li>`;
        })
        .join('');
      parts.push(`<ul class="options-list">${optItems}</ul>`);
    }
    blocks.push(`<div class="detail-block">
      <h4>Trade-offs &amp; options considered</h4>
      ${parts.join('')}
    </div>`);
  }

  const hasImpact = typeof pr.impact === 'string' && pr.impact.trim().length > 0;
  const hasBlast = Array.isArray(pr.blastRadius) && pr.blastRadius.length > 0;
  if (hasImpact || hasBlast) {
    const parts = [];
    if (hasImpact) parts.push(`<p>${escapeHtml(pr.impact)}</p>`);
    if (hasBlast) {
      parts.push(`<ul>${pr.blastRadius.map((b) => `<li>${escapeHtml(b)}</li>`).join('')}</ul>`);
    }
    blocks.push(`<div class="detail-block">
      <h4>Impact &amp; blast radius</h4>
      ${parts.join('')}
    </div>`);
  }

  if (Array.isArray(pr.unknowns) && pr.unknowns.length > 0) {
    blocks.push(`<div class="detail-block full unknowns-box">
      <h4>Unknowns</h4>
      <ul>${pr.unknowns.map((u) => `<li>${escapeHtml(u)}</li>`).join('')}</ul>
    </div>`);
  }

  if (Array.isArray(pr.sources) && pr.sources.length > 0) {
    const srcItems = pr.sources
      .map((src) => {
        const safeHref = sanitizeUrl(src.url);
        const label = escapeHtml(src.label || safeHref || 'Source');
        if (safeHref) {
          return `<li><a href="${escapeHtml(safeHref)}" target="_blank" rel="noopener noreferrer">${label}</a></li>`;
        }
        return `<li><span>${label}</span></li>`;
      })
      .join('');
    blocks.push(`<div class="detail-block full">
      <h4>Sources</h4>
      <ul class="sources-list">${srcItems}</ul>
    </div>`);
  }

  if (blocks.length === 0) return '';

  const openAttr = grade === 'low' ? '' : ' open';
  return `<details class="deep-dive"${openAttr}>
    <summary>Design, blast radius &amp; evidence</summary>
    <div class="detail-grid">${blocks.join('')}</div>
  </details>`;
}

function renderPrCard(item) {
  const safePrUrl = sanitizeUrl(item.url);
  const titleHtml = safePrUrl
    ? `<a href="${escapeHtml(safePrUrl)}" target="_blank" rel="noopener noreferrer">${escapeHtml(item.title)}</a>`
    : `<span>${escapeHtml(item.title)}</span>`;

  const repoBadge = item.repo ? `<span class="badge badge-neutral">${escapeHtml(item.repo)}</span>` : '';
  const authorHtml = item.author ? `<span class="mono">@${escapeHtml(item.author)}</span>` : '';
  const checksHtml = renderChecksBadge(item.checks);
  const diffHtml = hasDiffstat(item) ? renderDiffstat(item) : '';

  const metaTop = [authorHtml, diffHtml].filter(Boolean).join(' · ');

  return `<article id="${item.anchorId}" class="pr-card risk-${item.scored.grade}">
  <header class="card-header">
    <div class="card-title-group">
      <div class="card-badges">
        <span class="badge badge-${item.scored.grade}">${item.scored.grade} risk</span>
        <span class="pr-num">#${item.number}</span>
        ${repoBadge}
        ${renderStateBadges(item)}
      </div>
      <h3 class="card-title">${titleHtml}</h3>
    </div>
    <div class="card-meta">
      ${metaTop ? `<div class="meta-row">${metaTop}</div>` : ''}
      ${checksHtml ? `<div class="meta-row">${checksHtml}</div>` : ''}
    </div>
  </header>
  ${renderSignalsBar(item.signals)}
  <div class="card-body">
    <p class="summary-text">${escapeHtml(item.pr.summary)}</p>
    ${renderLookFirst(item.pr.lookFirst)}
    ${renderVerdictsGrid(item.scored.categories)}
    ${renderDeepDive(item.pr, item.scored.grade)}
  </div>
  <div class="card-footer"><a href="#top">↑ Back to triage</a></div>
</article>`;
}

function fillTemplate(template, tokens) {
  return template.replace(/\{\{[A-Z_]+\}\}/g, (match) => (Object.hasOwn(tokens, match) ? tokens[match] : match));
}

export function renderReport(assessment, facts = null) {
  validateAssessment(assessment);
  const factsLookup = buildFactsLookup(facts);

  const enriched = assessment.prs.map((pr, index) => {
    const scored = scoreVerdicts(pr.verdicts);
    const fact = findMatchingFact(factsLookup, pr, assessment.repo);
    const factAuthor = typeof fact?.author === 'string' ? fact.author : fact?.author?.login;
    return {
      index,
      pr,
      scored,
      number: pr.number,
      repo: pr.repo || fact?.repo || assessment.repo || null,
      title: pr.title || fact?.title || `Pull Request #${pr.number}`,
      url: pr.url || fact?.url || null,
      author: factAuthor || pr.author || null,
      state: fact?.state || null,
      isDraft: Boolean(fact?.isDraft),
      mergedAt: fact?.mergedAt || null,
      additions: typeof fact?.additions === 'number' ? fact.additions : (typeof pr.additions === 'number' ? pr.additions : null),
      deletions: typeof fact?.deletions === 'number' ? fact.deletions : (typeof pr.deletions === 'number' ? pr.deletions : null),
      changedFiles:
        typeof fact?.changedFiles === 'number' ? fact.changedFiles : (typeof pr.changedFiles === 'number' ? pr.changedFiles : null),
      checks: fact?.signals?.checks || null,
      signals: fact?.signals || null,
      anchorId: `pr-${index + 1}-${pr.number}`,
    };
  });

  enriched.sort((a, b) => b.scored.score - a.scored.score || a.number - b.number || a.index - b.index);

  const counts = { high: 0, medium: 0, low: 0 };
  for (const item of enriched) {
    counts[item.scored.grade] += 1;
  }

  const batchTitle = assessment.title?.trim() || 'PR Merge Risk Review';
  const dateDisplay = formatDateDisplay(assessment.generatedAt || facts?.generatedAt);

  const metaParts = ['<span>Merge Risk Report</span>'];
  if (assessment.repo) {
    metaParts.push(`<span class="kicker-pill">${escapeHtml(assessment.repo)}</span>`);
  }
  metaParts.push(`<span>${escapeHtml(dateDisplay)}</span>`);
  metaParts.push(`<span>${enriched.length} ${enriched.length === 1 ? 'PR' : 'PRs'}</span>`);

  let notesHtml = '';
  if (typeof assessment.notes === 'string' && assessment.notes.trim()) {
    notesHtml = `<p class="batch-notes">${escapeHtml(assessment.notes)}</p>`;
  } else if (Array.isArray(assessment.notes) && assessment.notes.length > 0) {
    notesHtml = `<div class="batch-notes"><ul>${assessment.notes.map((n) => `<li>${escapeHtml(n)}</li>`).join('')}</ul></div>`;
  }

  const countersHtml = [
    `<span class="counter grade-high"><strong>${counts.high}</strong> High</span>`,
    `<span class="counter grade-medium"><strong>${counts.medium}</strong> Medium</span>`,
    `<span class="counter grade-low"><strong>${counts.low}</strong> Low</span>`,
  ].join('');

  return fillTemplate(getTemplate(), {
    '{{PAGE_TITLE}}': escapeHtml(batchTitle),
    '{{HEADER_META}}': metaParts.join(''),
    '{{BATCH_TITLE}}': escapeHtml(batchTitle),
    '{{BATCH_NOTES}}': notesHtml,
    '{{GRADE_COUNTERS}}': countersHtml,
    '{{TRIAGE_ROWS}}': enriched.map(renderTriageRow).join('\n'),
    '{{PR_CARDS}}': enriched.map(renderPrCard).join('\n'),
    '{{FOOTER_NOTE}}': `Generated ${escapeHtml(dateDisplay)} · Self-contained offline merge-risk report`,
  });
}

function parseFlags(args, valueFlags) {
  const positionals = [];
  const flags = {};
  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i];
    if (arg === '--help' || arg === '-h') {
      flags.help = true;
      continue;
    }
    if (arg.startsWith('--')) {
      const eqIdx = arg.indexOf('=');
      const name = eqIdx >= 0 ? arg.slice(2, eqIdx) : arg.slice(2);
      if (!valueFlags.includes(name)) {
        throw new Error(`Unknown option: --${name}`);
      }
      if (eqIdx >= 0) {
        flags[name] = arg.slice(eqIdx + 1);
      } else {
        if (i + 1 >= args.length) {
          throw new Error(`Option --${name} requires a value`);
        }
        flags[name] = args[i + 1];
        i += 1;
      }
      continue;
    }
    positionals.push(arg);
  }
  return { positionals, flags };
}

function writeOutput(content, outPath) {
  if (outPath) {
    const abs = resolve(outPath);
    mkdirSync(dirname(abs), { recursive: true });
    writeFileSync(abs, content, 'utf8');
    process.stderr.write(`Wrote ${abs}\n`);
  } else {
    process.stdout.write(content);
  }
}

function readJsonFile(filePath, label) {
  let raw;
  try {
    raw = readFileSync(filePath, 'utf8');
  } catch (err) {
    throw new Error(`Could not read ${label} file "${filePath}": ${err.message}`);
  }
  try {
    return JSON.parse(raw);
  } catch (err) {
    throw new Error(`Invalid JSON in ${label} file "${filePath}": ${err.message}`);
  }
}

const HELP_TEXT = `Usage:
  report.mjs gather <pr...> [--repo owner/name] [--out facts.json]
  report.mjs render <assessment.json> [--facts facts.json] [--out report.html]
  report.mjs --help

Subcommands:
  gather    Fetch read-only PR metadata, closing issues, checks, and heuristic
            file signals via gh into JSON (stdout or --out).
            <pr...> accepts PR numbers (requires --repo or current gh repo),
            owner/name#123, or full GitHub PR URLs.

  render    Validate an assessment JSON file, score and rank PRs high→low risk,
            merge optional --facts metadata, and output a self-contained HTML
            report (stdout or --out).
`;

export function runCli(argv) {
  if (!argv || argv.length === 0 || argv[0] === '--help' || argv[0] === '-h' || argv[0] === 'help') {
    process.stdout.write(HELP_TEXT);
    return 0;
  }

  const [subcommand, ...rest] = argv;
  if (subcommand === 'gather') {
    const { positionals, flags } = parseFlags(rest, ['repo', 'out']);
    if (flags.help) {
      process.stdout.write(HELP_TEXT);
      return 0;
    }
    const facts = gatherFacts(positionals, { repo: flags.repo });
    writeOutput(`${JSON.stringify(facts, null, 2)}\n`, flags.out);
    return 0;
  }

  if (subcommand === 'render') {
    const { positionals, flags } = parseFlags(rest, ['facts', 'out']);
    if (flags.help) {
      process.stdout.write(HELP_TEXT);
      return 0;
    }
    if (positionals.length !== 1) {
      throw new Error('render requires exactly one <assessment.json> path');
    }
    const assessment = readJsonFile(positionals[0], 'assessment');
    const facts = flags.facts ? readJsonFile(flags.facts, 'facts') : null;
    const html = renderReport(assessment, facts);
    writeOutput(html, flags.out);
    return 0;
  }

  throw new Error(`Unknown subcommand "${subcommand}". Run with --help for usage.`);
}

function isEntrypoint() {
  if (!process.argv[1]) return false;
  try {
    return realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url));
  } catch {
    return resolve(process.argv[1]) === fileURLToPath(import.meta.url);
  }
}

if (isEntrypoint()) {
  try {
    process.exitCode = runCli(process.argv.slice(2));
  } catch (err) {
    process.stderr.write(`Error: ${err.message}\n`);
    process.exitCode = 1;
  }
}
