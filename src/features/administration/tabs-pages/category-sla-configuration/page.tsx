"use client";

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslations } from 'next-intl';
import { ErrorAlert } from '@/components/ui/ErrorAlert';
import {
    createGrievanceType,
    createServiceCategory,
    deactivateServiceCategory,
    fetchServiceCategories,
    MAX_PAGE_SIZE,
    updateServiceCategory,
} from './api/taxonomyApi';
import { AddCategoryModal } from './components/AddCategoryModal';
import { CategoryFormModal } from './components/CategoryFormModal';
import { GlobalSlaPolicyCard } from './components/GlobalSlaPolicyCard';
import { SlaCategoryCard } from './components/SlaCategoryCard';
import type { ServiceCategoryRecord } from './components/taxonomyTypes';
import { MOCK_SLA_CATEGORIES, type SlaCategory } from './components/types';

/** `null` = form closed, `'new'` = adding, a category = editing it. */
type FormState = null | 'new' | ServiceCategoryRecord;

const FALLBACK_COLOR = 'bg-gray-100 text-gray-700 border border-gray-200';

/**
 * The category list is live (GET /api/v1/service-categories), but SLA windows,
 * escalation and breach notifications have no API yet. Until they do, a card
 * shows the placeholder SLA values for a category of the same name and a
 * neutral default for any other.
 */
function toSlaCategory(category: ServiceCategoryRecord): SlaCategory {
    const placeholder = MOCK_SLA_CATEGORIES.find((m) => m.category.toLowerCase() === category.category_name.toLowerCase());
    return {
        id: category.code,
        category: category.category_name,
        categoryColor: placeholder?.categoryColor ?? FALLBACK_COLOR,
        department: placeholder?.department ?? category.category_name,
        slaDays: placeholder?.slaDays ?? 14,
        autoEscalate: placeholder?.autoEscalate ?? false,
        notifyOnBreach: placeholder?.notifyOnBreach ?? false,
        notifyOnEscalation: placeholder?.notifyOnEscalation ?? false,
        progressPercentage: placeholder?.progressPercentage ?? 0,
    };
}

