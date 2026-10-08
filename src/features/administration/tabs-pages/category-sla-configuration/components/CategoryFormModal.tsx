"use client";

import { useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { z } from 'zod';
import { Button } from '@/components/ui/Button';
import { ErrorAlert } from '@/components/ui/ErrorAlert';
import { Field, FormShell, inputClass } from './FormShell';
import {
  TICKET_CODE_PATTERN,
  type ServiceCategoryRecord,
  type UpdateServiceCategoryPayload,
} from './taxonomyTypes';

export interface CategoryFormModalProps {
  category: ServiceCategoryRecord;
  onUpdate: (category: string, payload: UpdateServiceCategoryPayload) => Promise<unknown>;
  onClose: () => void;
}

/**
 * Edit a service category. Sends only the fields that changed (the service
 * refuses an empty body, a locked code, and un-defaulting). Adding one is
 * `AddCategoryModal`.
 */
export function CategoryFormModal({ category, onUpdate, onClose }: CategoryFormModalProps) {
  const t = useTranslations('admin.taxonomy');
  const nameRef = useRef<HTMLInputElement>(null);
  const codeRef = useRef<HTMLInputElement>(null);

  const [name, setName] = useState(category.category_name);
  const [code, setCode] = useState(category.code);
  const [sortOrder, setSortOrder] = useState(String(category.sort_order));
  const [isActive, setIsActive] = useState(category.is_active);
  const [isDefault, setIsDefault] = useState(category.is_default);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<{ name?: string; code?: string; sortOrder?: string }>({});

  useEffect(() => {
    nameRef.current?.focus();
  }, []);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();

    const schema = z.object({
      name: z.string().trim().min(1, t('nameRequired')).max(140, t('nameTooLong')),
      code: z.string().regex(TICKET_CODE_PATTERN, t('codeInvalid')),
      sortOrder: z
        .string()
        .trim()
        .refine((v) => v === '' || /^\d+$/.test(v), t('sortOrderInvalid')),
    });
    const parsed = schema.safeParse({ name, code: code.trim().toUpperCase(), sortOrder });
    if (!parsed.success) {
      const errors: typeof fieldErrors = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0] as keyof typeof fieldErrors;
        if (key && !errors[key]) errors[key] = issue.message;
      }
      setFieldErrors(errors);
      if (errors.name) nameRef.current?.focus();
      else if (errors.code) codeRef.current?.focus();
      return;
    }

    setFieldErrors({});
    setIsSaving(true);
    setError(null);
    const values = {
      category_name: parsed.data.name.trim(),
      code: parsed.data.code,
      sort_order: parsed.data.sortOrder === '' ? undefined : Number(parsed.data.sortOrder),
    };
    try {
      const changes: UpdateServiceCategoryPayload = {};
      if (values.category_name !== category.category_name) changes.category_name = values.category_name;
      if (!category.code_locked && values.code !== category.code) changes.code = values.code;
      if (values.sort_order !== undefined && values.sort_order !== category.sort_order) {
        changes.sort_order = values.sort_order;
      }
      if (isActive !== category.is_active) changes.is_active = isActive;
      if (isDefault && !category.is_default) changes.is_default = true;
      if (Object.keys(changes).length > 0) await onUpdate(category.category_name, changes);
      onClose();
    } catch (err) {
      setError(err instanceof Error && err.message ? err.message : t('saveFailed'));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <FormShell title={t('editCategoryTitle')} closeLabel={t('close')} onClose={onClose}>
      <form onSubmit={handleSubmit} className="p-6 flex flex-col gap-4" noValidate>
        {error && <ErrorAlert>{error}</ErrorAlert>}

        <Field label={t('categoryName')} required error={fieldErrors.name}>
          {(id, describedBy) => (
            <input
              id={id}
              ref={nameRef}
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (fieldErrors.name) setFieldErrors((p) => ({ ...p, name: undefined }));
              }}
              aria-describedby={describedBy}
              aria-invalid={!!fieldErrors.name}
              className={inputClass(!!fieldErrors.name)}
            />
          )}
        </Field>

        <div className="grid grid-cols-2 gap-4">
          <Field
            label={t('ticketCode')}
            required
            error={fieldErrors.code}
            hint={category.code_locked ? t('codeLocked') : t('codeHint')}
          >
            {(id, describedBy) => (
              <input
                id={id}
                ref={codeRef}
                value={code}
                maxLength={3}
                disabled={category.code_locked}
                onChange={(e) => {
                  setCode(e.target.value.toUpperCase());
                  if (fieldErrors.code) setFieldErrors((p) => ({ ...p, code: undefined }));
                }}
                aria-describedby={describedBy}
                aria-invalid={!!fieldErrors.code}
                className={`${inputClass(!!fieldErrors.code)} font-mono uppercase`}
              />
            )}
          </Field>
          <Field label={t('sortOrder')} error={fieldErrors.sortOrder}>
            {(id, describedBy) => (
              <input
                id={id}
                inputMode="numeric"
                value={sortOrder}
                onChange={(e) => setSortOrder(e.target.value)}
                aria-describedby={describedBy}
                aria-invalid={!!fieldErrors.sortOrder}
                className={inputClass(!!fieldErrors.sortOrder)}
              />
            )}
          </Field>
        </div>

        <label className="flex items-center gap-2 text-sm font-medium text-gray-700">
          <input
            type="checkbox"
            checked={isActive}
            // The default category is always active.
            disabled={isDefault}
            onChange={(e) => setIsActive(e.target.checked)}
            className="h-4 w-4 accent-emerald-600"
          />
          {t('active')}
        </label>

        <div>
          <label className="flex items-center gap-2 text-sm font-medium text-gray-700">
            <input
              type="checkbox"
              checked={isDefault}
              // Un-defaulting is refused by the service: promote another category instead.
              disabled={category.is_default}
              onChange={(e) => {
                setIsDefault(e.target.checked);
                if (e.target.checked) setIsActive(true);
              }}
              className="h-4 w-4 accent-emerald-600"
            />
            {t('defaultCategory')}
          </label>
          <p className="mt-1 ml-6 text-xs text-gray-500">
            {category.is_default ? t('defaultLocked') : t('defaultHint')}
          </p>
        </div>

        <div className="flex justify-end gap-3 pt-2">
          <Button type="button" variant="ghost" onClick={onClose}>{t('cancel')}</Button>
          <Button type="submit" isLoading={isSaving}>{t('save')}</Button>
        </div>
      </form>
    </FormShell>
  );
}
