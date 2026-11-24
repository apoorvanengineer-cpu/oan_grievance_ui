// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import en from '../../../../../../messages/en.json';
import { GrievanceTypesSection } from './GrievanceTypesSection';
import type { SlaRuleRecord } from './slaRuleTypes';
import type { GrievanceTypeRecord } from './taxonomyTypes';

const TYPES: GrievanceTypeRecord[] = [
  { grievance_type_id: 'GT-1', type_name: 'Late payment', service_category: 'Credit', is_active: true, has_grievances: true },
  { grievance_type_id: 'GT-2', type_name: 'Wrong amount', service_category: 'Credit', is_active: true, has_grievances: false },
];

const URGENT_RULE: SlaRuleRecord = {
  name: 'R1',
  service_category: 'Credit',
  rule_label: null,
  is_base: false,
  role_level: null,
  grievance_type: 'GT-1',
  administrative_area: null,
  start_month: 10,
  start_day: 1,
  end_month: 4,
  end_day: 30,
  sla_days: 5,
  is_urgent: true,
  priority: 'Urgent',
};

function renderSection(props: Partial<React.ComponentProps<typeof GrievanceTypesSection>> = {}) {
  render(
    <NextIntlClientProvider locale="en" messages={en}>
      <GrievanceTypesSection types={TYPES} {...props} />
    </NextIntlClientProvider>
  );
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('GrievanceTypesSection', () => {
  it('adds a trimmed type name with no flags by default', async () => {
    const onAddType = vi.fn().mockResolvedValue(undefined);
    renderSection({ onAddType, onDeactivateType: vi.fn() });
    fireEvent.change(screen.getByLabelText('Add a grievance type'), { target: { value: '  Delayed disbursement ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add' }));
    await waitFor(() =>
      expect(onAddType).toHaveBeenCalledWith({ typeName: 'Delayed disbursement', isSensitive: false, urgency: null })
    );
  });

  it('refuses an empty name without calling the service', () => {
    const onAddType = vi.fn();
    renderSection({ onAddType, onDeactivateType: vi.fn() });
    fireEvent.click(screen.getByRole('button', { name: 'Add' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Grievance type is required');
    expect(onAddType).not.toHaveBeenCalled();
  });

  it('deactivates a type only after confirming', async () => {
    const onDeactivateType = vi.fn().mockResolvedValue(undefined);
    renderSection({ onAddType: vi.fn(), onDeactivateType });
    fireEvent.click(screen.getByRole('button', { name: 'Deactivate Late payment' }));
    expect(onDeactivateType).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Deactivate' }));
    await waitFor(() => expect(onDeactivateType).toHaveBeenCalledWith('GT-1'));
  });

  it('shows the service’s reason when a change is refused', async () => {
    renderSection({
      onAddType: vi.fn().mockRejectedValue(new Error('A type with this name already exists.')),
      onDeactivateType: vi.fn(),
    });
    fireEvent.change(screen.getByLabelText('Add a grievance type'), { target: { value: 'Late payment' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('A type with this name already exists.');
  });

  it('is read-only without handlers (a Review Officer)', () => {
    renderSection();
    expect(screen.getByText('Late payment')).toBeInTheDocument();
    expect(screen.queryByLabelText('Add a grievance type')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Deactivate/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Edit/ })).not.toBeInTheDocument();
  });
});

describe('GrievanceTypesSection flags', () => {
  it('badges a sensitive type and an urgent one, with the urgent season', () => {
    renderSection({
      types: [{ ...TYPES[0]!, is_sensitive: true }, TYPES[1]!],
      rules: [URGENT_RULE],
    });
    expect(screen.getByText('Sensitive')).toBeInTheDocument();
    expect(screen.getByText('Urgent')).toBeInTheDocument();
    expect(screen.getByText(/Oct 1 – Apr 30 · 5 days/)).toBeInTheDocument();
  });

  it('ignores a rule that is not urgent or belongs to another type', () => {
    renderSection({
      rules: [
        { ...URGENT_RULE, is_urgent: false },
        { ...URGENT_RULE, name: 'R2', grievance_type: 'GT-9' },
        { ...URGENT_RULE, name: 'B', is_base: true, grievance_type: null },
      ],
    });
    expect(screen.queryByText('Urgent')).not.toBeInTheDocument();
  });

  it('hides the Sensitive checkbox unless the viewer may set the flag', () => {
    renderSection({ onAddType: vi.fn(), onDeactivateType: vi.fn() });
    expect(screen.queryByRole('checkbox', { name: /^Sensitive/ })).not.toBeInTheDocument();
    expect(screen.getByRole('checkbox', { name: /^Urgent handling/ })).toBeInTheDocument();
  });

  it('adds a sensitive type that is urgent in a season', async () => {
    const onAddType = vi.fn().mockResolvedValue(undefined);
    renderSection({ onAddType, onDeactivateType: vi.fn(), canSetSensitive: true, defaultSlaDays: 12 });
    fireEvent.change(screen.getByLabelText('Add a grievance type'), { target: { value: 'Coercion' } });
    fireEvent.click(screen.getByRole('checkbox', { name: /^Sensitive/ }));
    fireEvent.click(screen.getByRole('checkbox', { name: /^Urgent handling/ }));
    expect(screen.getByLabelText('SLA days')).toHaveValue(12);
    fireEvent.click(screen.getByRole('checkbox', { name: /Applies all year/ }));
    fireEvent.change(screen.getByLabelText('Start month'), { target: { value: '10' } });
    fireEvent.change(screen.getByLabelText('End month'), { target: { value: '4' } });
    fireEvent.change(screen.getByLabelText('End day'), { target: { value: '30' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add' }));
    await waitFor(() =>
      expect(onAddType).toHaveBeenCalledWith({
        typeName: 'Coercion',
        isSensitive: true,
        urgency: { sla_days: 12, start_month: 10, start_day: 1, end_month: 4, end_day: 30 },
      })
    );
  });

  it('refuses urgent handling without valid SLA days', () => {
    const onAddType = vi.fn();
    renderSection({ onAddType, onDeactivateType: vi.fn() });
    fireEvent.change(screen.getByLabelText('Add a grievance type'), { target: { value: 'Coercion' } });
    fireEvent.click(screen.getByRole('checkbox', { name: /^Urgent handling/ }));
    fireEvent.change(screen.getByLabelText('SLA days'), { target: { value: '' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add' }));
    expect(screen.getByRole('alert')).toBeInTheDocument();
    expect(onAddType).not.toHaveBeenCalled();
  });
});

describe('GrievanceTypesSection editing', () => {
  it('opens a type for editing with its current flags', () => {
    renderSection({
      types: [{ ...TYPES[0]!, is_sensitive: true }],
      rules: [URGENT_RULE],
      canSetSensitive: true,
      onUpdateType: vi.fn(),
    });
    fireEvent.click(screen.getByRole('button', { name: 'Edit Late payment' }));
    expect(screen.getByLabelText('Grievance type name')).toHaveValue('Late payment');
    expect(screen.getByRole('checkbox', { name: /^Sensitive/ })).toBeChecked();
    expect(screen.getByRole('checkbox', { name: /^Urgent handling/ })).toBeChecked();
    expect(screen.getByLabelText('SLA days')).toHaveValue(5);
  });

  it('saves a rename and passes the current urgent rule along', async () => {
    const onUpdateType = vi.fn().mockResolvedValue(undefined);
    renderSection({ rules: [URGENT_RULE], onUpdateType });
    fireEvent.click(screen.getByRole('button', { name: 'Edit Late payment' }));
    fireEvent.change(screen.getByLabelText('Grievance type name'), { target: { value: 'Late payout' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() =>
      expect(onUpdateType).toHaveBeenCalledWith(
        'GT-1',
        {
          typeName: 'Late payout',
          isSensitive: false,
          urgency: { sla_days: 5, start_month: 10, start_day: 1, end_month: 4, end_day: 30 },
        },
        URGENT_RULE
      )
    );
    await waitFor(() => expect(screen.queryByLabelText('Grievance type name')).not.toBeInTheDocument());
  });

  it('turning urgent handling off sends no urgency', async () => {
    const onUpdateType = vi.fn().mockResolvedValue(undefined);
    renderSection({ rules: [URGENT_RULE], onUpdateType });
    fireEvent.click(screen.getByRole('button', { name: 'Edit Late payment' }));
    fireEvent.click(screen.getByRole('checkbox', { name: /^Urgent handling/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() =>
      expect(onUpdateType).toHaveBeenCalledWith(
        'GT-1',
        { typeName: 'Late payment', isSensitive: false, urgency: null },
        URGENT_RULE
      )
    );
  });

  it('keeps the form open and shows the reason when the save is refused', async () => {
    renderSection({ onUpdateType: vi.fn().mockRejectedValue(new Error('Only an administrator can set this.')) });
    fireEvent.click(screen.getByRole('button', { name: 'Edit Late payment' }));
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Only an administrator can set this.');
    expect(screen.getByLabelText('Grievance type name')).toBeInTheDocument();
  });

  it('closes the form on Cancel without saving', () => {
    const onUpdateType = vi.fn();
    renderSection({ onUpdateType });
    fireEvent.click(screen.getByRole('button', { name: 'Edit Late payment' }));
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByLabelText('Grievance type name')).not.toBeInTheDocument();
    expect(onUpdateType).not.toHaveBeenCalled();
  });
});
