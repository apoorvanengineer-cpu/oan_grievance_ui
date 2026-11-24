import { fetchApi } from '@/lib/api';
import type {
  CreateSlaRulePayload,
  SlaRuleData,
  SlaRuleListData,
  UpdateSlaRulePayload,
} from '../components/slaRuleTypes';

const RULES_PAGE_SIZE = 100;

/** Corresponding REST endpoint: GET /api/v1/sla-rules */
export function fetchSlaRules(
  params: { service_category?: string } = {},
  options: { signal?: AbortSignal } = {}
): Promise<SlaRuleListData> {
  const search = new URLSearchParams({ page_size: String(RULES_PAGE_SIZE) });
  if (params.service_category) search.set('service_category', params.service_category);
  return fetchApi<SlaRuleListData>(`/api/v1/sla-rules?${search.toString()}`, {
    method: 'GET',
    signal: options.signal,
  });
}

/** Corresponding REST endpoint: POST /api/v1/sla-rules */
export function createSlaRule(payload: CreateSlaRulePayload): Promise<SlaRuleData> {
  return fetchApi<SlaRuleData>('/api/v1/sla-rules', { method: 'POST', body: JSON.stringify(payload) });
}

/** Corresponding REST endpoint: PATCH /api/v1/sla-rules/:rule (a null window field clears it; all four null is all year) */
export function updateSlaRule(ruleId: string, payload: UpdateSlaRulePayload): Promise<SlaRuleData> {
  return fetchApi<SlaRuleData>(`/api/v1/sla-rules/${encodeURIComponent(ruleId)}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

/** Corresponding REST endpoint: DELETE /api/v1/sla-rules/:rule (the base rule can't be deleted) */
export function deleteSlaRule(ruleId: string): Promise<unknown> {
  return fetchApi<unknown>(`/api/v1/sla-rules/${encodeURIComponent(ruleId)}`, { method: 'DELETE' });
}
