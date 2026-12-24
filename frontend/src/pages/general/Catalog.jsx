import { t, useLanguage } from '../../i18n/language.js';
import { useState } from 'react';
import Icon from '../../components/layout/Icon.jsx';
import Paged from '../../components/ui/Paged.jsx';
import SectionCard from '../../components/academic/SectionCard.jsx';
import TermGate from '../../components/academic/TermGate.jsx';
import { PageHead } from '../../components/ui/basic.jsx';

function CatalogResults({ termQuery, termPicker }) {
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
        <div className="term-field">{termPicker}</div>
        <label className="search-field">
          <Icon name="search" size={17} />
          <input
            type="search"
            value={search}
            onChange={event => setSearch(event.target.value)}
            placeholder={t('Search by course code or name')}
            aria-label={t('Search courses')}
          />
        </label>
        <button className="primary" type="submit">{t("Search")}</button>
      </form>

      <div key={query.run}>
        <Paged
          path={'/api/courses/sections/' + termQuery + '&search=' + encodeURIComponent(query.text)}
          itemsClassName="list"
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
      <TermGate inline>
        {(term, termQuery, picker) => <CatalogResults key={term} termQuery={termQuery} termPicker={picker} />}
      </TermGate>
    </>
  );
}
