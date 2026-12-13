import ActionButton from '../../components/ui/ActionButton.jsx';
import Paged from '../../components/ui/Paged.jsx';
import { Badge, Card, PageHead, Tabs } from '../../components/ui/basic.jsx';
import { F, check, num } from '../../components/forms/fields.js';
import { request } from '../../api/client.js';
import { useRemembered } from '../../context/AppStateContext.jsx';
import { useDialog } from '../../context/DialogContext.jsx';
import { date } from '../../utils/format.js';

const roomFields = () => [
  F('name', 'Room name', 'text', { max: 80 }),
  F('location', 'Location', 'text', { max: 160 }),
  check('is_active', 'Active', true)
];

function RoomsTab() {
  const { editor } = useDialog();

  return (
    <>
      <ActionButton
        className="primary"
        onClick={() => editor('New study room', roomFields(), {},
          values => request('/api/library/admin/rooms/', 'POST', values))}
      >
        Add room
      </ActionButton>

      <Paged
        path="/api/library/admin/rooms/"
        render={room => (
          <Card title={room.name}>
            <p>{`${room.location || 'No location'} · ` + (room.is_active ? 'Active' : 'Inactive')}</p>
            <ActionButton onClick={() => editor('Edit study room', roomFields(), room,
              values => request(`/api/library/admin/rooms/${room.id}/`, 'PATCH', values))}>
              Edit room
            </ActionButton>
          </Card>
        )}
      />
    </>
  );
}

function ReservationsTab() {
  const { editor } = useDialog();

  return (
    <Paged
      path="/api/library/admin/reservations/?period=all"
      render={reservation => (
        <Card title={reservation.room_name}>
          <p>
            {`${reservation.student_name || 'Student'} · ` +
              `${reservation.student_no || 'No student number'} · Account ${reservation.student}`}
          </p>
          <p>{`${date(reservation.starts_at)} – ${date(reservation.ends_at)}`}</p>
          <Badge value={reservation.status} />
          {reservation.cancellation_reason && <p>{reservation.cancellation_reason}</p>}
          {reservation.can_cancel && (
            <ActionButton onClick={() => editor(
              'Cancel reservation',
              [F('reason', 'Reason', 'textarea', { max: 500 })],
              {},
              values => request(`/api/library/admin/reservations/${reservation.id}/cancel/`, 'POST', values),
              { submit: 'Cancel reservation' }
            )}>
              Cancel reservation
            </ActionButton>
          )}
        </Card>
      )}
    />
  );
}

function BansTab() {
  const { editor, confirmAction } = useDialog();

  return (
    <>
      <ActionButton
        className="primary"
        onClick={() => editor(
          'Restrict library reservations',
          [
            num('student', 'Student account number', { min: 1 }),
            F('reason', 'Reason', 'textarea', { max: 500 })
          ],
          {},
          values => request('/api/library/admin/bans/', 'POST', values),
          {
            notice: 'Existing future reservations for this student will also be cancelled.',
            submit: 'Apply restriction'
          }
        )}
      >
        Add restriction
      </ActionButton>

      <Paged
        path="/api/library/admin/bans/"
        render={restriction => (
          <Card title={restriction.student_name || 'Student account ' + restriction.student}>
            <p>
              {`${restriction.student_no || '—'} · ` +
                (restriction.is_active ? 'Active restriction' : 'Lifted')}
            </p>
            <p className="copy">{restriction.reason}</p>
            {restriction.is_active && (
              <ActionButton onClick={() => confirmAction(
                'Lift restriction?',
                'This student will be able to reserve rooms again.',
                () => request(`/api/library/admin/bans/${restriction.id}/lift/`, 'POST', {})
              )}>
                Lift restriction
              </ActionButton>
            )}
          </Card>
        )}
      />
    </>
  );
}

export default function LibraryAdmin() {
  const [tab, setTab] = useRemembered('libraryAdminTab', 'rooms');

  return (
    <>
      <PageHead title="Library management" subtitle="Study rooms, reservations and booking restrictions." />
      <Tabs
        items={[['rooms', 'Rooms'], ['reservations', 'Reservations'], ['bans', 'Restrictions']]}
        selected={tab}
        onChange={setTab}
      />
      {tab === 'rooms' && <RoomsTab />}
      {tab === 'reservations' && <ReservationsTab />}
      {tab === 'bans' && <BansTab />}
    </>
  );
}
