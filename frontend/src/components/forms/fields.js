import { human, termLabel } from '../../utils/format.js';

// Field specs used by <FormEditor>. A spec is a plain object:
// { name, label, type, required, max, min, maxValue, help, options, numeric, value }
// Types: text, email, password, number, date, time, datetime, textarea,
//        lines (one per line -> array), ids (comma separated -> number[]),
//        select, multi, checkbox, meetings.

export const F = (name, label, type = 'text', extra = {}) =>
  ({ name, label, type, ...extra });

export const choice = (name, label, options, extra = {}) =>
  F(name, label, 'select', { options, ...extra });

export const check = (name, label, value = false) =>
  F(name, label, 'checkbox', { value, required: false });

export const num = (name, label, extra = {}) =>
  F(name, label, 'number', { min: 0, ...extra });

export const opt = (name, label, type = 'text', extra = {}) =>
  F(name, label, type, { required: false, ...extra });

export const idList = (name, label) =>
  opt(name, label, 'ids', { help: 'Enter record numbers separated by commas.' });

export const termOptions = terms => terms.map(term => [term.id, termLabel(term)]);

export const departmentOptions = departments => departments.map(department => [
  department.id,
  `${department.code} · ${department.name}`
]);

/** Normalises a select option to [value, label]. */
export const optionPair = option =>
  Array.isArray(option) ? option : [option, human(option)];

let meetingKey = 0;
export const newMeeting = (value = {}) => ({
  key: ++meetingKey,
  weekday: value.weekday == null ? '' : String(value.weekday),
  start_time: value.start_time ?? '',
  end_time: value.end_time ?? '',
  room: value.room ?? ''
});

/** API value -> what the input element shows. */
export function toRaw(field, value) {
  value = value ?? field.value ?? '';

  switch (field.type) {
    case 'checkbox':
      return !!value;
    case 'multi':
      return (value || []).map(item => String(item?.id ?? item));
    case 'meetings':
      return (Array.isArray(value) ? value : []).map(newMeeting);
    case 'datetime': {
      if (!value) return '';
      const parsed = new Date(value);
      return new Date(parsed.getTime() - parsed.getTimezoneOffset() * 60000)
        .toISOString()
        .slice(0, 16);
    }
    case 'ids':
      return Array.isArray(value)
        ? value.map(item => item?.id ?? item).join(', ')
        : String(value);
    case 'lines':
      return Array.isArray(value) ? value.join('\n') : String(value);
    default:
      return String(value);
  }
}

/** Input value -> value sent to the API. Throws on invalid id lists. */
export function fromRaw(field, raw) {
  switch (field.type) {
    case 'checkbox':
      return !!raw;
    case 'multi':
      return raw.map(Number);
    case 'meetings':
      return raw.map(meeting => ({
        weekday: meeting.weekday === '' ? null : Number(meeting.weekday),
        start_time: meeting.start_time,
        end_time: meeting.end_time,
        room: meeting.room
      }));
    default:
      break;
  }

  if (field.type === 'number' || field.numeric) {
    return raw === '' ? null : Number(raw);
  }

  if (field.type === 'date' && !raw) return null;
  if (field.type === 'datetime') return raw ? new Date(raw).toISOString() : null;

  if (field.type === 'lines') {
    return raw.split('\n').map(line => line.trim()).filter(Boolean);
  }

  if (field.type === 'ids') {
    if (!raw.trim()) return [];
    const ids = raw.split(',').map(item => Number(item.trim()));
    if (ids.some(id => !Number.isInteger(id) || id < 1)) {
      throw new Error(field.label + ': use positive record numbers separated by commas.');
    }
    return ids;
  }

  return raw;
}
