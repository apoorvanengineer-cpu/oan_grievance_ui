// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import en from '../../../../../../messages/en.json';
import { isSeasonalCategoryRule, SeasonalRules } from './SeasonalRules';
import type { SlaRuleRecord } from './slaRuleTypes';

const BASE: SlaRuleRecord = {
  name: 'C07-BASE', service_category: 'Irrigation and water', rule_label: null, is_base: true, role_level: null,
  grievance_type: null, administrative_area: null, start_month: null, start_day: null, end_month: null, end_day: null,
  sla_days: 17, is_urgent: false, priority: null,
};
const SEASON: SlaRuleRecord = {
  ...BASE, name: 'C07-R1', rule_label: 'Dry season', is_base: false,
  start_month: 10, start_day: 1, end_month: 4, end_day: 30, sla_days: 12, is_urgent: true, priority: 'Urgent',
};
const TYPE_RULE: SlaRuleRecord = { ...SEASON, name: 'T1', rule_label: 'Type rule', grievance_type: 'C07-01' };
const RUNG_RULE: SlaRuleRecord = { ...SEASON, name: 'L1', rule_label: 'Rung days', role_level: 'nodal_officer' };

function renderRules(props: Partial<React.ComponentProps<typeof SeasonalRules>> = {}) {
  render(
    <NextIntlClientProvider locale="en" messages={en}>
      <SeasonalRules rules={[BASE, SEASON]} defaultSlaDays={17} {...props} />
    </NextIntlClientProvider>
  );
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('isSeasonalCategoryRule', () => {
  it('is the category-wide narrower rule: not the base, not a type\'s, not a rung\'s', () => {
    expect(isSeasonalCategoryRule(SEASON)).toBe(true);
    expect(isSeasonalCategoryRule(BASE)).toBe(false);
    expect(isSeasonalCategoryRule(TYPE_RULE)).toBe(false);
    expect(isSeasonalCategoryRule(RUNG_RULE)).toBe(false);
  });
});

describe('SeasonalRules', () => {
  it('lists the category\'s seasonal rules with their season, days and Urgent badge', () => {
    renderRules({ rules: [BASE, SEASON, TYPE_RULE, RUNG_RULE] });
    expect(screen.getByText('Dry season')).toBeInTheDocument();
    expect(screen.getByText(/Oct 1 – Apr 30 · 12 days/)).toBeInTheDocument();
    expect(screen.getByText('Urgent')).toBeInTheDocument();
    expect(screen.queryByText('Type rule')).not.toBeInTheDocument();
    expect(screen.queryByText('Rung days')).not.toBeInTheDocument();
  });

  it('says so when there are none', () => {
    renderRules({ rules: [BASE] });
    expect(screen.getByText(/No seasonal rules/)).toBeInTheDocument();
  });

  it('adds a new rule with a season, days and urgency', async () => {
    const onSave = vi.fn().mockResolvedValue(undefined);
    renderRules({ rules: [BASE], onSave, onDelete: vi.fn() });
    fireEvent.click(screen.getByRole('button', { name: 'New rule' }));
    fireEvent.change(screen.getByLabelText('Rule name'), { target: { value: ' Meher input season ' } });
    fireEvent.change(screen.getByLabelText('SLA days'), { target: { value: '9' } });
    fireEvent.change(screen.getByLabelText('Start month'), { target: { value: '5' } });
    fireEvent.change(screen.getByLabelText('Start day'), { target: { value: '15' } });
    fireEvent.change(screen.getByLabelText('End month'), { target: { value: '8' } });
    fireEvent.change(screen.getByLabelText('End day'), { target: { value: '31' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save rule' }));
    await waitFor(() =>
      expect(onSave).toHaveBeenCalledWith(undefined, {
        label: 'Meher input season',
        isUrgent: true,
        sla_days: 9,
        start_month: 5,
        start_day: 15,
        end_month: 8,
        end_day: 31,
      })
    );
    await waitFor(() => expect(screen.queryByLabelText('Rule name')).not.toBeInTheDocument());
  });

  it('starts a new rule from the category\'s SLA days', () => {
    renderRules({ rules: [BASE], onSave: vi.fn(), onDelete: vi.fn(), defaultSlaDays: 21 });
    fireEvent.click(screen.getByRole('button', { name: 'New rule' }));
    expect(screen.getByLabelText('SLA days')).toHaveValue(21);
  });

  it('edits a rule, filled with its current values', async () => {
    const onSave = vi.fn().mockResolvedValue(undefined);
    renderRules({ onSave, onDelete: vi.fn() });
    fireEvent.click(screen.getByRole('button', { name: 'Edit rule Dry season' }));
    expect(screen.getByLabelText('Rule name')).toHaveValue('Dry season');
    expect(screen.getByLabelText('SLA days')).toHaveValue(12);
    fireEvent.change(screen.getByLabelText('SLA days'), { target: { value: '10' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save rule' }));
    await waitFor(() => expect(onSave).toHaveBeenCalledWith(SEASON, expect.objectContaining({ sla_days: 10, isUrgent: true })));
  });

  it('refuses invalid SLA days or season days without calling the service', () => {
    const onSave = vi.fn();
    renderRules({ rules: [BASE], onSave, onDelete: vi.fn() });
    fireEvent.click(screen.getByRole('button', { name: 'New rule' }));
    fireEvent.change(screen.getByLabelText('SLA days'), { target: { value: '0' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save rule' }));
    expect(screen.getByRole('alert')).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('SLA days'), { target: { value: '5' } });
    fireEvent.change(screen.getByLabelText('End day'), { target: { value: '40' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save rule' }));
    expect(screen.getByRole('alert')).toBeInTheDocument();
    expect(onSave).not.toHaveBeenCalled();
  });

  it('deletes a rule only after confirming', async () => {
    const onDelete = vi.fn().mockResolvedValue(undefined);
    renderRules({ onSave: vi.fn(), onDelete });
    fireEvent.click(screen.getByRole('button', { name: 'Delete rule Dry season' }));
    expect(onDelete).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
    await waitFor(() => expect(onDelete).toHaveBeenCalledWith(SEASON));
  });

  it('shows the service\'s reason when a save is refused, and keeps the form open', async () => {
    renderRules({
      rules: [BASE],
      onSave: vi.fn().mockRejectedValue(new Error('Two rules cannot share a day.')),
      onDelete: vi.fn(),
    });
    fireEvent.click(screen.getByRole('button', { name: 'New rule' }));
    fireEvent.change(screen.getByLabelText('SLA days'), { target: { value: '5' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save rule' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Two rules cannot share a day.');
    expect(screen.getByLabelText('Rule name')).toBeInTheDocument();
  });

  it('is read-only without a save handler (a Review Officer)', () => {
    renderRules();
    expect(screen.getByText('Dry season')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'New rule' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Edit rule/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Delete rule/ })).not.toBeInTheDocument();
  });
});
