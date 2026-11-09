"use client";

import { useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Save } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { ErrorAlert } from '@/components/ui/ErrorAlert';
import { Field, FormShell, inputClass } from '../../category-sla-configuration/components/FormShell';
import { describeSaveError } from '../../category-sla-configuration/components/apiErrorMessage';
import type { CreateDepartmentPayload } from '../api/departmentApi';

/** Matches the service's limit on a department's name (a Frappe Data column). */
const NAME_MAX_LENGTH = 140;

export interface OnboardDepartmentModalProps {
  onCreate: (payload: CreateDepartmentPayload) => Promise<unknown>;
  onClose: () => void;
}

/** Onboards a department from its name and an optional short name; categories are mapped to it afterwards. */
export function OnboardDepartmentModal({ onCreate, onClose }: OnboardDepartmentModalProps) {
  const t = useTranslations('admin.departments');
  const nameRef = useRef<HTMLInputElement>(null);
  const [name, setName] = useState('');
  const [shortName, setShortName] = useState('');
  const [nameError, setNameError] = useState<string | undefined>();
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    nameRef.current?.focus();
  }, []);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setNameError(t('departmentRequired'));
      nameRef.current?.focus();
      return;
    }
    setNameError(undefined);
    setIsSaving(true);
    setError(null);
    try {
      await onCreate({
        dept_name: trimmed,
        ...(shortName.trim() ? { short_name: shortName.trim() } : {}),
      });
      onClose();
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
    <FormShell title={t('onboardTitle')} closeLabel={t('close')} onClose={onClose}>
      <form onSubmit={handleSubmit} className="p-6 flex flex-col gap-5" noValidate>
        {error && <ErrorAlert>{error}</ErrorAlert>}

        <Field label={t('departmentName')} required error={nameError}>
          {(id, describedBy) => (
            <input
              id={id}
              ref={nameRef}
              value={name}
              maxLength={NAME_MAX_LENGTH}
              placeholder={t('departmentNamePlaceholder')}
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

        <Field label={t('shortName')}>
          {(id, describedBy) => (
            <input
              id={id}
              value={shortName}
              maxLength={NAME_MAX_LENGTH}
              placeholder={t('shortNamePlaceholder')}
              onChange={(e) => setShortName(e.target.value)}
              aria-describedby={describedBy}
              className={inputClass(false)}
            />
          )}
        </Field>

        <div className="flex justify-end gap-3 pt-4 border-t border-gray-200">
          <Button type="button" variant="outline" onClick={onClose} className="text-gray-700">
            {t('cancel')}
          </Button>
          <Button type="submit" isLoading={isSaving}>
            <Save className="w-4 h-4 mr-2" aria-hidden="true" />
            {t('onboardSave')}
          </Button>
        </div>
      </form>
    </FormShell>
  );
}
