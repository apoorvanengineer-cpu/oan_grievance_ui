"use client";

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Building2 } from 'lucide-react';
import { ErrorAlert } from '@/components/ui/ErrorAlert';
import { useIsReviewOfficer } from '@/features/auth/hooks/useIsReviewOfficer';
import { createServiceCategory, fetchServiceCategories, MAX_PAGE_SIZE } from '../category-sla-configuration/api/taxonomyApi';
import { AddCategoryModal } from '../category-sla-configuration/components/AddCategoryModal';
import type { ServiceCategoryRecord } from '../category-sla-configuration/components/taxonomyTypes';
import {
  createCategoryAssignment,
  createDepartment,
  fetchCategoryAssignments,
  fetchDepartments,
  setCategoryAssignmentActive,
  type CategoryAssignment,
  type Department,
} from './api/departmentApi';
import { MapCategoryModal } from './components/MapCategoryModal';
import { OnboardDepartmentModal } from './components/OnboardDepartmentModal';

type Dialog =
  | { kind: 'onboard' }
  | { kind: 'new-category'; department: string }
  | { kind: 'map-category'; department: string }
  | null;

/** Desks grouped by department, in name order; the "every department" desks (no department) are left out. */
function groupByDepartment(assignments: readonly CategoryAssignment[]): Array<[string, CategoryAssignment[]]> {
  const groups = new Map<string, CategoryAssignment[]>();
  for (const assignment of assignments) {
    if (!assignment.department) continue;
    groups.set(assignment.department, [...(groups.get(assignment.department) ?? []), assignment]);
  }
  return [...groups.entries()].sort(([a], [b]) => a.localeCompare(b));
}