export default function CategorySlaConfigurationPage() {
    const t = useTranslations('admin.taxonomy');
    const [categories, setCategories] = useState<ServiceCategoryRecord[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [actionError, setActionError] = useState<string | null>(null);
    const [busyCategory, setBusyCategory] = useState<string | null>(null);
    const [reloadKey, setReloadKey] = useState(0);
    // Deactivating or reactivating a category cascades to its types, so open cards re-read them.
    const [typesVersion, setTypesVersion] = useState(0);
    const [form, setForm] = useState<FormState>(null);

    const reload = useCallback(() => setReloadKey((key) => key + 1), []);

    useEffect(() => {
        const controller = new AbortController();
        fetchServiceCategories({ page_size: MAX_PAGE_SIZE }, { signal: controller.signal })
            .then((data) => {
                setCategories(data?.service_categories ?? []);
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

    const cards = useMemo(() => categories.map((category) => ({ category, sla: toSlaCategory(category) })), [categories]);

    const afterCategoryChange = () => {
        reload();
        setTypesVersion((v) => v + 1);
    };

    const runRowAction = async (category: ServiceCategoryRecord, action: () => Promise<unknown>) => {
        setBusyCategory(category.category_name);
        setActionError(null);
        try {
            await action();
            afterCategoryChange();
        } catch (err) {
            setActionError(err instanceof Error && err.message ? err.message : t('saveFailed'));
        } finally {
            setBusyCategory(null);
        }
    };

    const handleDeactivate = (category: ServiceCategoryRecord) => {
        // The service reports what refers to the category; show it before retiring.
        const message = t('deactivateCategoryConfirm', {
            name: category.category_name,
            types: category.grievance_type_count,
            assignments: category.assignment_count,
            templates: category.response_template_count,
            hasGrievances: String(category.has_grievances),
        });
        if (!window.confirm(message)) return;
        void runRowAction(category, () => deactivateServiceCategory(category.category_name));
    };

    const handleMakeDefault = (category: ServiceCategoryRecord) => {
        if (!window.confirm(t('makeDefaultConfirm', { name: category.category_name }))) return;
        void runRowAction(category, () => updateServiceCategory(category.category_name, { is_default: true }));
    };

    const handleReactivate = (category: ServiceCategoryRecord) =>
        void runRowAction(category, () => updateServiceCategory(category.category_name, { is_active: true }));

    return (
        <div className="w-full bg-white border border-gray-200 rounded-xl shadow-sm h-[calc(100vh-230px)] flex flex-col overflow-hidden">
            {/* Top Header Section */}
            <div className="flex-none flex items-start justify-between gap-4 pt-6 pb-4 px-6 mb-3 border-b border-gray-200">
                <div>
                    <h2 className="text-xl font-bold text-gray-900 mb-1">Per-Category SLA Windows</h2>
                    <p className="text-sm text-gray-500">
                        Edit the SLA deadline and escalation behaviour for each service category.
                    </p>
                </div>
                <button
                    type="button"
                    onClick={() => setForm('new')}
                    className="shrink-0 px-4 py-2.5 bg-[#16A34A] text-white rounded-lg text-sm font-bold hover:bg-[#15803d] transition-colors"
                >
                    {t('addCategoryButton')}
                </button>
            </div>

            {/* Scrollable Content (Global Policy + Categories) */}
            <div className="flex-1 overflow-y-auto p-6 pt-2 flex flex-col [scrollbar-color:#16A34A_transparent] [scrollbar-width:thin] [&::-webkit-scrollbar]:w-2 [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar-thumb]:bg-[#16A34A] [&::-webkit-scrollbar-thumb]:rounded-full">

                <GlobalSlaPolicyCard />

                {actionError && <ErrorAlert className="mb-4">{actionError}</ErrorAlert>}

                {isLoading ? (
                    <p className="text-sm text-gray-500" role="status">{t('loading')}</p>
                ) : error ? (
                    <ErrorAlert>
                        {error}{' '}
                        <button type="button" onClick={reload} className="underline font-semibold">{t('retry')}</button>
                    </ErrorAlert>
                ) : cards.length === 0 ? (
                    <p className="text-sm text-gray-500">{t('empty')}</p>
                ) : (
                    <div className="flex flex-col">
                        {cards.map(({ category, sla }) => (
                            <SlaCategoryCard
                                key={category.code}
                                categoryData={sla}
                                taxonomy={{
                                    category,
                                    isBusy: busyCategory === category.category_name,
                                    typesVersion,
                                    onEdit: setForm,
                                    onDeactivate: handleDeactivate,
                                    onReactivate: handleReactivate,
                                    onMakeDefault: handleMakeDefault,
                                    onTypesChanged: reload,
                                }}
                            />
                        ))}
                    </div>
                )}

            </div>

            {form === 'new' && (
                <AddCategoryModal
                    takenCodes={categories.map((c) => c.code)}
                    onCreate={async (payload, firstType) => {
                        await createServiceCategory(payload);
                        afterCategoryChange();
                        try {
                            await createGrievanceType({ service_category: payload.category_name, type_name: firstType });
                        } catch (err) {
                            // The category exists now, so a retry of this form would hit a duplicate.
                            throw new Error(
                                t('categoryCreatedTypeFailed', {
                                    reason: err instanceof Error && err.message ? err.message : t('saveFailed'),
                                })
                            );
                        }
                    }}
                    onClose={() => setForm(null)}
                />
            )}
            {form !== null && form !== 'new' && (
                <CategoryFormModal
                    category={form}
                    onUpdate={async (name, payload) => {
                        await updateServiceCategory(name, payload);
                        afterCategoryChange();
                    }}
                    onClose={() => setForm(null)}
                />
            )}
        </div>
    );
}
