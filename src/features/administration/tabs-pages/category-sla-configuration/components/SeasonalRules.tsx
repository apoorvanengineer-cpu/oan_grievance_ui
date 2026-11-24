"use client";

import { useId, useState } from 'react';
import { useFormatter, useTranslations } from 'next-intl';
import { Flame, Pencil, Plus, Save, X } from 'lucide-react';
import { describeSaveError } from './apiErrorMessage';
import type { SlaRuleRecord } from './slaRuleTypes';
import { emptyUrgency, parseUrgency, urgencyFromRule, type UrgencyFormState, type UrgencyInput } from './typeUrgency';

/** What the form saves: a category-wide rule always has a season, since the base rule already covers all year. */
export interface SeasonRuleInput extends UrgencyInput {
    label: string | null;
    isUrgent: boolean;
}

interface SeasonalRulesProps {
    /** The category's SLA rules; the category-wide seasonal ones are picked out here. */
    rules: SlaRuleRecord[];
    /** The category's SLA days: where a new rule starts from. */
    defaultSlaDays: number;
    /** Absent when the viewer can't change SLA rules (a Review Officer): the list is read-only. */
    onSave?: (rule: SlaRuleRecord | undefined, input: SeasonRuleInput) => Promise<void>;
    onDelete?: (rule: SlaRuleRecord) => Promise<void>;
}

const MONTHS = Array.from({ length: 12 }, (_, index) => index + 1);

const fieldClass =
    'bg-white border border-gray-200 rounded-lg py-2 px-3 text-sm text-gray-800 focus:outline-none focus:ring-2 focus:ring-[#16A34A] focus:border-transparent';

/** A rule for the whole category in some season: not for one type, and not an escalation rung's days. */
export const isSeasonalCategoryRule = (rule: SlaRuleRecord) => !rule.is_base && !rule.role_level && !rule.grievance_type;

interface RuleFormState extends UrgencyFormState {
    label: string;
    isUrgent: boolean;
}

function formFor(rule: SlaRuleRecord | undefined, defaultSlaDays: number): RuleFormState {
    if (rule) return { ...urgencyFromRule(rule), allYear: false, label: rule.rule_label ?? '', isUrgent: rule.is_urgent };
    // A new rule starts with the Ethiopian dry season as a visible example of the shape; the admin changes it.
    return { ...emptyUrgency(defaultSlaDays), allYear: false, startMonth: '10', startDay: '1', endMonth: '4', endDay: '30', label: '', isUrgent: true };
}

/**
 * A category's seasonal rules: its SLA days, and whether its cases are urgent, during a season that comes
 * round every year. They sit with the category's SLA settings because they change that SLA for a time. A
 * grievance type's own urgent handling (set on the type) wins over them where both apply.
 */
