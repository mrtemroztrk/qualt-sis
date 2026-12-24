import { t, useLanguage } from '../i18n/language.js';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import FormEditor from '../components/forms/FormEditor.jsx';
import { usePage } from './PageContext.jsx';
import Icon from '../components/layout/Icon.jsx';

const DialogContext = createContext(null);

/**
 * One shared <dialog>, like the original app. Opening something new replaces
 * what is shown, so an editor opened from a detail view takes its place and
 * `after` can reopen the detail view.
 */
export function DialogProvider({ children }) {
  useLanguage();
  const { reload, showError } = usePage();
  const ref = useRef(null);
  const version = useRef(0);
  const [state, setState] = useState(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (state && !dialog.open) dialog.showModal();
    if (!state && dialog.open) dialog.close();
  }, [state]);

  const closeModal = useCallback(() => {
    version.current += 1;
    setState(null);
  }, []);

  const openModal = useCallback((title, content) => {
    version.current += 1;
    setState({ title, content, key: version.current });
    return version.current;
  }, []);

  const editor = useCallback((title, fields, initial, save, options = {}) => {
    const own = version.current + 1;

    const onDone = async (result, committedError) => {
      if (committedError) {
        if (options.after) showError(committedError);
        return;
      }
      if (version.current === own) closeModal();
      if (options.after) await options.after(result);
      else reload();
    };

    openModal(
      title,
      <FormEditor
        fields={fields}
        initial={initial}
        save={save}
        options={options}
        onDone={onDone}
        onCancel={closeModal}
      />
    );
  }, [openModal, closeModal, reload, showError]);

  const confirmAction = useCallback((title, description, save, after) => {
    editor(title, [], {}, save, { notice: description, submit: t('Confirm'), after });
  }, [editor]);

  const value = useMemo(
    () => ({ openModal, closeModal, editor, confirmAction }),
    [openModal, closeModal, editor, confirmAction]
  );

  return (
    <DialogContext.Provider value={value}>
      {children}

      <dialog
        id="dialog"
        ref={ref}
        aria-labelledby="dialog-title"
        onClose={() => { if (state) closeModal(); }}
      >
        <div className="dialog-head">
          <h2 id="dialog-title">{state?.title}</h2>
          <button type="button" className="dialog-close" aria-label={t("Close dialog")}
            title={t("Close dialog")} onClick={closeModal}>
            <Icon name="close" size={18} />
          </button>
        </div>
        <div className="dialog-body" key={state?.key}>
          {state?.content}
        </div>
      </dialog>
    </DialogContext.Provider>
  );
}

export const useDialog = () => useContext(DialogContext);
