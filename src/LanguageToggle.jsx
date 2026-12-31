function LanguageToggle({ lang, setLang }) {
  return (
    <button className="lang-toggle" type="button" onClick={() => setLang(lang === 'id' ? 'en' : 'id')} aria-label="Ganti bahasa / Change language"><span className={lang === 'id' ? 'on' : ''}>ID</span><span className={lang === 'en' ? 'on' : ''}>EN</span></button>
  )
}

export default LanguageToggle
