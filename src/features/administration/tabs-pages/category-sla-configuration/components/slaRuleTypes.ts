/**
 * SLA rules (STG-514): a category's SLA days, urgency and priority by sub-type, area and season.
 * Mirrors docs/sensitive-urgent-handling.md in oan_grievance_service. The category's base rule names
 * no type, area or window and is edited through the SLA days field; the rest are narrower rules. A
 * grievance type's "Urgent handling" is one narrower rule scoped to that type.
 */

export interface SlaRuleRecord {
  name: string;
  service_category: string;
  rule_label: string | null;
  /** The category-wide rule: it cannot be deleted or narrowed. */
  is_base: boolean;
  /** Set on a rule that gives the days of one escalation rung. Such a rule never decides a case's SLA. */
  role_level: string | null;
  grievance_type: string | null;
  administrative_area: string | null;
  /** A recurring window (same every year); all four are set, or none (all year). */
  start_month: number | null;
  start_day: number | null;
  end_month: number | null;
  end_day: number | null;
  sla_days: number;
  is_urgent: boolean;
  /** Read only: Urgent for an urgent rule, null for any other. The service refuses it in a request. */
  priority: 'Urgent' | null;
}

export interface SlaRuleListData {
  rules: SlaRuleRecord[];
}

export interface SlaRuleData {
  rule: SlaRuleRecord;
}

export interface CreateSlaRulePayload {
  service_category: string;
  rule_label?: string;
  grievance_type?: string;
  start_month?: number;
  start_day?: number;
  end_month?: number;
  end_day?: number;
  sla_days: number;
  is_urgent?: boolean;
}

/** Partial; a null window field clears it. `is_urgent` cannot be cleared; priority follows it and is not sent. */
export type UpdateSlaRulePayload = Partial<{
  rule_label: string | null;
  grievance_type: string | null;
  start_month: number | null;
  start_day: number | null;
  end_month: number | null;
  end_day: number | null;
  sla_days: number;
  is_urgent: boolean;
}>;
