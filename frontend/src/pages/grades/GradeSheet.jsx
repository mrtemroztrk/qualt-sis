import { t, useLanguage } from '../../i18n/language.js';
import { useRef, useState } from 'react';
import ActionButton from '../../components/ui/ActionButton.jsx';
import Loading from '../../components/ui/Loading.jsx';
import IconButton from '../../components/ui/IconButton.jsx';
import Icon from '../../components/layout/Icon.jsx';
import { Badge, Card, DataTable, Empty, ListRow } from '../../components/ui/basic.jsx';
import { F, choice, num } from '../../components/forms/fields.js';
import { download, request } from '../../api/client.js';
import { useDialog } from '../../context/DialogContext.jsx';
import useLoad from '../../hooks/useLoad.js';
import { gradeStudentName } from '../../utils/format.js';

const componentFields = () => [
  choice('kind', t('Component type'), [
    'MIDTERM', 'FINAL', 'PROJECT', 'ASSIGNMENT', 'QUIZ', 'ATTENDANCE', 'OTHER'
  ]),
  F('name', t('Component name'), 'text', { max: 120 }),
  num('weight', t('Weight (%)'), { min: 0, maxValue: 100 }),
  num('max_score', t('Maximum score'), { min: 0.01 }),
  num('display_order', t('Display order'), { min: 1, value: 1 })
];

function openGradeEntry(editor, component, sheet, after) {
  const fields = sheet.students.map(student => F(
    'student_' + student.id,
    gradeStudentName(student),
    'number',
    {
      required: false,
      min: 0,
      maxValue: Number(component.max_score),
      help: t('Leave blank to remove this grade.')
    }
  ));

  const initial = {};
  sheet.students.forEach(student => {
    initial['student_' + student.id] = student.grades[String(component.id)] ?? '';
  });

  editor(
    t('Grades - ') + component.name,
    fields,
    initial,
    values => request(`/api/grades/teaching/components/${component.id}/grades/`, 'POST', {
      grades: sheet.students.map(student => ({
        student: student.id,
        score: values['student_' + student.id]
      }))
    }),
    {
      notice: `${t("Enter scores from 0 to ")}${component.max_score}${t(". Blank values remove a grade.")}`,
      submit: t('Save grades'),
      after
    }
  );
}

function ComponentCard({ component, sheet, refresh }) {
  useLanguage();
  const { editor, confirmAction } = useDialog();
  const upload = useRef(null);
  const base = `/api/grades/teaching/components/${component.id}/`;

  const importFile = async file => {
    const form = new FormData();
    form.append('file', file);
    await request(base + 'grades/import/', 'POST', form);
    refresh();
  };

  return (
    <ListRow
      icon={<span className="code-chip">{`${Number(component.weight)}%`}</span>}
      title={component.name}
      badges={<>
        <Badge value={component.kind} />
        {component.is_published && <Badge value="Published" />}
      </>}
      meta={`${t("Maximum score")}: ${Number(component.max_score)} · ${component.grade_count} ${t("grades entered")}`}
    >
      <ActionButton tour="enter-grades" onClick={() => openGradeEntry(editor, component, sheet, refresh)}>
        {t("Enter grades")}
      </ActionButton>
      <ImportButton inputRef={upload} onFile={importFile} />
      <ActionButton tour={component.is_published ? undefined : 'publish-grades'} onClick={() => request(
        base + (component.is_published ? 'unpublish/' : 'publish/'),
        'POST',
        {}
      ).then(refresh)}>
        {component.is_published ? t('Unpublish') : t('Publish')}
      </ActionButton>
      <IconButton icon="download" tour="grades-template" label={t("Download template")}
        onClick={() => download(base + 'grades/template/', `${component.name || 'grades'}.csv`)} />
      <IconButton icon="edit" label={t("Edit grading component")} onClick={() => editor(
        t('Edit grading component'),
        componentFields(),
        component,
        values => request(base, 'PATCH', values),
        { after: refresh }
      )} />
      {!component.grade_count && !component.is_published && (
        <IconButton icon="trash" danger label={t("Delete component")} onClick={() => confirmAction(
          t('Delete component?'),
          t('This component has no grades and can be removed.'),
          () => request(base, 'DELETE'),
          refresh
        )} />
      )}
    </ListRow>
  );
}

/** "Import CSV": opens the file picker and uploads the chosen file. */
function ImportButton({ inputRef, onFile }) {
  useLanguage();
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  const change = async event => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setBusy(true);
    setError(null);
    try {
      await onFile(file);
    } catch (failure) {
      setError(failure);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <input ref={inputRef} type="file" accept=".csv,text/csv" hidden onChange={change} />
      <button type="button" data-tour="import-grades" disabled={busy} onClick={() => inputRef.current.click()}>
        {t("Import CSV")}
      </button>
      {error && <p className="message" role="alert">{error.message}</p>}
    </>
  );
}

/** Teacher view of one section: components, actions and the grade table. */
export default function GradeSheet({ sectionId, onBack }) {
  useLanguage();
  const { editor } = useDialog();
  const [version, setVersion] = useState(0);
  const refresh = () => setVersion(value => value + 1);

  const state = useLoad(
    () => request(`/api/grades/teaching/sections/${sectionId}/sheet/`),
    [sectionId, version]
  );

  return (
    <Loading state={state} retry={refresh}>
      {sheet => (
        <>
          <Card>
            <div className="panel-head">
              <div className="row">
                <button type="button" className="icon-btn" onClick={onBack}
                  title={t("Back to sections")} aria-label={t("Back to sections")}>
                  <Icon name="back" size={18} />
                </button>
                <div>
                  <h2>{`${sheet.section.course_code} · ${sheet.section.course_name}`}</h2>
                  <p className="muted">{`${t("Section ")}${sheet.section.number} · ${sheet.section.term}`}</p>
                </div>
              </div>
              <div className="stat" data-tour="weight-total">
                <small>{t("Total component weight")}</small>
                <strong>{`${Number(sheet.weight_total)}%`}</strong>
              </div>
            </div>
          </Card>

          <Card>
            <div className="panel-head">
              <h2>{t("Grading components")}</h2>
              <ActionButton
                className="primary"
                tour="add-component"
                onClick={() => editor(
                  t('New grading component'),
                  componentFields(),
                  { weight: 0, max_score: 100, display_order: sheet.components.length + 1 },
                  values => request(`/api/grades/teaching/sections/${sectionId}/components/`, 'POST', values),
                  { after: refresh }
                )}
              >
                <span className="btn-icon"><Icon name="plus" size={16} />{t("Add component")}</span>
              </ActionButton>
            </div>

            {sheet.components.length
              ? (
                <div className="list">
                  {sheet.components.map(component => (
                    <ComponentCard key={component.id} component={component} sheet={sheet} refresh={refresh} />
                  ))}
                </div>
              )
              : <Empty>{t("No grading components have been created.")}</Empty>}
          </Card>

          <Card title={t("Grade sheet")}>
            <DataTable
              headers={[
                t('Student'),
                ...sheet.components.map(component => component.name),
                t('Average'),
                t('Graded weight')
              ]}
              rows={sheet.students.map(student => [
                gradeStudentName(student),
                ...sheet.components.map(component => student.grades[String(component.id)] ?? '-'),
                student.average ?? '-',
                student.graded_weight == null ? '-' : `${Number(student.graded_weight)}%`
              ])}
            />
          </Card>
        </>
      )}
    </Loading>
  );
}
