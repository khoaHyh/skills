import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import {
  classifySignals,
  gradeFromScore,
  parsePrRef,
  renderReport,
  scoreVerdicts,
  summarizeChecks,
  validateAssessment,
} from './report.mjs';

function makeVerdicts(overrides = {}) {
  return {
    alignment: { verdict: 'good', gaps: [] },
    impact: { verdict: 'small', gaps: [] },
    verification: { verdict: 'good', gaps: [] },
    rollback: { verdict: 'low', gaps: [] },
    errorDetection: { verdict: 'good', gaps: [] },
    ...overrides,
  };
}

function makePr(number, verdicts, extra = {}) {
  return {
    number,
    title: `PR #${number}`,
    summary: `Summary for PR #${number}.`,
    verdicts,
    ...extra,
  };
}

describe('scoring and grade boundaries', () => {
  it('scores all low-concern verdicts as 1.0 (low), including errorDetection N/A', () => {
    const res = scoreVerdicts(makeVerdicts({ errorDetection: { verdict: 'N/A', gaps: [] } }));
    assert.equal(res.score, 1);
    assert.equal(res.grade, 'low');
    const errCat = res.categories.find((c) => c.key === 'errorDetection');
    assert.equal(errCat.value, 1);
    assert.equal(errCat.emoji, '✅');
  });

  it('enforces exact numeric thresholds at 1.5 (medium) and 2.25 (high)', () => {
    assert.equal(gradeFromScore(1.0), 'low');
    assert.equal(gradeFromScore(1.4999), 'low');
    assert.equal(gradeFromScore(1.5), 'medium');
    assert.equal(gradeFromScore(2.2499), 'medium');
    assert.equal(gradeFromScore(2.25), 'high');
    assert.equal(gradeFromScore(3.0), 'high');
  });

  it('straddles low/medium and medium/high thresholds with rubric weights', () => {
    // 11 / 7.5 = 1.4666... -> low
    const justUnderMedium = scoreVerdicts(
      makeVerdicts({
        impact: { verdict: 'medium', gaps: [] },
        rollback: { verdict: 'medium', gaps: [] },
      }),
    );
    assert.equal(justUnderMedium.score, 11 / 7.5);
    assert.equal(justUnderMedium.grade, 'low');

    // 11.5 / 7.5 = 1.5333... -> medium
    const justOverMedium = scoreVerdicts(
      makeVerdicts({
        impact: { verdict: 'large', gaps: [] },
      }),
    );
    assert.equal(justOverMedium.score, 11.5 / 7.5);
    assert.equal(justOverMedium.grade, 'medium');

    // 16.5 / 7.5 = 2.2 -> medium
    const justUnderHigh = scoreVerdicts(
      makeVerdicts({
        impact: { verdict: 'large', gaps: [] },
        verification: { verdict: 'decent', gaps: [] },
        rollback: { verdict: 'high', gaps: [] },
      }),
    );
    assert.equal(justUnderHigh.score, 16.5 / 7.5);
    assert.equal(justUnderHigh.grade, 'medium');

    // 17 / 7.5 = 2.2666... -> high
    const justOverHigh = scoreVerdicts(
      makeVerdicts({
        impact: { verdict: 'large', gaps: [] },
        verification: { verdict: 'poor', gaps: [] },
        rollback: { verdict: 'medium', gaps: [] },
      }),
    );
    assert.equal(justOverHigh.score, 17 / 7.5);
    assert.equal(justOverHigh.grade, 'high');
  });
});

