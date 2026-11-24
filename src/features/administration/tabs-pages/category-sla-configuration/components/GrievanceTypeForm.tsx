"use client";

import { useId, useState } from 'react';
import { useFormatter, useTranslations } from 'next-intl';
import { Plus, Save } from 'lucide-react';
import { z } from 'zod';
import { describeSaveError } from './apiErrorMessage';
import { emptyUrgency, parseUrgency, type TypeFormResult, type UrgencyFormState } from './typeUrgency';

export interface TypeFormInitial {
    typeName: string;
    isSensitive: boolean;
    /** Null when the type has no urgent handling. */
    urgency: UrgencyFormState | null;
}

interface GrievanceTypeFormProps {
    /** Absent when adding a type. */
    initial?: TypeFormInitial;
    /** The category's SLA days: where new urgent handling starts from. */
    defaultSlaDays: number;
    /** Only an administrator may mark a type Sensitive; the service refuses it from anyone else. */
    canSetSensitive: boolean;
    mode: 'add' | 'edit';
    onSubmit: (result: TypeFormResult) => Promise<void>;
    onCancel?: () => void;
}

const MONTHS = Array.from({ length: 12 }, (_, index) => index + 1);

const fieldClass =
    'bg-white border border-gray-200 rounded-lg py-2 px-3 text-sm text-gray-800 focus:outline-none focus:ring-2 focus:ring-[#16A34A] focus:border-transparent';

/**
 * The add and edit form of a grievance type: its name, whether it is Sensitive, and its Urgent handling.
 * Urgent handling is stored as the type's own SLA rule (its SLA days and an optional season), so
 * the flags live with the type they describe instead of in a section of their own.
 */
