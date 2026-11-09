import { fetchApi } from '@/lib/api';

/** One desk: a service category served by a department (`department` is null for "every department"). */
export interface CategoryAssignment {
  name: string;
  service_category: string;
  department: string | null;
  active: boolean;
  l1_officer_name?: string | null;
  l2_officer_name?: string | null;
}

export interface CategoryAssignmentListData {
  assignments: CategoryAssignment[];
  pagination: { total?: number; total_count?: number } & Record<string, unknown>;
}

interface CategoryAssignmentData {
  assignment: CategoryAssignment;
}

/** `GET /api/v1/departments` row: a department is a name and an optional short name. */
export interface Department {
  department_id: string;
  department_name: string;
  short_name: string | null;
  /** Category desks it has, active or not. */
  category_count: number;
}

export interface CreateDepartmentPayload {
  dept_name: string;
  short_name?: string;
  /** Categories (name, code or id) the department handles; a desk is opened for each. */
  service_categories?: string[];
}

/** Corresponding REST endpoint: GET /api/v1/departments */
export function fetchDepartments(options: { signal?: AbortSignal } = {}): Promise<{ departments: Department[] }> {
  return fetchApi<{ departments: Department[] }>('/api/v1/departments', { method: 'GET', signal: options.signal });
}

/**
 * Onboards a department from its name, with the categories it handles opened in the same request.
 *
 * Corresponding REST endpoint: POST /api/v1/departments
 */
export function createDepartment(payload: CreateDepartmentPayload): Promise<{ department: Department; assignments: string[] }> {
  return fetchApi<{ department: Department; assignments: string[] }>('/api/v1/departments', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

/** The service's largest page; the department list reads one page of it. */
export const ASSIGNMENT_PAGE_SIZE = 100;

interface RequestOptions {
  signal?: AbortSignal;
}

/** Corresponding REST endpoint: GET /api/v1/category-assignments */
export function fetchCategoryAssignments(options: RequestOptions = {}): Promise<CategoryAssignmentListData> {
  return fetchApi<CategoryAssignmentListData>(`/api/v1/category-assignments?page_size=${ASSIGNMENT_PAGE_SIZE}`, {
    method: 'GET',
    signal: options.signal,
  });
}

/**
 * Opens a category in an existing department.
 *
 * Corresponding REST endpoint: POST /api/v1/category-assignments
 */
export function createCategoryAssignment(payload: {
  service_category: string;
  department: string;
}): Promise<CategoryAssignmentData> {
  return fetchApi<CategoryAssignmentData>('/api/v1/category-assignments', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

/** Corresponding REST endpoint: PATCH /api/v1/category-assignments/:assignment */
export function setCategoryAssignmentActive(assignment: string, active: boolean): Promise<CategoryAssignmentData> {
  return fetchApi<CategoryAssignmentData>(`/api/v1/category-assignments/${encodeURIComponent(assignment)}`, {
    method: 'PATCH',
    body: JSON.stringify({ active }),
  });
}
