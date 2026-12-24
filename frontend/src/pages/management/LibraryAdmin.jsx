import { t, useLanguage } from '../../i18n/language.js';
import ActionButton from '../../components/ui/ActionButton.jsx';
import Paged from '../../components/ui/Paged.jsx';
import IconButton from '../../components/ui/IconButton.jsx';
import Icon from '../../components/layout/Icon.jsx';
import { Badge, ListRow, PageHead, Tabs } from '../../components/ui/basic.jsx';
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

function RoomsTab({ tabs }) {
  useLanguage();
  const { editor } = useDialog();

  return (
    <>
      <Tabs {...tabs} action={(
        <ActionButton
          className="primary"
          onClick={() => editor(t('New study room'), roomFields(), {},
            values => request('/api/library/admin/rooms/', 'POST', values))}
        >
          <span className="btn-icon"><Icon name="plus" size={16} />{t("Add room")}</span>
        </ActionButton>
      )} />

      <Paged
        path="/api/library/admin/rooms/"
        itemsClassName="list"
        render={room => (
          <ListRow
            className={room.is_active ? '' : 'is-inactive'}
            icon={<Icon name="library" size={17} />}
            title={room.name}
            badges={!room.is_active && <span className="badge danger">{t('Inactive')}</span>}
            meta={room.location || t('No location')}
          >
            <IconButton icon="edit" label={t("Edit room")} onClick={() => editor(t('Edit study room'), roomFields(), room,
              values => request(`/api/library/admin/rooms/${room.id}/`, 'PATCH', values))} />
          </ListRow>
        )}
      />
    </>
  );
}

function ReservationsTab({ tabs }) {
  useLanguage();
  const { editor } = useDialog();

  return (
    <>
    <Tabs {...tabs} />
    <Paged
      path="/api/library/admin/reservations/?period=all"
      itemsClassName="list"
      render={reservation => (
        <ListRow
          icon={<Icon name="library" size={17} />}
          title={reservation.room_name}
          badges={<Badge value={reservation.status} />}
          meta={`${date(reservation.starts_at)} – ${date(reservation.ends_at)} · ` +
            `${reservation.student_name || t('Student')} · ` +
            `${reservation.student_no || t('No student number')}${t(" · Account ")}${reservation.student}`}
          extra={reservation.cancellation_reason && <p className="list-extra">{reservation.cancellation_reason}</p>}
        >
          {reservation.can_cancel && (
            <ActionButton className="danger" onClick={() => editor(
              t('Cancel reservation'),
              [F('reason', t('Reason'), 'textarea', { max: 500 })],
              {},
              values => request(`/api/library/admin/reservations/${reservation.id}/cancel/`, 'POST', values),
              { submit: t('Cancel reservation') }
            )}>
              {t("Cancel reservation")}
            </ActionButton>
          )}
        </ListRow>
      )}
    />
    </>
  );
}

function BansTab({ tabs }) {
  useLanguage();
  const { editor, confirmAction } = useDialog();

  return (
    <>
      <Tabs {...tabs} action={(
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
        <span className="btn-icon"><Icon name="plus" size={16} />{t("Add restriction")}</span>
      </ActionButton>
      )} />

      <Paged
        path="/api/library/admin/bans/"
        itemsClassName="list"
        render={restriction => (
          <ListRow
            icon={<Icon name="profile" size={17} />}
            title={restriction.student_name || t('Student account ') + restriction.student}
            badges={restriction.is_active
              ? <span className="badge danger">{t('Active restriction')}</span>
              : <span className="badge">{t('Lifted')}</span>}
            meta={restriction.student_no || '—'}
            extra={<p className="list-extra copy">{restriction.reason}</p>}
          >
            {restriction.is_active && (
              <ActionButton onClick={() => confirmAction(
                t('Lift restriction?'),
                t('This student will be able to reserve rooms again.'),
                () => request(`/api/library/admin/bans/${restriction.id}/lift/`, 'POST', {})
              )}>
                {t("Lift restriction")}
              </ActionButton>
            )}
          </ListRow>
        )}
      />
    </>
  );
}

export default function LibraryAdmin() {
  useLanguage();
  const [tab, setTab] = useRemembered('libraryAdminTab', 'rooms');
  const tabs = {
    items: [['rooms', t('Rooms')], ['reservations', t('Reservations')], ['bans', t('Restrictions')]],
    selected: tab,
    onChange: setTab
  };

  return (
    <>
      <PageHead title={t("Library management")} subtitle={t("Study rooms, reservations and booking restrictions.")} />
      {tab === 'rooms' && <RoomsTab tabs={tabs} />}
      {tab === 'reservations' && <ReservationsTab tabs={tabs} />}
      {tab === 'bans' && <BansTab tabs={tabs} />}
    </>
  );
}
