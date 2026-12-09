import { setSettings, useSettings } from '../app/settings';

/**
 * Quick language switch in every top bar (as in familygame): one button "VN | EN" with the
 * language in use highlighted; a tap switches to the other one. Same size as the other top-bar
 * buttons so the bar still fits a 320 px phone.
 */
export function LangSwitch() {
  const { lang } = useSettings();
  const next = lang === 'vi' ? 'en' : 'vi';
  return (
    <button
      type="button"
      className="lang-switch"
      data-testid="lang-switch"
      data-lang={lang}
      aria-label={
        lang === 'vi' ? 'Đổi sang tiếng Anh (English)' : 'Switch to Vietnamese (Tiếng Việt)'
      }
      onClick={() => setSettings({ lang: next })}
    >
      <span className={lang === 'vi' ? 'on' : undefined}>VN</span>
      <span className={lang === 'en' ? 'on' : undefined}>EN</span>
    </button>
  );
}
