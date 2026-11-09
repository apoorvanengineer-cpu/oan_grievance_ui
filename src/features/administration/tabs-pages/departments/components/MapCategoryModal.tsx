"use client";

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Save } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { ErrorAlert } from '@/components/ui/ErrorAlert';
import { Field, FormShell, inputClass } from '../../category-sla-configuration/components/FormShell';
import { describeSaveError } from '../../category-sla-configuration/components/apiErrorMessage';

export interface MapCategoryModalProps {
  department: string;
  /** Categories the department does not serve yet. */
  availableCategories: readonly string[];
  onMap: (category: string) => Promise<unknown>;
  onClose: () => void;
}

/** Opens one more existing service category in a department. */
export function MapCategoryModal({ department, availableCategories, onMap, onClose }: MapCategoryModalProps) {
  const t = useTranslations('admin.departments');
  const [category, setCategory] = useState('');
  const [fieldError, setFieldError] = useState<string | undefined>();
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!category) {
      setFieldError(t('categoryRequired'));
      return;
    }
    setFieldError(undefined);
    setIsSaving(true);
    setError(null);
    try {
      await onMap(category);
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
    <FormShell title={t('mapCategoryTitle', { department })} closeLabel={t('close')} onClose={onClose}>
      <form onSubmit={handleSubmit} className="p-6 flex flex-col gap-5" noValidate>
        {error && <ErrorAlert>{error}</ErrorAlert>}

        {availableCategories.length === 0 ? (
          <p className="text-sm text-gray-500">{t('noCategoriesToMap')}</p>
        ) : (
          <Field label={t('category')} required error={fieldError}>
            {(id, describedBy) => (
              <select
                id={id}
                value={category}
                onChange={(e) => {
                  setCategory(e.target.value);
                  setFieldError(undefined);
                }}
                aria-describedby={describedBy}
                aria-invalid={!!fieldError}
                className={inputClass(!!fieldError)}
              >
                <option value="">{t('selectCategory')}</option>
                {availableCategories.map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
              </select>
            )}
          </Field>
        )}

        <div className="flex justify-end gap-3 pt-4 border-t border-gray-200">
          <Button type="button" variant="outline" onClick={onClose} className="text-gray-700">
            {t('cancel')}
          </Button>
          {availableCategories.length > 0 && (
            <Button type="submit" isLoading={isSaving}>
              <Save className="w-4 h-4 mr-2" aria-hidden="true" />
              {t('mapCategory')}
            </Button>
          )}
        </div>
      </form>
    </FormShell>
  );
}