describe('ranking and rendering', () => {
  it('ranks PRs high to low in both the triage strip and detail cards without printing numeric scores', () => {
    const lowPr = makePr(10, makeVerdicts(), { title: 'Low Risk PR' });
    const medPr = makePr(
      20,
      makeVerdicts({
        impact: { verdict: 'medium', gaps: ['Touches shared endpoint'] },
        verification: { verdict: 'decent', gaps: [] },
      }),
      { title: 'Medium Risk PR' },
    );
    const highPr = makePr(
      30,
      makeVerdicts({
        alignment: { verdict: 'poor', gaps: [] },
        impact: { verdict: 'large', gaps: [] },
        verification: { verdict: 'poor', gaps: [] },
        rollback: { verdict: 'high', gaps: [] },
        errorDetection: { verdict: 'poor', gaps: [] },
      }),
      { title: 'High Risk PR' },
    );

    const html = renderReport({
      title: 'Batch Check',
      prs: [lowPr, medPr, highPr],
    });

    const triageStart = html.indexOf('<table class="triage">');
    const cardsStart = html.indexOf('<section class="cards"');
    assert.ok(triageStart > 0 && cardsStart > triageStart);

    const triageSlice = html.slice(triageStart, cardsStart);
    assert.ok(triageSlice.indexOf('High Risk PR') < triageSlice.indexOf('Medium Risk PR'));
    assert.ok(triageSlice.indexOf('Medium Risk PR') < triageSlice.indexOf('Low Risk PR'));

    const cardsSlice = html.slice(cardsStart);
    assert.ok(cardsSlice.indexOf('High Risk PR') < cardsSlice.indexOf('Medium Risk PR'));
    assert.ok(cardsSlice.indexOf('Medium Risk PR') < cardsSlice.indexOf('Low Risk PR'));

    // Internal numeric scores (e.g. 1.53, 1.46, 3.00) must not be printed
    assert.doesNotMatch(html, /data-score|risk score:\s*\d/i);
  });

  it('escapes untrusted HTML and drops javascript: URLs while preserving https URLs', () => {
    const html = renderReport({
      title: 'Batch <img src=x onerror=alert(1)>',
      prs: [
        makePr(7, makeVerdicts(), {
          title: '<script>alert("xss")</script> {{PR_CARDS}} $&',
          url: 'javascript:alert(1)',
          summary: 'Summary with <b>tags</b> & "quotes".',
          sources: [
            { label: 'Malicious Link', url: 'javascript:void(0)' },
            { label: 'Data URI', url: 'data:text/html,<script>alert(1)</script>' },
            { label: 'Safe PR Link', url: 'https://example.com/org/repo/pull/7?w=1&foo=bar' },
          ],
        }),
      ],
    });

    assert.ok(html.includes("default-src 'none'; style-src 'unsafe-inline'; img-src data:"));
    assert.ok(!html.includes('<script'));
    assert.ok(html.includes('&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt; {{PR_CARDS}} $&amp;'));
    assert.ok(!html.toLowerCase().includes('javascript:'));
    assert.ok(!html.toLowerCase().includes('data:text/html'));
    assert.ok(html.includes('href="https://example.com/org/repo/pull/7?w=1&amp;foo=bar"'));
  });

  it('merges facts metadata (author, diffstat, checks, state, signals) into rendered cards', () => {
    const assessment = {
      repo: 'acme/app',
      prs: [makePr(42, makeVerdicts({ impact: { verdict: 'large', gaps: ['Auth touch'] } }))],
    };
    const facts = {
      generatedAt: '2026-01-15T12:00:00Z',
      prs: [
        {
          repo: 'acme/app',
          number: 42,
          title: 'Tighten token verification',
          url: 'https://github.com/acme/app/pull/42',
          author: 'alex',
          state: 'OPEN',
          isDraft: true,
          additions: 84,
          deletions: 19,
          changedFiles: 4,
          signals: {
            sensitiveAreas: { auth: ['src/auth/verify.ts'] },
            fileKinds: { docs: 0, tests: 1, ui: 0, source: 3, generated: 0 },
            checks: { pass: 5, fail: 1, pending: 0, neutral: 0, total: 6, failedNames: ['e2e'] },
          },
        },
      ],
    };

    const html = renderReport(assessment, facts);
    assert.ok(html.includes('@alex'));
    assert.ok(html.includes('+84'));
    assert.ok(html.includes('−19'));
    assert.ok(html.includes('4 files'));
    assert.ok(html.includes('Draft'));
    assert.ok(html.includes('1 fail / 6 checks'));
    assert.ok(html.includes('auth (1)'));
  });

  it('renders the example fixture into valid HTML ranked high to low', () => {
    const fixtureUrl = new URL('../examples/assessment.json', import.meta.url);
    const assessment = JSON.parse(readFileSync(fixtureUrl, 'utf8'));
    const html = renderReport(assessment);

    assert.ok(html.startsWith('<!doctype html>'));
    assert.ok(html.trimEnd().endsWith('</html>'));
    const cardsSlice = html.slice(html.indexOf('<section class="cards"'));
    assert.ok(cardsSlice.indexOf('#118') < cardsSlice.indexOf('#112'));
    assert.ok(cardsSlice.indexOf('#112') < cardsSlice.indexOf('#104'));
  });
});

