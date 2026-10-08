"use client";

import { useCallback, useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Archive, Pencil, Plus, RotateCcw, Star } from 'lucide-react';
import { ErrorAlert } from '@/components/ui/ErrorAlert';
import {
  createGrievanceType,
  deactivateGrievanceType,
  fetchGrievanceTypes,
  MAX_PAGE_SIZE,
  updateGrievanceType,
} from '../api/taxonomyApi';
import { GrievanceTypeFormModal } from './GrievanceTypeFormModal';
import type { GrievanceTypeRecord, ServiceCategoryRecord } from './taxonomyTypes';

export interface CategoryManagementPanelProps {
  category: ServiceCategoryRecord;
  isBusy?: boolean;
  /** Bumped by the parent after a category change so the types are re-read (deactivating cascades to them). */
  typesVersion: number;
  onEdit: (category: ServiceCategoryRecord) => void;
  onDeactivate: (category: ServiceCategoryRecord) => void;
  onReactivate: (category: ServiceCategoryRecord) => void;
  onMakeDefault: (category: ServiceCategoryRecord) => void;
  /** Called after a type changes, so the category's counts refresh. */
  onTypesChanged: () => void;
  /** Hands the loaded types to the card, which offers them in its Grievance Type dropdown. */
  onTypesLoaded?: (types: GrievanceTypeRecord[]) => void;
}

/** `null` = closed, `'new'` = adding, a record = editing it. */
type TypeForm = null | 'new' | GrievanceTypeRecord;

const buttonClass =
  'px-4 py-2.5 border rounded-lg text-[13px] font-medium flex items-center gap-2 transition-colors disabled:opacity-50';

/**
 * The taxonomy half of an expanded category card: the category's grievance
 * types (add, rename, deactivate, reactivate) and the category-level actions
 * (edit, make default, deactivate, reactivate).
 */
