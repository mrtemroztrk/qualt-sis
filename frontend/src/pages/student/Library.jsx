import { t, text, useLanguage } from '../../i18n/language.js';
import { useCallback, useEffect, useRef, useState } from 'react';
import ActionButton from '../../components/ui/ActionButton.jsx';
import Field from '../../components/forms/Field.jsx';
import Loading from '../../components/ui/Loading.jsx';
import Paged from '../../components/ui/Paged.jsx';
import { Badge, Card, Empty, ErrorBox, PageHead, Tabs } from '../../components/ui/basic.jsx';
import { F, choice, opt } from '../../components/forms/fields.js';
import { all, request } from '../../api/client.js';
import { useRemembered } from '../../context/AppStateContext.jsx';
import { useDialog } from '../../context/DialogContext.jsx';
import useLoad from '../../hooks/useLoad.js';
import { human, istanbulDate, istanbulTime } from '../../utils/format.js';

function Availability({ summary, rooms }) {
  useLanguage();
  const { confirmAction } = useDialog();
  const [room, setRoom] = useState(String(rooms[0].id));
  const [day, setDay] = useState(istanbulDate(summary.server_time));
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);
  const lookup = useRef(0);

  const load = useCallback(async (roomValue, dayValue) => {
    const version = ++lookup.current;
    setBusy(true);
    setResult(null);

    try {
      const data = await request(`/api/library/availability/?room=${Number(roomValue)}&date=${dayValue}`);
      if (version === lookup.current) setResult({ roomId: Number(roomValue), slots: data.slots });
    } catch (error) {
      if (version === lookup.current) setResult({ error });
    } finally {
      if (version === lookup.current) setBusy(false);
    }
  }, []);

  useEffect(() => {
    load(String(rooms[0].id), istanbulDate(summary.server_time));
  }, [load, rooms, summary]);

  const dateField = {
    ...F('date', t('Date'), 'date'),
    min: istanbulDate(summary.window_start),
    maxValue: istanbulDate(new Date(new Date(summary.window_end).getTime() - 1))
  };

  return (
    <>
      <form className="toolbar" onSubmit={event => { event.preventDefault(); load(room, day); }}>
        <Field
          field={choice('room', t('Study room'), rooms.map(item => [
            item.id,
            item.name + (item.location ? ' · ' + item.location : '')
          ]))}
          value={room}
          onChange={setRoom}
        />
        <Field field={dateField} value={day} onChange={setDay} />
        <button className="primary" type="submit" disabled={busy}>{t("Check availability")}</button>
      </form>

      <div>
        {result?.error && <ErrorBox error={result.error} />}
        {result?.slots && (
          <div className="slots">
            {result.slots.map(slot => (
              <ActionButton
                key={slot.starts_at}
                disabled={!slot.available}
                onClick={() => confirmAction(
                  t('Reserve this room?'),
                  `${rooms.find(item => item.id === result.roomId)?.name} · ` +
                    `${istanbulDate(slot.starts_at)} · ` +
                    `${istanbulTime(slot.starts_at)}–${istanbulTime(slot.ends_at)} ` +
                    t('(Istanbul time)'),
                  () => request('/api/library/reservations/', 'POST', {
                    room: result.roomId,
                    starts_at: slot.starts_at
                  })
                )}
              >
                {istanbulTime(slot.starts_at) + '–' + istanbulTime(slot.ends_at)}
                <small>{slot.available ? t('Available') : human(slot.unavailable_reason)}</small>
              </ActionButton>
            ))}
          </div>
        )}
      </div>
    </>
  );
}

function MyReservations() {
  useLanguage();
  const { editor } = useDialog();
  const [period, setPeriod] = useRemembered('libraryPeriod', 'upcoming');

  return (
    <Card title={t("My reservations")}>
      <Tabs items={[['upcoming', t('Upcoming')], ['history', t('History')]]} selected={period} onChange={setPeriod} />
      <Paged
        path={'/api/library/reservations/mine/?period=' + period}
        render={reservation => (
          <Card title={reservation.room_name}>
            <p>
              {`${istanbulDate(reservation.starts_at)} · ` +
                `${istanbulTime(reservation.starts_at)}–${istanbulTime(reservation.ends_at)}${t(" (Istanbul time)")}`}
            </p>
            <Badge value={reservation.status} />
            {reservation.cancellation_reason && <p className="muted">{reservation.cancellation_reason}</p>}
            {reservation.can_cancel && (
              <ActionButton onClick={() => editor(
                t('Cancel reservation'),
                [opt('reason', t('Reason'), 'textarea', { max: 500 })],
                {},
                values => request(`/api/library/reservations/${reservation.id}/cancel/`, 'POST', values),
                { submit: t('Cancel reservation') }
              )}>
                {t("Cancel reservation")}
              </ActionButton>
            )}
          </Card>
        )}
      />
    </Card>
  );
}

export default function Library() {
  useLanguage();
  const state = useLoad(() => Promise.all([
    request('/api/library/summary/'),
    all('/api/library/rooms/')
  ]), []);

  return (
    <>
      <PageHead title={t("Library")} subtitle={t("Reserve a study room. Booking times are shown in Istanbul time.")} />
      <Loading state={state}>
        {([summary, rooms]) => (
          <>
            <Card title={t("Your booking allowance")}>
              <p>
                {`${summary.weekly_remaining} / ${summary.weekly_limit}${t(" hours remaining this week · ")}` +
                  `${t("Daily limit: ")}${summary.daily_limit} ${text("hours", "saat")}`}
              </p>
              {summary.is_banned && (
                <p className="message">{t('Reservations are restricted: ') + summary.ban_reason}</p>
              )}
            </Card>

            {rooms.length
              ? <Availability summary={summary} rooms={rooms} />
              : <Empty>{t("No study rooms are currently available.")}</Empty>}

            <MyReservations />
          </>
        )}
      </Loading>
    </>
  );
}
