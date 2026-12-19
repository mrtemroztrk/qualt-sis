import { t, useLanguage } from '../../i18n/language.js';
import { useState } from 'react';
import Field from '../../components/forms/Field.jsx';
import Paged from '../../components/ui/Paged.jsx';
import SectionCard from '../../components/academic/SectionCard.jsx';
import TermGate from '../../components/academic/TermGate.jsx';
import { PageHead } from '../../components/ui/basic.jsx';
import { opt } from '../../components/forms/fields.js';

function CatalogResults({ termQuery }) {
  useLanguage();
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState({ text: '', run: 0 });

  const submit = event => {
    event.preventDefault();
    setQuery(previous => ({ text: search, run: previous.run + 1 }));
  };

  return (
    <>
      <form className="toolbar" onSubmit={submit}>
        <Field field={opt('search', t('Search courses'))} value={search} onChange={setSearch} />
        <button className="primary" type="submit">{t("Search")}</button>
      </form>

      <div key={query.run}>
        <Paged
          path={'/api/courses/sections/' + termQuery + '&search=' + encodeURIComponent(query.text)}
          render={section => <SectionCard section={section} />}
        />
      </div>
    </>
  );
}

export default function Catalog() {
  useLanguage();
  return (
    <>
      <PageHead title={t("Course catalog")} subtitle={t("Explore sections, instructors and meeting times.")} />
      <TermGate>
        {(term, termQuery) => <CatalogResults key={term} termQuery={termQuery} />}
      </TermGate>
    </>
  );
}