export function CategoryManagementPanel({
  category,
  isBusy = false,
  typesVersion,
  onEdit,
  onDeactivate,
  onReactivate,
  onMakeDefault,
  onTypesChanged,
  onTypesLoaded,
}: CategoryManagementPanelProps) {
  const t = useTranslations('admin.taxonomy');
  const [types, setTypes] = useState<GrievanceTypeRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [busyType, setBusyType] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [form, setForm] = useState<TypeForm>(null);

  const reloadTypes = useCallback(() => setReloadKey((key) => key + 1), []);

  useEffect(() => {
    const controller = new AbortController();
    fetchGrievanceTypes(
      { service_category: category.category_name, page_size: MAX_PAGE_SIZE },
      { signal: controller.signal }
    )
      .then((data) => {
        const list = data?.grievance_types ?? [];
        setTypes(list);
        onTypesLoaded?.(list);
        setError(null);
      })
      .catch((err) => {
        if (controller.signal.aborted) return;
        setError(err instanceof Error && err.message ? err.message : t('typesLoadFailed'));
      })
      .finally(() => {
        if (!controller.signal.aborted) setIsLoading(false);
      });
    return () => controller.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `onTypesLoaded` is deliberately left out: refetching whenever the parent's callback identity changes would loop
  }, [category.category_name, reloadKey, typesVersion, t]);

  const afterTypeChange = () => {
    reloadTypes();
    onTypesChanged();
  };

  const runTypeAction = async (type: GrievanceTypeRecord, action: () => Promise<unknown>) => {
    setBusyType(type.grievance_type_id);
    setActionError(null);
    try {
      await action();
      afterTypeChange();
    } catch (err) {
      setActionError(err instanceof Error && err.message ? err.message : t('saveFailed'));
    } finally {
      setBusyType(null);
    }
  };

  const handleDeactivateType = (type: GrievanceTypeRecord) => {
    const message = type.has_grievances
      ? t('deactivateTypeInUseConfirm', { name: type.type_name })
      : t('deactivateTypeConfirm', { name: type.type_name });
    if (!window.confirm(message)) return;
    void runTypeAction(type, () => deactivateGrievanceType(type.grievance_type_id));
  };

  return (
    <div className="border-t border-[#ECECF0]">
      <div className="p-6 bg-white">
        <div className="flex items-center justify-between mb-3">
          <h4 className="text-[12px] font-bold text-gray-500 uppercase tracking-wider">
            {category.category_name} › {t('typesHeading')}
          </h4>
          {category.is_active && (
            <button
              type="button"
              onClick={() => setForm('new')}
              className="text-[13px] font-semibold text-[#16A34A] hover:underline flex items-center gap-1"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              {t('addType')}
            </button>
          )}
        </div>

        {actionError && <ErrorAlert className="mb-3">{actionError}</ErrorAlert>}

        {isLoading ? (
          <p className="text-sm text-gray-500" role="status">{t('typesLoading')}</p>
        ) : error ? (
          <ErrorAlert>
            {error}{' '}
            <button type="button" onClick={reloadTypes} className="underline font-semibold">{t('retry')}</button>
          </ErrorAlert>
        ) : types.length === 0 ? (
          <p className="text-sm text-gray-500">{t('typesEmpty')}</p>
        ) : (
          <ul className="flex flex-col divide-y divide-gray-200 border border-gray-200 rounded-lg">
            {types.map((type) => (
              <li
                key={type.grievance_type_id}
                className={`flex items-center justify-between gap-3 px-4 py-3 ${type.is_active ? '' : 'opacity-60'}`}
              >
                <div className="min-w-0">
                  <span className="text-[13px] text-gray-800">{type.type_name}</span>
                  {!type.is_active && (
                    <span className="ml-2 text-[12px] font-semibold text-gray-500">{t('inactive')}</span>
                  )}
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={busyType === type.grievance_type_id}
                    onClick={() => setForm(type)}
                    aria-label={t('editTypeAria', { name: type.type_name })}
                    className="p-2 rounded-lg text-gray-600 hover:bg-gray-100 disabled:opacity-50"
                  >
                    <Pencil className="w-4 h-4" aria-hidden="true" />
                  </button>
                  {type.is_active ? (
                    <button
                      type="button"
                      disabled={busyType === type.grievance_type_id}
                      onClick={() => handleDeactivateType(type)}
                      aria-label={t('deactivateTypeAria', { name: type.type_name })}
                      className="p-2 rounded-lg text-red-600 hover:bg-red-50 disabled:opacity-50"
                    >
                      <Archive className="w-4 h-4" aria-hidden="true" />
                    </button>
                  ) : (
                    // The service refuses to reactivate a type while its category is inactive.
                    <button
                      type="button"
                      disabled={busyType === type.grievance_type_id || !category.is_active}
                      onClick={() =>
                        void runTypeAction(type, () => updateGrievanceType(type.grievance_type_id, { is_active: true }))
                      }
                      aria-label={t('reactivateTypeAria', { name: type.type_name })}
                      className="p-2 rounded-lg text-gray-600 hover:bg-gray-100 disabled:opacity-50"
                    >
                      <RotateCcw className="w-4 h-4" aria-hidden="true" />
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-end gap-3 px-6 py-4 border-t border-[#ECECF0] bg-white">
        {category.is_active && !category.is_default && (
          <button
            type="button"
            disabled={isBusy}
            onClick={() => onMakeDefault(category)}
            className={`${buttonClass} border-gray-200 text-gray-700 hover:bg-gray-50 mr-auto`}
          >
            <Star className="w-4 h-4" aria-hidden="true" />
            {t('makeDefault')}
          </button>
        )}
        {category.is_active ? (
          // The default category is always active; promote another one first.
          !category.is_default && (
            <button
              type="button"
              disabled={isBusy}
              onClick={() => onDeactivate(category)}
              className={`${buttonClass} border-red-200 text-red-700 hover:bg-red-50`}
            >
              <Archive className="w-4 h-4" aria-hidden="true" />
              {t('deactivate')}
            </button>
          )
        ) : (
          <button
            type="button"
            disabled={isBusy}
            onClick={() => onReactivate(category)}
            className={`${buttonClass} border-gray-200 text-gray-700 hover:bg-gray-50`}
          >
            <RotateCcw className="w-4 h-4" aria-hidden="true" />
            {t('reactivate')}
          </button>
        )}
        <button
          type="button"
          disabled={isBusy}
          onClick={() => onEdit(category)}
          className={`${buttonClass} border-transparent bg-[#16A34A] text-white font-bold hover:bg-[#15803d]`}
        >
          <Pencil className="w-4 h-4" aria-hidden="true" />
          {t('editCategory')}
        </button>
      </div>

      {form !== null && (
        <GrievanceTypeFormModal
          serviceCategory={category.category_name}
          grievanceType={form === 'new' ? null : form}
          onCreate={async (payload) => {
            await createGrievanceType(payload);
            afterTypeChange();
          }}
          onUpdate={async (id, payload) => {
            await updateGrievanceType(id, payload);
            afterTypeChange();
          }}
          onClose={() => setForm(null)}
        />
      )}
    </div>
  );
}
