"use client";

import { useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { z } from 'zod';
import { Button } from '@/components/ui/Button';
import { ErrorAlert } from '@/components/ui/ErrorAlert';
import { Field, FormShell, inputClass } from './FormShell';
import type {
  CreateGrievanceTypePayload,
  GrievanceTypeRecord,
  UpdateGrievanceTypePayload,
} from './taxonomyTypes';

export interface GrievanceTypeFormModalProps {
  /** The parent category; a type stays in the category it was created in. */
  serviceCategory: string;
  /** The type being edited; absent when adding one. */
  grievanceType?: GrievanceTypeRecord | null;
  onCreate: (payload: CreateGrievanceTypePayload) => Promise<unknown>;
  onUpdate: (grievanceType: string, payload: UpdateGrievanceTypePayload) => Promise<unknown>;
  onClose: () => void;
}

/** Add or rename a grievance type under one service category. */
export function GrievanceTypeFormModal({
  serviceCategory,
  grievanceType,
  onCreate,
  onUpdate,
  onClose,
}: GrievanceTypeFormModalProps) {
  const t = useTranslations('admin.taxonomy');
  const isEdit = !!grievanceType;
  const nameRef = useRef<HTMLInputElement>(null);
  const [name, setName] = useState(grievanceType?.type_name ?? '');
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [nameError, setNameError] = useState<string | undefined>();

  useEffect(() => {
    nameRef.current?.focus();
  }, []);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    const parsed = z.string().trim().min(1, t('nameRequired')).max(140, t('nameTooLong')).safeParse(name);
    if (!parsed.success) {
      setNameError(parsed.error.issues[0]?.message);
      nameRef.current?.focus();
      return;
    }

    setNameError(undefined);
    setIsSaving(true);
    setError(null);
    try {
      if (grievanceType) {
        if (parsed.data !== grievanceType.type_name) {
          await onUpdate(grievanceType.grievance_type_id, { type_name: parsed.data });
        }
      } else {
        await onCreate({ service_category: serviceCategory, type_name: parsed.data });
      }
      onClose();
    } catch (err) {
      setError(err instanceof Error && err.message ? err.message : t('saveFailed'));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <FormShell title={isEdit ? t('editTypeTitle') : t('addTypeTitle')} closeLabel={t('close')} onClose={onClose}>
      <form onSubmit={handleSubmit} className="p-6 flex flex-col gap-4" noValidate>
        {error && <ErrorAlert>{error}</ErrorAlert>}

        <Field label={t('parentCategory')} hint={t('parentCategoryHint')}>
          {(id, describedBy) => (
            <input id={id} aria-describedby={describedBy} value={serviceCategory} disabled className={inputClass()} />
          )}
        </Field>

        <Field label={t('typeName')} required error={nameError}>
          {(id, describedBy) => (
            <input
              id={id}
              ref={nameRef}
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (nameError) setNameError(undefined);
              }}
              aria-describedby={describedBy}
              aria-invalid={!!nameError}
              className={inputClass(!!nameError)}
            />
          )}
        </Field>

        <div className="flex justify-end gap-3 pt-2">
          <Button type="button" variant="ghost" onClick={onClose}>{t('cancel')}</Button>
          <Button type="submit" isLoading={isSaving}>{isEdit ? t('save') : t('addType')}</Button>
        </div>
      </form>
    </FormShell>
  );
}