describe('assessment validation', () => {
  it('fails loudly when verdicts object or individual verdict categories are missing', () => {
    assert.throws(
      () => validateAssessment({ prs: [{ number: 1, summary: 'Hi' }] }),
      (err) => err instanceof Error && /verdicts/i.test(err.message),
    );

    const missingRollback = makeVerdicts();
    delete missingRollback.rollback;
    assert.throws(
      () => validateAssessment({ prs: [makePr(9, missingRollback)] }),
      (err) => err instanceof Error && /verdicts\.rollback/.test(err.message),
    );
  });

  it('fails loudly on invalid verdict words and empty prs', () => {
    assert.throws(
      () =>
        validateAssessment({
          prs: [makePr(5, makeVerdicts({ impact: { verdict: 'huge', gaps: [] } }))],
        }),
      (err) => err instanceof Error && /verdicts\.impact\.verdict/.test(err.message) && /large\|medium\|small/.test(err.message),
    );

    assert.throws(
      () => validateAssessment({ prs: [] }),
      (err) => err instanceof Error && /prs must be a non-empty array/.test(err.message),
    );
  });
});

describe('signals classification and helpers', () => {
  it('classifies sensitive areas and file-kind mix without false positives', () => {
    const files = [
      { path: 'src/auth/session.ts' },
      { path: 'src/billing/stripe-webhook.ts' },
      { path: 'db/migrations/001_init.sql' },
      { path: '.env.production' },
      { path: '.github/workflows/ci.yml' },
      { path: 'infra/main.tf' },
      { path: 'Dockerfile' },
      { path: 'package.json' },
      { path: 'package-lock.json' },
      { path: 'README.md' },
      { path: 'src/components/Card.tsx' },
      { path: 'src/styles/theme.css' },
      { path: 'src/App.vue' },
      { path: 'src/Panel.svelte' },
      { path: 'src/components/Card.test.tsx' },
      { path: 'src/author.ts' },
    ];

    const signals = classifySignals(files, [
      { name: 'unit', status: 'COMPLETED', conclusion: 'SUCCESS' },
      { name: 'lint', status: 'COMPLETED', conclusion: 'FAILURE' },
      { name: 'build', status: 'IN_PROGRESS', conclusion: null },
      { context: 'deploy-preview', state: 'SUCCESS' },
      { context: 'security-scan', state: 'PENDING' },
    ]);

    assert.deepEqual(signals.sensitiveAreas.auth, ['src/auth/session.ts']);
    assert.deepEqual(signals.sensitiveAreas.payments, ['src/billing/stripe-webhook.ts']);
    assert.deepEqual(signals.sensitiveAreas.migrations, ['db/migrations/001_init.sql']);
    assert.deepEqual(signals.sensitiveAreas.secrets_config, ['.env.production']);
    assert.deepEqual(signals.sensitiveAreas.infra_ci, ['.github/workflows/ci.yml', 'infra/main.tf', 'Dockerfile']);
    assert.deepEqual(signals.sensitiveAreas.dependencies, ['package.json', 'package-lock.json']);

    assert.deepEqual(signals.fileKinds, {
      docs: 1,
      tests: 1,
      ui: 4,
      source: 9,
      generated: 1,
    });

    assert.deepEqual(signals.checks, {
      pass: 2,
      fail: 1,
      pending: 2,
      neutral: 0,
      total: 5,
      failedNames: ['lint'],
    });
  });

  it('summarizes check rollups and parses PR references', () => {
    const checks = summarizeChecks([
      { name: 'skip-me', status: 'COMPLETED', conclusion: 'SKIPPED' },
      { context: 'ext', state: 'ERROR' },
    ]);
    assert.equal(checks.neutral, 1);
    assert.equal(checks.fail, 1);
    assert.deepEqual(checks.failedNames, ['ext']);

    assert.deepEqual(parsePrRef('https://github.com/acme/repo/pull/42/files'), { repo: 'acme/repo', number: 42 });
    assert.deepEqual(parsePrRef('acme/repo#42'), { repo: 'acme/repo', number: 42 });
    assert.deepEqual(parsePrRef('42', 'acme/repo'), { repo: 'acme/repo', number: 42 });
    assert.throws(() => parsePrRef('42'), /--repo/);
  });
});
