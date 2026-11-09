// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import en from '../../../../../messages/en.json';
import DepartmentsPage from './page';

const { createDepartment, fetchDepartments, fetchCategoryAssignments, createCategoryAssignment, setCategoryAssignmentActive, fetchServiceCategories } =
  vi.hoisted(() => ({
    createDepartment: vi.fn(),
    fetchDepartments: vi.fn(),
    fetchCategoryAssignments: vi.fn(),
    createCategoryAssignment: vi.fn(),
    setCategoryAssignmentActive: vi.fn(),
    fetchServiceCategories: vi.fn(),
  }));
vi.mock('./api/departmentApi', () => ({ createDepartment, fetchDepartments, fetchCategoryAssignments, createCategoryAssignment, setCategoryAssignmentActive }));
vi.mock('../category-sla-configuration/api/taxonomyApi', () => ({
  fetchServiceCategories,
  createServiceCategory: vi.fn(),
  MAX_PAGE_SIZE: 100,
}));
vi.mock('@/features/auth/hooks/useIsReviewOfficer', () => ({ useIsReviewOfficer: () => false }));

const desk = (name: string, service_category: string, department: string | null, active = true) => ({
  name, service_category, department, active,
});
const category = (category_name: string, code: string) => ({ category_name, code, is_active: true });

function renderPage() {
  render(
    <NextIntlClientProvider locale="en" messages={en}>
      <DepartmentsPage />
    </NextIntlClientProvider>
  );
}

describe('Departments tab', () => {
  beforeEach(() => {
    fetchCategoryAssignments.mockResolvedValue({
      assignments: [desk('D1', 'Inputs', 'Seeds'), desk('D2', 'Markets', 'Seeds', false), desk('D3', 'Inputs', null)],
      pagination: {},
    });
    fetchDepartments.mockResolvedValue({
      departments: [
        { department_id: 'Seeds', department_name: 'Seeds', short_name: null, category_count: 2 },
        { department_id: 'Empty Dept', department_name: 'Empty Dept', short_name: null, category_count: 0 },
      ],
    });
    fetchServiceCategories.mockResolvedValue({
      service_categories: [category('Inputs', 'INP'), category('Markets', 'MAR'), category('Credit', 'CRD')],
      pagination: {},
    });
    createCategoryAssignment.mockResolvedValue({});
  });
  afterEach(cleanup);

  it('lists departments with their categories, and the every-department desks under "All departments"', async () => {
    renderPage();

    expect(await screen.findByRole('heading', { name: 'Seeds' })).toBeInTheDocument();
    expect(screen.getByText('2 categories')).toBeInTheDocument();
    // A department with no category yet is listed too.
    expect(screen.getByRole('heading', { name: 'Empty Dept' })).toBeInTheDocument();
    expect(screen.getByText(/No categories mapped yet/)).toBeInTheDocument();
    expect(screen.getByText('Markets')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Activate' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'All departments' })).toBeInTheDocument();
    // Only a real department can be given more categories.
    expect(screen.getAllByRole('button', { name: 'Map existing category' })).toHaveLength(2);
  });

  it('maps only a category the department does not serve yet', async () => {
    renderPage();
    fireEvent.click((await screen.findAllByRole('button', { name: 'Map existing category' }))[0]!);

    const options = screen.getAllByRole('option').map((o) => o.textContent);
    expect(options).toEqual(['Select a category', 'Credit']);

    fireEvent.change(screen.getByLabelText(/Service category/), { target: { value: 'Credit' } });
    fireEvent.click(screen.getByRole('button', { name: 'Map category' }));

    await waitFor(() =>
      expect(createCategoryAssignment).toHaveBeenCalledWith({ service_category: 'Credit', department: 'Seeds' })
    );
  });
});

describe('Onboarding a department', () => {
  beforeEach(() => {
    fetchCategoryAssignments.mockResolvedValue({ assignments: [], pagination: {} });
    fetchDepartments.mockResolvedValue({ departments: [] });
    fetchServiceCategories.mockResolvedValue({
      service_categories: [category('Inputs', 'INP'), category('Markets', 'MAR')],
      pagination: {},
    });
    createDepartment.mockResolvedValue({});
  });
  afterEach(cleanup);

  it('asks only for a name and an optional short name', async () => {
    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: '+ Onboard Department' }));
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Onboard department' }));
    expect(await screen.findByText('Department name is required')).toBeInTheDocument();
    expect(createDepartment).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText(/^Department name/), { target: { value: '  Seeds Directorate ' } });
    fireEvent.change(screen.getByLabelText(/Short name/), { target: { value: 'SEEDS' } });
    fireEvent.click(screen.getByRole('button', { name: 'Onboard department' }));

    await waitFor(() =>
      expect(createDepartment).toHaveBeenCalledWith({ dept_name: 'Seeds Directorate', short_name: 'SEEDS' })
    );
  });
});
