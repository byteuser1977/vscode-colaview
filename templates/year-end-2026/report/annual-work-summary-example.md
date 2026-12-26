# 2026 Annual Work Summary

## Basic Information

| Item | Details |
|---|---|
| Name / Employee ID | Li Ming / 20260317 |
| Department / Role | R&D Center / Backend Engineer |
| Line manager | Wang Qiang |
| Summary period | 2026 (2026-01-01 to 2026-12-31) |
| Submitted on | Dec 26, 2026 |

## 1. Year in Brief

- **Keywords of the year**: Reliable delivery, Efficiency, Collaboration
- **One-sentence summary**: In 2026, all 6 core projects I owned were delivered on time, average core API response time dropped by 28%, production defects dropped by 28%, and overall goal attainment reached 108%.
- **Headline numbers**: All 4 annual goals met; 2 core modules refactored; 5 reusable templates published and reused 23 times by the team.

## 2. Goal Attainment

| # | Annual goal | Weight | Target | Actual | Attainment | Rating |
|---|---|---|---|---|---|---|
| 1 | On-time delivery of core projects | 35% | 6 projects, 100% on time | 6 / 6 delivered on time | 100% | Met |
| 2 | Core API performance | 25% | Average response time -25% | -28% (620ms → 446ms) | 112% | Exceeded |
| 3 | Production quality | 20% | Production defects -25% | -28% (25 → 18) | 112% | Exceeded |
| 4 | Team knowledge sharing | 20% | 4 templates, reused ≥ 20 times | 5 templates, reused 23 times | 115% | Exceeded |

> Overall attainment = weighted average: 100% × 35% + 112% × 25% + 112% × 20% + 115% × 20% ≈ 108%.

## 3. Key Work and Results

### 3.1 Core-link refactor cut average response time by 28%

- **Situation**: The order system's core path repeated calculations, pushing average response time above 620ms at peak and hurting checkout experience.
- **Action**: Mapped 12 call sites, split out 3 shared services, introduced caching and an async queue, and rolled out in 4 canary batches with a rollback plan.
- **Result**: Average core API response time fell from 620ms to 446ms (-28%); peak error rate dropped from 0.8% to 0.2%; the design was reused by 2 sibling teams.

### 3.2 Quality push cut production defects by 28%

- **Situation**: In H1 2026 there were 25 valid production defects, 3 of which affected core transactions.
- **Action**: Introduced a pre-QA self-check list and code-review checklist, added 68 automated regression cases, published a weekly quality report, and closed 9 recurring issues.
- **Result**: Production defects fell to 18 in H2 (-28% vs. H1); zero major incidents all year; regression testing time dropped from 4 hours to 1.5 hours.

### 3.3 Cross-team alignment unified data definitions across three departments

- **Situation**: Operations, product and engineering used inconsistent weekly-report definitions, costing about 6 hours of manual reconciliation per week.
- **Action**: Led alignment on 18 metric definitions, wrote a unified data-extraction script, and automated weekly-report generation.
- **Result**: Report preparation time dropped from 6 hours to 40 minutes; cross-team data discrepancies went to zero; the tool was adopted by 3 additional teams.

## 4. Gaps and Improvements

| Gap | Manifestation | Root cause | Improvement action | Due |
|---|---|---|---|---|
| Retrospectives stay at the symptom level | Analysis mostly describes results without verifying root causes | Relying on experience instead of data | Use a "symptom—root cause—verification" format with at least 1 data point | 2027-03-31 |
| Slow priority switching under parallel work | 3 projects ran in parallel in Q3; one slipped by 2 days | Scheduling was not driven by urgency and importance | Plan weekly with a priority matrix and keep 20% buffer for priority tasks | 2027-01-31 |
| Knowledge capture is late | Some projects ended without timely documentation | Wrap-up time was squeezed by new requests | Publish retrospective docs within 3 working days of project closure | 2027-03-31 |

## 5. Lessons Captured and Capability Growth

- **Lessons captured**: Published 5 documents including the Core-Link Refactor Playbook and Pre-QA Self-Check List, reused 23 times by the team.
- **Capability growth**: System design improved — now independently own module-level architecture; delivered 2 internal talks; first-pass code-review pass rate rose from 72% to 88%.

## 6. 2027 Work Plan

| # | 2027 goal | Key actions | Milestones | Acceptance criteria |
|---|---|---|---|---|
| 1 | Complete phase-2 order-link refactor | Split 2 core services; improve API performance by another 20% | Q1 design review, Q2 canary release | Average response time ≤ 320ms |
| 2 | Build a module-level quality dashboard | Visualize defect trends and regression coverage | Q1 launch, Q2 iteration | Regression coverage ≥ 85% |
| 3 | Grow system-design capability | Lead 1 cross-team project; deliver 2 tech talks | Q2 / Q4 | Project on time; talk rating ≥ 4.5 / 5 |

- **Support needed**: One opportunity to lead a cross-team project, plus 2 days per month for focused learning.

## 7. Closing

In 2026 I put "reliable delivery, efficiency and collaboration" into every project and every handoff. In 2027 I will keep letting data speak and results decide, aligning personal growth with team goals to deliver more stable systems and more effective support for the business.

## Appendix: Data Definitions and Evidence

| Metric | Definition | Source | Evidence |
|---|---|---|---|
| Average API response time | P50 from production APM, Jan–Dec 2026 | Monitoring platform | Attachment 1 |
| Production defects | Valid production defects, counted half-yearly, Jan–Dec 2026 | Defect tracking system | Attachment 2 |
| Overall goal attainment | Weighted average of goal attainment rates | Annual goal sheet | Attachment 3 |