export function GrievanceTypeForm({ initial, defaultSlaDays, canSetSensitive, mode, onSubmit, onCancel }: GrievanceTypeFormProps) {
    const t = useTranslations('admin.taxonomy');
    const format = useFormatter();
    const id = useId();
    const [typeName, setTypeName] = useState(initial?.typeName ?? '');
    const [isSensitive, setIsSensitive] = useState(initial?.isSensitive ?? false);
    const [urgent, setUrgent] = useState<UrgencyFormState | null>(initial?.urgency ?? null);
    const [isSaving, setIsSaving] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const monthLabel = (month: number) => format.dateTime(new Date(2001, month - 1, 1), { month: 'long' });
    const setUrgency = (patch: Partial<UrgencyFormState>) => setUrgent((current) => (current ? { ...current, ...patch } : current));

    const handleSubmit = async () => {
        const name = z.string().trim().min(1, t('typeRequired')).max(140, t('nameTooLong')).safeParse(typeName);
        if (!name.success) {
            setError(name.error.issues[0]?.message ?? t('typeRequired'));
            return;
        }
        let urgency: TypeFormResult['urgency'] = null;
        if (urgent) {
            const parsed = parseUrgency(urgent);
            if (!parsed.ok) {
                setError(parsed.error === 'slaDays' ? t('slaDaysInvalid') : t('windowInvalid'));
                return;
            }
            urgency = parsed.value;
        }
        setIsSaving(true);
        setError(null);
        try {
            await onSubmit({ typeName: name.data, isSensitive, urgency });
            if (mode === 'add') {
                setTypeName('');
                setIsSensitive(false);
                setUrgent(null);
            }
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
            setIsSaving(false);
        }
    };

    return (
        <div className="flex flex-col gap-3">
            <div className="flex flex-col gap-1">
                <label htmlFor={`${id}-name`} className="text-sm font-medium text-gray-800">
                    {mode === 'add' ? t('addGrievanceTypeLabel') : t('typeNameLabel')}
                </label>
                <input
                    id={`${id}-name`}
                    type="text"
                    value={typeName}
                    maxLength={140}
                    onChange={(e) => setTypeName(e.target.value)}
                    onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                            e.preventDefault();
                            void handleSubmit();
                        }
                    }}
                    placeholder={t('grievanceTypePlaceholder')}
                    className={fieldClass}
                />
            </div>

            {canSetSensitive && (
                <label className="flex items-start gap-2 text-sm text-gray-700">
                    <input
                        type="checkbox"
                        checked={isSensitive}
                        onChange={(e) => setIsSensitive(e.target.checked)}
                        className="mt-0.5 h-4 w-4 accent-[#16A34A]"
                    />
                    <span>
                        {t('sensitiveLabel')}
                        <span className="block text-xs text-gray-500">{t('sensitiveHint')}</span>
                    </span>
                </label>
            )}

            <div className="flex flex-col gap-3">
                <label className="flex items-start gap-2 text-sm text-gray-700">
                    <input
                        type="checkbox"
                        checked={urgent !== null}
                        onChange={(e) => setUrgent(e.target.checked ? emptyUrgency(defaultSlaDays) : null)}
                        className="mt-0.5 h-4 w-4 accent-[#16A34A]"
                    />
                    <span>
                        {t('urgentHandling')}
                        <span className="block text-xs text-gray-500">{t('urgentHandlingHint')}</span>
                    </span>
                </label>

                {urgent && (
                    <div className="flex flex-col gap-3 rounded-lg border border-gray-100 bg-gray-50 p-3">
                        <label className="flex max-w-[12rem] flex-col gap-1 text-xs text-gray-600">
                            {t('ruleSlaDays')}
                            <input
                                type="number"
                                min={1}
                                value={urgent.slaDays}
                                onChange={(e) => setUrgency({ slaDays: e.target.value })}
                                className={fieldClass}
                            />
                        </label>

                        <label className="flex items-center gap-2 text-xs text-gray-600">
                            <input
                                type="checkbox"
                                checked={urgent.allYear}
                                onChange={(e) => setUrgency({ allYear: e.target.checked })}
                                className="h-4 w-4 accent-[#16A34A]"
                            />
                            {t('ruleAllYear')}
                        </label>

                        {!urgent.allYear && (
                            <div className="grid gap-3 sm:grid-cols-2">
                                <div className="flex flex-col gap-1 text-xs text-gray-600">
                                    <span>{t('windowStart')}</span>
                                    <div className="flex gap-2">
                                        <select
                                            aria-label={t('windowStartMonth')}
                                            value={urgent.startMonth}
                                            onChange={(e) => setUrgency({ startMonth: e.target.value })}
                                            className={`${fieldClass} flex-1`}
                                        >
                                            {MONTHS.map((month) => (
                                                <option key={month} value={month}>
                                                    {monthLabel(month)}
                                                </option>
                                            ))}
                                        </select>
                                        <input
                                            type="number"
                                            min={1}
                                            max={31}
                                            aria-label={t('windowStartDay')}
                                            value={urgent.startDay}
                                            onChange={(e) => setUrgency({ startDay: e.target.value })}
                                            className={`${fieldClass} w-20`}
                                        />
                                    </div>
                                </div>
                                <div className="flex flex-col gap-1 text-xs text-gray-600">
                                    <span>{t('windowEnd')}</span>
                                    <div className="flex gap-2">
                                        <select
                                            aria-label={t('windowEndMonth')}
                                            value={urgent.endMonth}
                                            onChange={(e) => setUrgency({ endMonth: e.target.value })}
                                            className={`${fieldClass} flex-1`}
                                        >
                                            {MONTHS.map((month) => (
                                                <option key={month} value={month}>
                                                    {monthLabel(month)}
                                                </option>
                                            ))}
                                        </select>
                                        <input
                                            type="number"
                                            min={1}
                                            max={31}
                                            aria-label={t('windowEndDay')}
                                            value={urgent.endDay}
                                            onChange={(e) => setUrgency({ endDay: e.target.value })}
                                            className={`${fieldClass} w-20`}
                                        />
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>
                )}
            </div>

            <div className="flex gap-2">
                <button
                    type="button"
                    disabled={isSaving}
                    onClick={() => void handleSubmit()}
                    className="px-4 py-2 text-sm font-bold text-white bg-[#16A34A] rounded-lg hover:bg-[#10883c] flex items-center gap-1.5 disabled:opacity-50"
                >
                    {mode === 'add' ? <Plus className="w-4 h-4" aria-hidden="true" /> : <Save className="w-4 h-4" aria-hidden="true" />}
                    {mode === 'add' ? t('addType') : t('saveType')}
                </button>
                {onCancel && (
                    <button
                        type="button"
                        onClick={onCancel}
                        className="px-4 py-2 text-sm font-semibold text-gray-700 border border-gray-200 rounded-lg hover:bg-gray-50"
                    >
                        {t('cancel')}
                    </button>
                )}
            </div>

            {error && (
                <p role="alert" className="text-xs font-medium text-red-600">
                    {error}
                </p>
            )}
        </div>
    );
}
