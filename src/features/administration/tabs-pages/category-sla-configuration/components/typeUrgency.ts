import type { SlaRuleRecord } from './slaRuleTypes';

/**
 * The "Urgent handling" part of a grievance type's form. It is stored as one SLA rule scoped to the type
 * (the service reads the rule once, when a case of that type is filed), so the form edits that rule.
 */
export interface UrgencyFormState {
  slaDays: string;
  allYear: boolean;
  startMonth: string;
  startDay: string;
  endMonth: string;
  endDay: string;
}

/** What the service needs for the rule; a null window field clears it (all year). */
export interface UrgencyInput {
  sla_days: number;
  start_month: number | null;
  start_day: number | null;
  end_month: number | null;
  end_day: number | null;
}

/** The result of the add / edit type form. `urgency` is null when the type has no urgent handling. */
export interface TypeFormResult {
  typeName: string;
  isSensitive: boolean;
  urgency: UrgencyInput | null;
}

export function emptyUrgency(defaultSlaDays: number | string = ''): UrgencyFormState {
  return {
    slaDays: String(defaultSlaDays),
    allYear: true,
    startMonth: '1',
    startDay: '1',
    endMonth: '12',
    endDay: '31',
  };
}

export function urgencyFromRule(rule: SlaRuleRecord): UrgencyFormState {
  const windowed = !!(rule.start_month && rule.start_day && rule.end_month && rule.end_day);
  return {
    slaDays: String(rule.sla_days),
    allYear: !windowed,
    startMonth: String(rule.start_month ?? 1),
    startDay: String(rule.start_day ?? 1),
    endMonth: String(rule.end_month ?? 12),
    endDay: String(rule.end_day ?? 31),
  };
}

export type UrgencyParse = { ok: true; value: UrgencyInput } | { ok: false; error: 'slaDays' | 'window' };

const isDay = (text: string) => /^\d{1,2}$/.test(text) && Number(text) >= 1 && Number(text) <= 31;

export function parseUrgency(state: UrgencyFormState): UrgencyParse {
  if (!/^[1-9]\d*$/.test(state.slaDays.trim())) return { ok: false, error: 'slaDays' };
  const base = { sla_days: Number(state.slaDays) };
  if (state.allYear) {
    return { ok: true, value: { ...base, start_month: null, start_day: null, end_month: null, end_day: null } };
  }
  if (!isDay(state.startDay) || !isDay(state.endDay)) return { ok: false, error: 'window' };
  return {
    ok: true,
    value: {
      ...base,
      start_month: Number(state.startMonth),
      start_day: Number(state.startDay),
      end_month: Number(state.endMonth),
      end_day: Number(state.endDay),
    },
  };
}

/**
 * The type's urgent rule among a category's rules: the narrower, urgent one scoped to this type. A rule that
 * gives the days of an escalation rung (it has a role level) never decides a case's SLA, so it is not one. A
 * type may have several rules through the API; the form manages the first and leaves the others as they are.
 */
export function urgentRuleOf(rules: SlaRuleRecord[], grievanceTypeId: string): SlaRuleRecord | undefined {
  return rules.find(
    (rule) => !rule.is_base && !rule.role_level && rule.is_urgent && rule.grievance_type === grievanceTypeId
  );
}