export function SeasonalRules({ rules, defaultSlaDays, onSave, onDelete }: SeasonalRulesProps) {
    const t = useTranslations('admin.taxonomy');
    const format = useFormatter();
    const id = useId();
    const seasonal = rules.filter(isSeasonalCategoryRule);
    // `null` closed, `'new'` adding, a rule name editing it.
    const [editing, setEditing] = useState<string | null>(null);
    const [form, setForm] = useState<RuleFormState>(() => formFor(undefined, defaultSlaDays));
    const [confirmingId, setConfirmingId] = useState<string | null>(null);
    const [isSaving, setIsSaving] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const canManage = !!onSave;

    const dayLabel = (month: number, day: number) =>
        format.dateTime(new Date(2001, month - 1, day), { month: 'short', day: 'numeric' });
    const monthLabel = (month: number) => format.dateTime(new Date(2001, month - 1, 1), { month: 'long' });
    const describe = (err: unknown) =>
        describeSaveError(err, {
            auth: t('authError'),
            forbidden: t('forbiddenError'),
            connection: t('connectionError'),
            fallback: t('saveFailed'),
        });
    const patch = (changes: Partial<RuleFormState>) => setForm((current) => ({ ...current, ...changes }));

    const open = (rule: SlaRuleRecord | undefined) => {
        setForm(formFor(rule, defaultSlaDays));
        setError(null);
        setEditing(rule?.name ?? 'new');
    };

    const handleSave = async () => {
        if (!onSave) return;
        const parsed = parseUrgency({ ...form, allYear: false });
        if (!parsed.ok) {
            setError(parsed.error === 'slaDays' ? t('slaDaysInvalid') : t('windowInvalid'));
            return;
        }
        setIsSaving(true);
        setError(null);
        try {
            const current = seasonal.find((rule) => rule.name === editing);
            await onSave(current, { ...parsed.value, label: form.label.trim() || null, isUrgent: form.isUrgent });
            setEditing(null);
        } catch (err) {
            setError(describe(err));
        } finally {
            setIsSaving(false);
        }
    };

    const handleDelete = async (rule: SlaRuleRecord) => {
        if (!onDelete) return;
        setIsSaving(true);
        setError(null);
        try {
            await onDelete(rule);
            setConfirmingId(null);
        } catch (err) {
            setError(describe(err));
        } finally {
            setIsSaving(false);
        }
    };

    return (
        <div className="mt-6 border-t border-gray-200 pt-5" aria-labelledby={`${id}-heading`} role="group">
            <div className="flex items-start justify-between gap-3">
                <div>
                    <h4 id={`${id}-heading`} className="text-sm font-medium text-gray-800">
                        {t('seasonRulesHeading')}
                    </h4>
                    <p className="text-[11px] text-gray-500">{t('seasonRulesHint')}</p>
                </div>
                {canManage && editing === null && (
                    <button
                        type="button"
                        onClick={() => open(undefined)}
                        className="shrink-0 px-3 py-1.5 text-xs font-bold text-white bg-[#16A34A] rounded-lg hover:bg-[#10883c] flex items-center gap-1.5"
                    >
                        <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                        {t('newRule')}
                    </button>
                )}
            </div>

            {seasonal.length === 0 && editing !== 'new' ? (
                <p className="mt-3 text-xs text-gray-500">{t('noSeasonRules')}</p>
            ) : (
                <ul className="mt-3 flex flex-col divide-y divide-gray-200">
                    {seasonal.map((rule) =>
                        editing === rule.name ? null : (
                            <li key={rule.name} className="flex flex-wrap items-center justify-between gap-3 py-2">
                                <div className="flex min-w-0 flex-col gap-0.5">
                                    <span className="flex flex-wrap items-center gap-2 text-sm text-gray-800">
                                        {rule.rule_label || t('unnamedRule')}
                                        {rule.is_urgent && (
                                            <span className="inline-flex items-center gap-1 rounded-full border border-orange-200 bg-orange-50 px-2 py-0.5 text-[11px] font-semibold text-orange-600">
                                                <Flame className="w-3 h-3" aria-hidden="true" />
                                                {t('urgentBadge')}
                                            </span>
                                        )}
                                    </span>
                                    <span className="text-xs text-gray-500">
                                        {rule.start_month && rule.start_day && rule.end_month && rule.end_day
                                            ? `${dayLabel(rule.start_month, rule.start_day)} – ${dayLabel(rule.end_month, rule.end_day)}`
                                            : t('allYear')}
                                        {' · '}
                                        {t('ruleDays', { days: rule.sla_days })}
                                    </span>
                                </div>
                                {canManage &&
                                    (confirmingId === rule.name ? (
                                        <span className="flex items-center gap-2">
                                            <span className="text-xs text-gray-500">{t('deleteRuleConfirm')}</span>
                                            <button
                                                type="button"
                                                disabled={isSaving}
                                                onClick={() => void handleDelete(rule)}
                                                className="px-3 py-1 text-xs font-bold text-white bg-red-600 rounded-md hover:bg-red-700 disabled:opacity-50"
                                            >
                                                {t('deleteRule')}
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => setConfirmingId(null)}
                                                className="px-3 py-1 text-xs font-semibold text-gray-700 border border-gray-200 rounded-md hover:bg-white"
                                            >
                                                {t('cancel')}
                                            </button>
                                        </span>
                                    ) : (
                                        <span className="flex items-center gap-1">
                                            <button
                                                type="button"
                                                aria-label={t('editRuleLabel', { name: rule.rule_label || t('unnamedRule') })}
                                                onClick={() => open(rule)}
                                                className="p-1.5 rounded-md text-gray-400 hover:text-[#16A34A] hover:bg-green-50"
                                            >
                                                <Pencil className="w-4 h-4" aria-hidden="true" />
                                            </button>
                                            <button
                                                type="button"
                                                aria-label={t('deleteRuleLabel', { name: rule.rule_label || t('unnamedRule') })}
                                                onClick={() => setConfirmingId(rule.name)}
                                                className="p-1.5 rounded-md text-gray-400 hover:text-red-600 hover:bg-red-50"
                                            >
                                                <X className="w-4 h-4" aria-hidden="true" />
                                            </button>
                                        </span>
                                    ))}
                            </li>
                        )
                    )}
                </ul>
            )}

            {canManage && editing !== null && (
                <div className="mt-3 flex flex-col gap-3 rounded-lg border border-gray-200 bg-white p-4">
                    <div className="grid gap-3 sm:grid-cols-2">
                        <label className="flex flex-col gap-1 text-xs text-gray-600">
                            {t('ruleNameLabel')}
                            <input
                                type="text"
                                value={form.label}
                                maxLength={140}
                                onChange={(e) => patch({ label: e.target.value })}
                                placeholder={t('ruleNamePlaceholder')}
                                className={fieldClass}
                            />
                        </label>
                        <label className="flex flex-col gap-1 text-xs text-gray-600">
                            {t('ruleSlaDays')}
                            <input
                                type="number"
                                min={1}
                                value={form.slaDays}
                                onChange={(e) => patch({ slaDays: e.target.value })}
                                className={fieldClass}
                            />
                        </label>
                    </div>

                    <div className="grid gap-3 sm:grid-cols-2">
                        <div className="flex flex-col gap-1 text-xs text-gray-600">
                            <span>{t('windowStart')}</span>
                            <div className="flex gap-2">
                                <select aria-label={t('windowStartMonth')} value={form.startMonth} onChange={(e) => patch({ startMonth: e.target.value })} className={`${fieldClass} flex-1`}>
                                    {MONTHS.map((month) => (
                                        <option key={month} value={month}>
                                            {monthLabel(month)}
                                        </option>
                                    ))}
                                </select>
                                <input type="number" min={1} max={31} aria-label={t('windowStartDay')} value={form.startDay} onChange={(e) => patch({ startDay: e.target.value })} className={`${fieldClass} w-20`} />
                            </div>
                        </div>
                        <div className="flex flex-col gap-1 text-xs text-gray-600">
                            <span>{t('windowEnd')}</span>
                            <div className="flex gap-2">
                                <select aria-label={t('windowEndMonth')} value={form.endMonth} onChange={(e) => patch({ endMonth: e.target.value })} className={`${fieldClass} flex-1`}>
                                    {MONTHS.map((month) => (
                                        <option key={month} value={month}>
                                            {monthLabel(month)}
                                        </option>
                                    ))}
                                </select>
                                <input type="number" min={1} max={31} aria-label={t('windowEndDay')} value={form.endDay} onChange={(e) => patch({ endDay: e.target.value })} className={`${fieldClass} w-20`} />
                            </div>
                        </div>
                    </div>

                    <label className="flex items-center gap-2 text-xs text-gray-600">
                        <input type="checkbox" checked={form.isUrgent} onChange={(e) => patch({ isUrgent: e.target.checked })} className="h-4 w-4 accent-[#16A34A]" />
                        {t('urgentLabel')}
                    </label>

                    <div className="flex gap-2">
                        <button
                            type="button"
                            disabled={isSaving}
                            onClick={() => void handleSave()}
                            className="px-4 py-2 text-sm font-bold text-white bg-[#16A34A] rounded-lg hover:bg-[#10883c] flex items-center gap-1.5 disabled:opacity-50"
                        >
                            <Save className="w-4 h-4" aria-hidden="true" />
                            {t('saveRule')}
                        </button>
                        <button
                            type="button"
                            onClick={() => setEditing(null)}
                            className="px-4 py-2 text-sm font-semibold text-gray-700 border border-gray-200 rounded-lg hover:bg-gray-50"
                        >
                            {t('cancel')}
                        </button>
                    </div>
                </div>
            )}

            {error && (
                <p role="alert" className="mt-3 text-xs font-medium text-red-600">
                    {error}
                </p>
            )}
        </div>
    );
}
