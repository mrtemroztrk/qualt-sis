import { t, useLanguage } from '../../i18n/language.js';
import { optionPair } from './fields.js';

/**
 * One labelled input built from a field spec (see fields.js).
 * `value` is the raw input value; `onChange` receives the new raw value.
 */
export default function Field({ field, value, onChange, error, disabled, required }) {
  useLanguage();
  const isCheckbox = field.type === 'checkbox';
  const isRequired = required ?? (
    field.required !== false && !isCheckbox && field.type !== 'multi'
  );

  const common = {
    name: field.name,
    required: isRequired,
    disabled,
    'aria-invalid': error ? 'true' : undefined
  };
  if (field.max) common.maxLength = field.max;

  // step="any" lets number fields accept decimals such as 85.5 or a 0.01 minimum.
  const numberProps = field.type === 'number' ? { step: 'any' } : {};
  if (field.min !== undefined) numberProps.min = field.min;
  if (field.maxValue !== undefined) numberProps.max = field.maxValue;

  let input;

  if (field.type === 'select' || field.type === 'multi') {
    const multiple = field.type === 'multi';
    input = (
      <select
        {...common}
        multiple={multiple}
        value={value}
        onChange={event => onChange(
          multiple
            ? [...event.target.selectedOptions].map(option => option.value)
            : event.target.value
        )}
      >
        {!multiple && <option value="">{t("Choose…")}</option>}
        {(field.options || []).map(option => {
          const [optionValue, optionLabel] = optionPair(option);
          return (
            <option key={optionValue} value={String(optionValue)}>
              {['weekday', 'season', 'audience', 'kind', 'role', 'visibility', 'status'].includes(field.name)
                ? t(optionLabel) : optionLabel}
            </option>
          );
        })}
      </select>
    );
  } else if (['textarea', 'lines', 'ids'].includes(field.type)) {
    input = (
      <textarea
        {...common}
        value={value}
        onChange={event => onChange(event.target.value)}
      />
    );
  } else if (isCheckbox) {
    input = (
      <input
        {...common}
        type="checkbox"
        checked={!!value}
        onChange={event => onChange(event.target.checked)}
      />
    );
  } else {
    input = (
      <input
        {...common}
        {...numberProps}
        type={field.type === 'datetime' ? 'datetime-local' : field.type}
        value={value}
        onChange={event => onChange(event.target.value)}
      />
    );
  }

  return (
    <label className={(isCheckbox ? 'check' : 'field') +
      (field.wide || ['textarea', 'lines', 'ids', 'multi'].includes(field.type) ? ' wide' : '')}>
      {isCheckbox ? <>{input}<span>{t(field.label)}</span></> : <><span>{t(field.label)}</span>{input}</>}
      {field.help && <small className="help">{t(field.help)}</small>}
      <small className="field-error">{t(error)}</small>
    </label>
  );
}
