import { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useCurrentFamily } from '../data/current';
import { useT } from '../i18n';
import { Card, TopBar } from '../ui/components';
import { Onboarding, needsOnboarding } from './Onboarding';
import { Upcoming } from './Upcoming';
import { DEMO_ID } from '../demo/sample';
import {
  IconBooks,
  IconCalendar,
  IconInvite,
  IconPeople,
  IconPlus,
  IconSample,
  IconTree,
  IconSettings,
} from '../ui/icons';

/** The three guides (static pages, also found by search engines). */
function HomeFooter() {
  const t = useT();
  return (
    <footer className="home-footer" data-testid="home-footer">
      <a href="/cach-lam-gia-pha-dong-ho.html">{t('guideMakeTree')}</a>
      <a href="/cach-xung-ho-vai-ve-trong-ho.html">{t('guideKinship')}</a>
      <a href="/quan-ly-ngay-gio-am-lich.html">{t('guideGio')}</a>
    </footer>
  );
}

export function Home() {
  const t = useT();
  const navigate = useNavigate();
  const fam = useCurrentFamily();
  const taps = useRef<number[]>([]);
  const [showGuide, setShowGuide] = useState(true);
  // Hidden shortcut: tap the title 5 times quickly to open the debug log.
  const onTitleTap = () => {
    const now = Date.now();
    taps.current = [...taps.current.filter((x) => now - x < 2000), now];
    if (taps.current.length >= 5) navigate('/debug');
  };
  const settings = (
    <button
      className="icon-btn svg-icon-btn"
      aria-label={t('settings')}
      data-testid="home-settings"
      onClick={() => navigate('/settings')}
    >
      <IconSettings />
    </button>
  );
  const switchBtn = (
    <button
      className="icon-btn"
      aria-label={t('switchFamily')}
      data-label={t('familiesShort')}
      onClick={() => navigate('/families')}
    >
      📚
    </button>
  );

  if (fam.status !== 'ready' || !fam.family) {
    return (
      <main className="screen">
        {/* no "Gia phả" button here: the "Gia phả của tôi" card below does the same (QA 3.1) */}
        <TopBar noBack title={t('appName')} onTitleTap={onTitleTap} right={settings} />
        <div className="center home-welcome">
          <div className="home-logo" aria-hidden>
            <IconTree />
          </div>
          <div className="muted" data-testid="family-status">
            {fam.status === 'loading'
              ? t('loading')
              : fam.status === 'missing'
                ? t('familyMissing')
                : fam.status === 'error'
                  ? t('familyError')
                  : t('welcomeHint')}
          </div>
        </div>
        <Card
          emoji={<IconSample />}
          title={t('demoOpen')}
          hint={t('demoOpenHint')}
          onClick={() => navigate('/demo')}
          testId="home-demo"
        />
        <Card
          emoji={<IconCalendar />}
          title={t('calendar')}
          hint={t('calendarPublicHint')}
          onClick={() => navigate('/calendar')}
          testId="home-calendar"
        />
        <Card
          emoji={<IconPlus />}
          title={t('newFamily')}
          hint={t('newFamilyHint')}
          onClick={() => navigate('/new-family')}
          testId="home-new-family"
        />
        <Card
          emoji={<IconBooks />}
          title={t('myFamilies')}
          hint={t('myFamiliesHint')}
          onClick={() => navigate('/families')}
          testId="home-families"
        />
        <HomeFooter />
      </main>
    );
  }

  if (showGuide && fam.id && fam.id !== DEMO_ID && needsOnboarding(fam.id))
    return <Onboarding fam={fam} onDone={() => setShowGuide(false)} />;

  const count = Object.keys(fam.people).length;
  return (
    <main className="screen">
      <TopBar
        noBack
        left={switchBtn}
        title={fam.family.meta.name}
        onTitleTap={onTitleTap}
        right={settings}
      />
      {fam.fromCache && <div className="banner">📴 {t('offlineCopy')}</div>}
      <Upcoming people={fam.people} />
      <div className="home-grid">
        <Card
          className="home-card"
          testId="home-tree"
          emoji={<IconTree />}
          title={t('tree')}
          hint={t('treeHint')}
          onClick={() => navigate('/tree')}
        />
        <Card
          className="home-card"
          testId="home-calendar"
          emoji={<IconCalendar />}
          title={t('calendar')}
          hint={t('calendarHint')}
          onClick={() => navigate('/calendar')}
        />
      </div>
      <Card
        emoji={<IconPeople />}
        title={t('people')}
        hint={`${t('peopleCount', { n: count })} · ${t('peopleHint')}`}
        onClick={() => navigate('/people')}
        testId="home-people"
      />
      <Card
        emoji="🗣️"
        title={t('howToCall')}
        hint={t('howToCallHint')}
        onClick={() => navigate('/kinship')}
        testId="home-kinship"
      />
      <div className="grow" />
      {/* nobody to invite to the sample family */}
      {fam.id !== DEMO_ID && (
        <Card
          emoji={<IconInvite />}
          title={t('invite')}
          hint={t('inviteHint')}
          onClick={() => navigate('/invite')}
          testId="home-invite"
        />
      )}
      <HomeFooter />
    </main>
  );
}
