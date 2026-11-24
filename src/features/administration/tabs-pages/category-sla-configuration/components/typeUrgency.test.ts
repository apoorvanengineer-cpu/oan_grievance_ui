import { describe, expect, it } from 'vitest';
import { emptyUrgency, parseUrgency, urgencyFromRule, urgentRuleOf } from './typeUrgency';
import type { SlaRuleRecord } from './slaRuleTypes';

const RULE: SlaRuleRecord = {
  name: 'R1',
  service_category: 'Irrigation and water',
  rule_label: null,
  is_base: false,
  role_level: null,
  grievance_type: 'C07-01',
  administrative_area: null,
  start_month: 10,
  start_day: 1,
  end_month: 4,
  end_day: 30,
  sla_days: 5,
  is_urgent: true,
  priority: 'Urgent',
};

describe('parseUrgency', () => {
  it('accepts an all-year rule and clears the window', () => {
    expect(parseUrgency({ ...emptyUrgency(7) })).toEqual({
      ok: true,
      value: { sla_days: 7, start_month: null, start_day: null, end_month: null, end_day: null },
    });
  });

  it('accepts a season, including one that wraps the year end', () => {
    const state = { ...emptyUrgency(5), allYear: false, startMonth: '10', startDay: '1', endMonth: '4', endDay: '30' };
    expect(parseUrgency(state)).toMatchObject({ ok: true, value: { start_month: 10, end_month: 4, end_day: 30 } });
  });

  it('refuses missing or non-positive SLA days', () => {
    expect(parseUrgency(emptyUrgency(''))).toEqual({ ok: false, error: 'slaDays' });
    expect(parseUrgency(emptyUrgency(0))).toEqual({ ok: false, error: 'slaDays' });
  });

  it('refuses a season day outside 1 to 31', () => {
    expect(parseUrgency({ ...emptyUrgency(5), allYear: false, startDay: '0' })).toEqual({ ok: false, error: 'window' });
    expect(parseUrgency({ ...emptyUrgency(5), allYear: false, endDay: '32' })).toEqual({ ok: false, error: 'window' });
  });
});

describe('urgencyFromRule / urgentRuleOf', () => {
  it('fills the form from a seasonal rule', () => {
    expect(urgencyFromRule(RULE)).toMatchObject({ slaDays: '5', allYear: false, startMonth: '10', endMonth: '4', endDay: '30' });
  });

  it('treats a rule with no window as all year', () => {
    const allYear = { ...RULE, start_month: null, start_day: null, end_month: null, end_day: null };
    expect(urgencyFromRule(allYear).allYear).toBe(true);
  });

  it('finds only the urgent rule scoped to the type', () => {
    const base = { ...RULE, name: 'B', is_base: true, grievance_type: null };
    const other = { ...RULE, name: 'O', grievance_type: 'C07-02' };
    const notUrgent = { ...RULE, name: 'N', is_urgent: false };
    expect(urgentRuleOf([base, other, notUrgent, RULE], 'C07-01')?.name).toBe('R1');
    expect(urgentRuleOf([base, other, notUrgent], 'C07-01')).toBeUndefined();
  });

  it('ignores a rule that gives the days of an escalation rung', () => {
    const rung = { ...RULE, name: 'L', role_level: 'nodal_officer' };
    expect(urgentRuleOf([rung], 'C07-01')).toBeUndefined();
    expect(urgentRuleOf([rung, RULE], 'C07-01')?.name).toBe('R1');
  });
});