export default function DepartmentsPage() {
  const t = useTranslations('admin.departments');
  // A Review Officer can read this tab but the service refuses every write for that role; UX only.
  const canManage = !useIsReviewOfficer();
  const [assignments, setAssignments] = useState<CategoryAssignment[]>([]);
  const [departmentList, setDepartmentList] = useState<Department[]>([]);
  const [categories, setCategories] = useState<ServiceCategoryRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [dialog, setDialog] = useState<Dialog>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const reload = useCallback(() => setReloadKey((key) => key + 1), []);

  useEffect(() => {
    const controller = new AbortController();
    Promise.all([
      fetchCategoryAssignments({ signal: controller.signal }),
      fetchDepartments({ signal: controller.signal }),
      fetchServiceCategories({ page_size: MAX_PAGE_SIZE }, { signal: controller.signal }),
    ])
      .then(([assignmentData, departmentData, categoryData]) => {
        setAssignments(assignmentData?.assignments ?? []);
        setDepartmentList(departmentData?.departments ?? []);
        setCategories(categoryData?.service_categories ?? []);
        setError(null);
      })
      .catch((err) => {
        if (controller.signal.aborted) return;
        setError(err instanceof Error && err.message ? err.message : t('loadFailed'));
      })
      .finally(() => {
        if (!controller.signal.aborted) setIsLoading(false);
      });
    return () => controller.abort();
  }, [reloadKey, t]);

  const departments = useMemo(() => groupByDepartment(assignments), [assignments]);
  // Desks with no department serve their category in every department — how the standard categories start out.
  const everyDepartmentDesks = useMemo(() => assignments.filter((a) => !a.department), [assignments]);
  const sections = useMemo(
    () => [
      ...(everyDepartmentDesks.length > 0 ? [{ department: null, desks: everyDepartmentDesks }] : []),
      // Every department, so one onboarded with no category yet shows too.
      ...departmentList.map((d) => ({
        department: d.department_id,
        desks: departments.find(([name]) => name === d.department_id)?.[1] ?? [],
      })),
    ],
    [everyDepartmentDesks, departments, departmentList]
  );
  const activeCategories = useMemo(
    () => categories.filter((c) => c.is_active).map((c) => c.category_name),
    [categories]
  );

  // A department may hold only one desk per category, inactive ones included — those are switched back on instead.
  const unmappedCategories = (department: string): string[] => {
    const mapped = new Set(
      (departments.find(([name]) => name === department)?.[1] ?? []).map((a) => a.service_category)
    );
    return activeCategories.filter((name) => !mapped.has(name));
  };

  const handleToggle = async (assignment: CategoryAssignment) => {
    setActionError(null);
    try {
      await setCategoryAssignmentActive(assignment.name, !assignment.active);
      reload();
    } catch (err) {
      setActionError(err instanceof Error && err.message ? err.message : t('saveFailed'));
    }
  };

  return (
    <div className="w-full bg-white border border-gray-200 rounded-xl shadow-sm min-h-[320px] flex flex-col">
      <div className="p-6 flex flex-col gap-4">
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-gray-200">
          <div>
            <h2 className="text-xl font-bold text-gray-900 mb-1">{t('heading')}</h2>
            <p className="text-sm text-gray-500">{t('description')}</p>
          </div>
          {canManage && (
            <button
              type="button"
              onClick={() => setDialog({ kind: 'onboard' })}
              className="shrink-0 px-4 py-2.5 bg-[#16A34A] text-white rounded-lg text-sm font-bold hover:bg-[#15803d] transition-colors"
            >
              {t('onboardButton')}
            </button>
          )}
        </div>

        {notice && (
          <div
            role="status"
            className="flex items-start justify-between gap-3 rounded-xl border border-[#B7ECC9] bg-[#E1F9E8] p-4 text-sm font-medium text-[#1A9F53]"
          >
            <span>{notice}</span>
            <button type="button" onClick={() => setNotice(null)} className="shrink-0 underline font-semibold">
              {t('dismiss')}
            </button>
          </div>
        )}
        {actionError && <ErrorAlert>{actionError}</ErrorAlert>}

        {isLoading ? (
          <p className="text-sm text-gray-500" role="status">{t('loading')}</p>
        ) : error ? (
          <ErrorAlert>
            {error}{' '}
            <button type="button" onClick={reload} className="underline font-semibold">{t('retry')}</button>
          </ErrorAlert>
        ) : sections.length === 0 ? (
          <p className="text-sm text-gray-500">{t('empty')}</p>
        ) : (
          <ul className="flex flex-col gap-4">
            {sections.map(({ department, desks }) => (
              <li key={department ?? 'all'} className="rounded-xl border border-gray-200 p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <span className="w-10 h-10 rounded-lg bg-[#16A34A]/10 flex items-center justify-center">
                      <Building2 className="w-5 h-5 text-[#16A34A]" aria-hidden="true" />
                    </span>
                    <div>
                      <h3 className="text-base font-bold text-gray-900">{department ?? t('allDepartments')}</h3>
                      <p className="text-xs text-gray-500">
                        {t('categoryCount', { count: desks.length })}
                        {department === null && ` · ${t('allDepartmentsHint')}`}
                      </p>
                    </div>
                  </div>
                  {canManage && department !== null && (
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => setDialog({ kind: 'map-category', department })}
                        className="px-3 py-2 border border-gray-300 rounded-lg text-sm font-semibold text-gray-700 hover:bg-gray-50"
                      >
                        {t('mapCategoryButton')}
                      </button>
                      <button
                        type="button"
                        onClick={() => setDialog({ kind: 'new-category', department })}
                        className="px-3 py-2 border border-[#16A34A] rounded-lg text-sm font-semibold text-[#16A34A] hover:bg-[#16A34A]/5"
                      >
                        {t('newCategoryButton')}
                      </button>
                    </div>
                  )}
                </div>

                {desks.length === 0 && <p className="mt-4 text-sm text-gray-500">{t('noCategoriesYet')}</p>}
                <ul className="mt-4 divide-y divide-gray-100">
                  {desks.map((desk) => (
                    <li key={desk.name} className="flex flex-wrap items-center justify-between gap-3 py-2.5">
                      <div>
                        <span className="text-sm font-semibold text-gray-800">{desk.service_category}</span>
                        <span
                          className={`ml-2 text-xs font-semibold rounded-full px-2 py-0.5 ${
                            desk.active ? 'bg-green-50 text-[#0b8535]' : 'bg-gray-100 text-gray-500'
                          }`}
                        >
                          {desk.active ? t('active') : t('inactive')}
                        </span>
                        <p className="text-xs text-gray-500 mt-0.5">
                          {[desk.l1_officer_name, desk.l2_officer_name].filter(Boolean).join(', ') || t('noOfficers')}
                        </p>
                      </div>
                      {canManage && (
                        <button
                          type="button"
                          onClick={() => void handleToggle(desk)}
                          className="text-sm font-semibold underline text-gray-600 hover:text-gray-900"
                        >
                          {desk.active ? t('deactivate') : t('activate')}
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
        )}
      </div>

      {canManage && dialog?.kind === 'onboard' && (
        <OnboardDepartmentModal
          onCreate={async (payload) => {
            await createDepartment(payload);
            setNotice(t('onboardedNotice', { department: payload.dept_name }));
            reload();
          }}
          onClose={() => setDialog(null)}
        />
      )}
      {canManage && dialog?.kind === 'new-category' && (
        <AddCategoryModal
          takenCodes={categories.map((c) => c.code)}
          onCreate={async (payload) => {
            await createServiceCategory({ ...payload, department: dialog.department });
            setNotice(t('categoryCreatedNotice', { name: payload.category_name, department: dialog.department }));
            reload();
          }}
          onClose={() => setDialog(null)}
        />
      )}
      {canManage && dialog?.kind === 'map-category' && (
        <MapCategoryModal
          department={dialog.department}
          availableCategories={unmappedCategories(dialog.department)}
          onMap={async (category) => {
            await createCategoryAssignment({ service_category: category, department: dialog.department });
            setNotice(t('mappedNotice', { name: category, department: dialog.department }));
            reload();
          }}
          onClose={() => setDialog(null)}
        />
      )}
    </div>
  );
}
