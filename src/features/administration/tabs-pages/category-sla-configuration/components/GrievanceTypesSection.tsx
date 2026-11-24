"use client";

import { useId, useState } from 'react';
import { useFormatter, useTranslations } from 'next-intl';
import { Flame, Pencil, ShieldAlert, X } from 'lucide-react';
import { describeSaveError } from './apiErrorMessage';
import { GrievanceTypeForm } from './GrievanceTypeForm';
import type { SlaRuleRecord } from './slaRuleTypes';
import type { GrievanceTypeRecord } from './taxonomyTypes';
import { urgencyFromRule, urgentRuleOf, type TypeFormResult } from './typeUrgency';

interface GrievanceTypesSectionProps {
    types: GrievanceTypeRecord[];
    /** The category's SLA rules: a type's urgent handling is the urgent rule scoped to it. */
    rules?: SlaRuleRecord[];
    /** The category's SLA days: where a type's new urgent handling starts from. */
    defaultSlaDays?: number;
    /** Only an administrator may mark a type Sensitive; for everyone else the checkbox is hidden. */
    canSetSensitive?: boolean;
    /** Absent when the viewer can't change the taxonomy (a Review Officer): the list is read-only. */
    onAddType?: (result: TypeFormResult) => Promise<void>;
    /** Saves a type's name, Sensitive flag and urgent handling. `rule` is its current urgent rule, if any. */
    onUpdateType?: (grievanceTypeId: string, result: TypeFormResult, rule: SlaRuleRecord | undefined) => Promise<void>;
    onDeactivateType?: (grievanceTypeId: string) => Promise<void>;
}

/**
 * A category's active grievance types, with add, edit and deactivate. Each type carries its own flags:
 * Sensitive, and Urgent handling (its own SLA days and an optional season). Deactivating is the
 * service's DELETE: the type stops being offered for new grievances, while the ones already filed under
 * it keep it.
 */
