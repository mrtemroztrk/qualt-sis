import ActionButton from './ActionButton.jsx';
import Icon from '../layout/Icon.jsx';

/** Small square button with only an icon; `label` is its tooltip and accessible name. */
export default function IconButton({ icon, label, onClick, danger = false, disabled = false, tour }) {
  return (
    <ActionButton
      className={'icon-btn' + (danger ? ' danger' : '')}
      title={label}
      tour={tour}
      onClick={onClick}
      disabled={disabled}
    >
      <Icon name={icon} size={17} />
    </ActionButton>
  );
}
