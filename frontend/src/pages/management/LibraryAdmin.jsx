import { t, useLanguage } from '../../i18n/language.js';
import ActionButton from '../../components/ui/ActionButton.jsx';
import Paged from '../../components/ui/Paged.jsx';
import { Badge, Card, PageHead, Tabs } from '../../components/ui/basic.jsx';
import { F, check, num } from '../../components/forms/fields.js';
import { request } from '../../api/client.js';
import { useRemembered } from '../../context/AppStateContext.jsx';
import { useDialog } from '../../context/DialogContext.jsx';
import { date } from '../../utils/format.js';

const roomFields = () => [
  F('name', t('Room name'), 'text', { max: 80 }),
  F('location', t('Location'), 'text', { max: 160 }),
  check('is_active', t('Active'), true)
];

function RoomsTab() {
  useLanguage();
  const { editor } = useDialog();

  return (
    <>
      <ActionButton
        className="primary"
        onClick={() => editor(t('New study room'), roomFields(), {},
          values => request('/api/library/admin/rooms/', 'POST', values))}
      >
        {t("Add room")}
      </ActionButton>

      <Paged
        path="/api/library/admin/rooms/"
        render={room => (
          <Card title={room.name}>
            <p>{`${room.location || t('No location')} · ` + (room.is_active ? t('Active') : t('Inactive'))}</p>
            <ActionButton onClick={() => editor(t('Edit study room'), roomFields(), room,
              values => request(`/api/library/admin/rooms/${room.id}/`, 'PATCH', values))}>
              {t("Edit room")}
            </ActionButton>
          </Card>
        )}
      />
    </>
  );
}

function ReservationsTab() {
  useLanguage();
  const { editor } = useDialog();

  return (
    <Paged
      path="/api/library/admin/reservations/?period=all"
      render={reservation => (
        <Card title={reservation.room_name}>
          <p>
            {`${reservation.student_name || t('Student')} · ` +
              `${reservation.student_no || t('No student number')}${t(" · Account ")}${reservation.student}`}
          </p>
          <p>{`${date(reservation.starts_at)} – ${date(reservation.ends_at)}`}</p>
          <Badge value={reservation.status} />
          {reservation.cancellation_reason && <p>{reservation.cancellation_reason}</p>}
          {reservation.can_cancel && (
            <ActionButton onClick={() => editor(
              t('Cancel reservation'),
              [F('reason', t('Reason'), 'textarea', { max: 500 })],
              {},
              values => request(`/api/library/admin/reservations/${reservation.id}/cancel/`, 'POST', values),
              { submit: t('Cancel reservation') }
            )}>
              {t("Cancel reservation")}
            </ActionButton>
          )}
        </Card>
      )}
    />
  );
}

function BansTab() {
  useLanguage();
  const { editor, confirmAction } = useDialog();

  return (
    <>
      <ActionButton
        className="primary"
        onClick={() => editor(
          t('Restrict library reservations'),
          [
            num('student', t('Student account number'), { min: 1 }),
            F('reason', t('Reason'), 'textarea', { max: 500 })
          ],
          {},
          values => request('/api/library/admin/bans/', 'POST', values),
          {
            notice: t('Existing future reservations for this student will also be cancelled.'),
            submit: t('Apply restriction')
          }
        )}
      >
        {t("Add restriction")}
      </ActionButton>

      <Paged
        path="/api/library/admin/bans/"
        render={restriction => (
          <Card title={restriction.student_name || t('Student account ') + restriction.student}>
            <p>
              {`${restriction.student_no || '—'} · ` +
                (restriction.is_active ? t('Active restriction') : t('Lifted'))}
            </p>
            <p className="copy">{restriction.reason}</p>
            {restriction.is_active && (
              <ActionButton onClick={() => confirmAction(
                t('Lift restriction?'),
                t('This student will be able to reserve rooms again.'),
                () => request(`/api/library/admin/bans/${restriction.id}/lift/`, 'POST', {})
              )}>
                {t("Lift restriction")}
              </ActionButton>
            )}
          </Card>
        )}
      />
    </>
  );
}

export default function LibraryAdmin() {
  useLanguage();
  const [tab, setTab] = useRemembered('libraryAdminTab', 'rooms');

  return (
    <>
      <PageHead title={t("Library management")} subtitle={t("Study rooms, reservations and booking restrictions.")} />
      <Tabs
        items={[['rooms', t('Rooms')], ['reservations', t('Reservations')], ['bans', t('Restrictions')]]}
        selected={tab}
        onChange={setTab}
      />
      {tab === 'rooms' && <RoomsTab />}
      {tab === 'reservations' && <ReservationsTab />}
      {tab === 'bans' && <BansTab />}
    </>
  );
}