export function GrievanceTypesSection({
    types,
    rules = [],
    defaultSlaDays = 7,
    canSetSensitive = false,
    onAddType,
    onUpdateType,
    onDeactivateType,
}: GrievanceTypesSectionProps) {
    const t = useTranslations('admin.taxonomy');
    const format = useFormatter();
    const headingId = useId();
    const [confirmingId, setConfirmingId] = useState<string | null>(null);
    const [editingId, setEditingId] = useState<string | null>(null);
    const [busyId, setBusyId] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);
    const canAdd = !!onAddType;
    const canEdit = !!onUpdateType;
    const canDeactivate = !!onDeactivateType;

    const dayLabel = (month: number, day: number) =>
        format.dateTime(new Date(2001, month - 1, day), { month: 'short', day: 'numeric' });

    const urgencySummary = (rule: SlaRuleRecord) => {
        const season =
            rule.start_month && rule.start_day && rule.end_month && rule.end_day
                ? `${dayLabel(rule.start_month, rule.start_day)} – ${dayLabel(rule.end_month, rule.end_day)}`
                : t('allYear');
        return `${season} · ${t('ruleDays', { days: rule.sla_days })}`;
    };

    const handleDeactivate = async (id: string) => {
        if (!onDeactivateType) return;
        setBusyId(id);
        setError(null);
        try {
            await onDeactivateType(id);
            setConfirmingId(null);
        } catch (err) {
            setError(
                describeSaveError(err, {
                    auth: t('authError'),
                    forbidden: t('forbiddenError'),
                    connection: t('connectionError'),
                    fallback: t('saveFailed'),
                })
            );
        } finally {
            setBusyId(null);
        }
    };

    return (
        <section aria-labelledby={`${headingId}-heading`} className="bg-white border border-gray-200 rounded-xl p-6 mb-6">
            <h4 id={`${headingId}-heading`} className="text-[11px] font-bold text-gray-400 tracking-widest uppercase mb-4">
                {t('grievanceTypesHeading')}
            </h4>

            {types.length === 0 ? (
                <p className="text-sm text-gray-500 mb-4">{t('noGrievanceTypes')}</p>
            ) : (
                <ul className="flex flex-col divide-y divide-gray-100 mb-4">
                    {types.map((type) => {
                        const rule = urgentRuleOf(rules, type.grievance_type_id);
                        if (editingId === type.grievance_type_id && onUpdateType) {
                            return (
                                <li key={type.grievance_type_id} className="py-3">
                                    <GrievanceTypeForm
                                        mode="edit"
                                        initial={{
                                            typeName: type.type_name,
                                            isSensitive: !!type.is_sensitive,
                                            urgency: rule ? urgencyFromRule(rule) : null,
                                        }}
                                        defaultSlaDays={defaultSlaDays}
                                        canSetSensitive={canSetSensitive}
                                        onSubmit={async (result) => {
                                            await onUpdateType(type.grievance_type_id, result, rule);
                                            setEditingId(null);
                                        }}
                                        onCancel={() => setEditingId(null)}
                                    />
                                </li>
                            );
                        }
                        return (
                            <li key={type.grievance_type_id} className="flex items-center justify-between gap-3 py-2">
                                <div className="flex min-w-0 flex-col gap-0.5">
                                    <span className="flex flex-wrap items-center gap-2 text-sm text-gray-800">
                                        {type.type_name}
                                        {type.is_sensitive && (
                                            <span className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2 py-0.5 text-[11px] font-semibold text-rose-600">
                                                <ShieldAlert className="w-3 h-3" aria-hidden="true" />
                                                {t('sensitiveBadge')}
                                            </span>
                                        )}
                                        {rule && (
                                            <span className="inline-flex items-center gap-1 rounded-full border border-orange-200 bg-orange-50 px-2 py-0.5 text-[11px] font-semibold text-orange-600">
                                                <Flame className="w-3 h-3" aria-hidden="true" />
                                                {t('urgentBadge')}
                                            </span>
                                        )}
                                    </span>
                                    {rule && <span className="text-xs text-gray-500">{urgencySummary(rule)}</span>}
                                </div>
                                {(canEdit || canDeactivate) &&
                                    (confirmingId === type.grievance_type_id ? (
                                        <span className="flex items-center gap-2">
                                            <span className="text-xs text-gray-500">{t('deactivateTypeConfirm')}</span>
                                            <button
                                                type="button"
                                                disabled={busyId === type.grievance_type_id}
                                                onClick={() => void handleDeactivate(type.grievance_type_id)}
                                                className="px-3 py-1 text-xs font-bold text-white bg-red-600 rounded-md hover:bg-red-700 disabled:opacity-50"
                                            >
                                                {t('deactivate')}
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => setConfirmingId(null)}
                                                className="px-3 py-1 text-xs font-semibold text-gray-700 border border-gray-200 rounded-md hover:bg-gray-50"
                                            >
                                                {t('cancel')}
                                            </button>
                                        </span>
                                    ) : (
                                        <span className="flex items-center gap-1">
                                            {canEdit && (
                                                <button
                                                    type="button"
                                                    aria-label={t('editTypeLabel', { name: type.type_name })}
                                                    onClick={() => {
                                                        setError(null);
                                                        setEditingId(type.grievance_type_id);
                                                    }}
                                                    className="p-1.5 rounded-md text-gray-400 hover:text-[#16A34A] hover:bg-green-50"
                                                >
                                                    <Pencil className="w-4 h-4" aria-hidden="true" />
                                                </button>
                                            )}
                                            {canDeactivate && (
                                                <button
                                                    type="button"
                                                    aria-label={t('deactivateTypeLabel', { name: type.type_name })}
                                                    onClick={() => setConfirmingId(type.grievance_type_id)}
                                                    className="p-1.5 rounded-md text-gray-400 hover:text-red-600 hover:bg-red-50"
                                                >
                                                    <X className="w-4 h-4" aria-hidden="true" />
                                                </button>
                                            )}
                                        </span>
                                    ))}
                            </li>
                        );
                    })}
                </ul>
            )}

            {canAdd && onAddType && (
                <div className="border-t border-gray-100 pt-4">
                    <GrievanceTypeForm
                        mode="add"
                        defaultSlaDays={defaultSlaDays}
                        canSetSensitive={canSetSensitive}
                        onSubmit={onAddType}
                    />
                </div>
            )}

            {error && (
                <p role="alert" className="mt-3 text-xs font-medium text-red-600">
                    {error}
                </p>
            )}
        </section>
    );
}
