import { Card, DataTable } from '../../components/ui/basic.jsx';
import { check } from '../../components/forms/fields.js';

export const AUDIT =
  'Administrators can access feedback, identities, replies and sharing ' +
  'history for audit purposes, including withdrawn records. ' +
  'Anonymous feedback is not anonymous to administrators.';

export const CONDITIONS = [
  ['visible_to_students', 'Visible to students in this department'],
  ['visible_to_heads', 'Visible to heads of this department'],
  ['reveal_identity', 'Reveal the original student’s identity'],
  ['show_results_to_students', 'Show poll results to students'],
  ['show_comments_to_students', 'Show other students’ comments to students']
];

export const conditionFields = () => CONDITIONS.map(([key, label]) => check(
  key,
  label,
  key === 'visible_to_students' || key === 'show_comments_to_students'
));

/** Yes/No table of sharing permissions. */
export function Conditions({ data, title }) {
  return (
    <Card title={title}>
      <DataTable
        headers={['Permission', 'Setting']}
        rows={CONDITIONS.map(([key, label]) => [label, data?.[key] ? 'Yes' : 'No'])}
      />
    </Card>
  );
}
