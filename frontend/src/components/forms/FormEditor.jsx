import { t, useLanguage } from '../../i18n/language.js';
import { useEffect, useRef, useState } from 'react';
import Field from './Field.jsx';
import MeetingsField from './MeetingsField.jsx';
import { fromRaw, toRaw } from './fields.js';
import { UNAVAILABLE, messages } from '../../api/client.js';
import { current, getEpoch } from '../../api/session.js';

/**
 * Generic dialog form. Rendered by DialogContext.editor().
 *
 * options:
 *  - notice:     text shown above the fields
 *  - submit:     submit button label (default "Save")
 *  - validate:   (values) => void, may throw or adjust values
 *  - after:      (result) => void, runs after a successful save
 *                (default: reload the current page)
 *  - fieldProps: (raw) => ({ fieldName: { disabled, required, hidden } })
 *                hidden fields are not shown and are sent empty, like disabled ones
 *  - transform:  (raw) => raw, runs on every change
 */
export default function FormEditor({ fields, initial, save, options, onDone, onCancel }) {
  useLanguage();
  const [raw, setRaw] = useState(() =>
    Object.fromEntries(fields.map(field => [field.name, toRaw(field, initial?.[field.name])]))
  );
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const formRef = useRef(null);

  // Start typing in the first box rather than on the dialog's close button.
  useEffect(() => {
    formRef.current?.querySelector('input:not([type=checkbox]), select, textarea')?.focus();
  }, []);

  const dynamic = options.fieldProps ? options.fieldProps(raw) : {};

  const change = (name, value) => {
    setRaw(previous => {
      const next = { ...previous, [name]: value };
      return options.transform ? options.transform(next) : next;
    });
  };

  const submit = async event => {
    event.preventDefault();
    if (busy) return;

    const stamp = getEpoch();
    setMessage('');
    setErrors({});
    setBusy(true);

    let committed = false;

    try {
      const values = Object.fromEntries(
        fields.map(field => [
          field.name,
          (dynamic[field.name]?.disabled || dynamic[field.name]?.hidden) && field.type !== 'meetings'
            ? fromRaw(field, '')
            : fromRaw(field, raw[field.name])
        ])
      );

      if (options.validate) options.validate(values);

      const result = await save(values);
      committed = true;

      if (!current(stamp)) return;
      await onDone(result);
    } catch (error) {
      if (!current(stamp)) return;

      if (committed) {
        onDone(undefined, error);
      } else {
        setMessage(error.message || UNAVAILABLE);
        const fieldErrors = {};
        for (const [key, value] of Object.entries(error.data || {})) {
          if (fields.some(field => field.name === key && field.type !== 'meetings')) {
            fieldErrors[key] = messages(value);
          }
        }
        setErrors(fieldErrors);
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <form ref={formRef} onSubmit={submit}>
      {options.notice && <p className="notice">{options.notice}</p>}

      <div className="form-grid">
      {fields.filter(field => !dynamic[field.name]?.hidden).map(field => field.type === 'meetings'
        ? (
          <MeetingsField
            key={field.name}
            value={raw[field.name]}
            onChange={value => change(field.name, value)}
          />
        )
        : (
          <Field
            key={field.name}
            field={field}
            value={raw[field.name]}
            onChange={value => change(field.name, value)}
            error={errors[field.name]}
            disabled={dynamic[field.name]?.disabled}
            required={dynamic[field.name]?.required}
          />
        ))}
      </div>

      <p className="message" role="alert">{t(message)}</p>

      <div className="form-actions">
        <button type="button" onClick={onCancel}>{t("Cancel")}</button>
        <button className="primary" type="submit" disabled={busy}>
          {options.submit || t('Save')}
        </button>
      </div>
    </form>
  );
}
