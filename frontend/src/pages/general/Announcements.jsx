import ActionButton from '../../components/ui/ActionButton.jsx';
import Paged from '../../components/ui/Paged.jsx';
import { PageHead, Tabs } from '../../components/ui/basic.jsx';
import PostCard, { postFields } from './PostCard.jsx';
import { request } from '../../api/client.js';
import { useRemembered } from '../../context/AppStateContext.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { useDialog } from '../../context/DialogContext.jsx';

export default function Announcements() {
  const { is } = useAuth();
  const { editor } = useDialog();
  const [tab, setTab] = useRemembered('announcementTab', 'official');

  const channel = tab === 'mine' ? (is('STUDENT') ? 'student' : 'official') : tab;
  const canPost = tab === 'mine' ||
    (channel === 'student' ? is('STUDENT') : is('INSTRUCTOR', 'HEAD', 'ADMIN'));

  return (
    <>
      <PageHead
        title="Announcements"
        subtitle="Official notices and student conversations, kept separate."
      />

      <Tabs
        items={[['official', 'Official'], ['student', 'Student community'], ['mine', 'My posts']]}
        selected={tab}
        onChange={setTab}
      />

      {canPost && (
        <ActionButton
          className="primary"
          onClick={() => editor(
            'New announcement',
            postFields(),
            {},
            values => request(`/api/announcements/${channel}/`, 'POST', values)
          )}
        >
          New announcement
        </ActionButton>
      )}

      <Paged
        path={`/api/announcements/${channel}/${tab === 'mine' ? 'mine/' : ''}`}
        render={item => <PostCard announcement={item} channel={channel} />}
      />
    </>
  );
}
