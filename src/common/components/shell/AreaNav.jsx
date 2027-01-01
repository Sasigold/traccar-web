import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { ButtonBase } from '@mui/material';
import { makeStyles } from 'tss-react/mui';
import { useTranslation } from '../LocalizationProvider';
import { prefetchRoute } from '../../util/prefetchRoute';

const useStyles = makeStyles()((theme) => ({
  root: {
    gridRow: '1 / -1',
    width: theme.dimensions.areaNavWidth,
    display: 'flex',
    flexDirection: 'column',
    minHeight: 0,
    backgroundColor: theme.palette.background.paper,
    borderInlineEnd: `1px solid ${theme.palette.surface.border}`,
    zIndex: theme.layers.topBar,
    '@media print': {
      display: 'none',
    },
  },
  head: {
    height: theme.dimensions.topBarHeight,
    flexShrink: 0,
    display: 'flex',
    alignItems: 'center',
    paddingInline: theme.spacing(2.5),
  },
  title: {
    fontFamily: theme.typography.fontFamily,
    fontSize: '1.1875rem',
    fontWeight: 600,
    letterSpacing: '-0.01em',
    color: theme.palette.text.primary,
    borderRadius: theme.tokens.radius.xs,
  },
  scroll: {
    flex: 1,
    minHeight: 0,
    overflowY: 'auto',
    padding: theme.spacing(0.5, 1.5, 3),
    scrollbarWidth: 'thin',
    scrollbarColor: `${theme.palette.surface.borderStrong} transparent`,
  },
  section: {
    '& + &': {
      marginTop: theme.spacing(2),
    },
  },
  heading: {
    display: 'block',
    padding: theme.spacing(0, 1.25, 0.5),
    fontSize: '0.75rem',
    fontWeight: 600,
    lineHeight: '20px',
    color: theme.palette.text.secondary,
  },
  list: {
    listStyle: 'none',
    margin: 0,
    padding: 0,
    display: 'flex',
    flexDirection: 'column',
    gap: 2,
  },
  item: {
    position: 'relative',
    display: 'flex',
    justifyContent: 'flex-start',
    width: '100%',
    height: 36,
    gap: theme.spacing(1.25),
    paddingInline: theme.spacing(1.25),
    borderRadius: theme.tokens.radius.sm,
    color: theme.palette.text.primary,
    fontFamily: theme.typography.fontFamily,
    fontSize: '0.875rem',
    fontWeight: 500,
    textAlign: 'start',
    textDecoration: 'none',
    transition: theme.transitions.create('background-color', {
      duration: theme.tokens.motion.duration.fast,
    }),
    '& svg': {
      flexShrink: 0,
      fontSize: 19,
      color: theme.palette.text.secondary,
    },
    '&:hover': {
      backgroundColor: theme.palette.action.hover,
    },
  },
  // The open page: an ice row.
  selected: {
    '&, &:hover': {
      backgroundColor: theme.palette.surface.tint,
      color: theme.palette.primary.main,
      fontWeight: 600,
    },
    '& svg': {
      color: theme.palette.primary.main,
    },
  },
  label: {
    flex: 1,
    minWidth: 0,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
}));

// The wide second level of the desktop navigation: the pages of the open area, in their groups.
const AreaNav = ({ area }) => {
  const { classes, cx } = useStyles();
  const t = useTranslation();
  const scrollRef = useRef(null);

  // The open page is in view after a reload or a jump from the search window. Groups that arrive
  // later (the fleet's permissions) push it down, so their number counts too.
  const entries = area.sections.flatMap((section) => section.entries);
  const current = entries.find((entry) => entry.selected)?.key;
  useEffect(() => {
    const box = scrollRef.current;
    const page = box?.querySelector('[aria-current="page"]');
    if (!page) return;
    const { top, bottom } = page.getBoundingClientRect();
    const frame = box.getBoundingClientRect();
    if (top < frame.top || bottom > frame.bottom - 16) {
      page.scrollIntoView({ block: 'center' });
    }
  }, [area.key, current, entries.length]);

  return (
    <nav className={`${classes.root} app-area-nav`} aria-label={t(area.titleKey)}>
      <div className={classes.head}>
        <ButtonBase component={Link} to={area.path} className={classes.title}>
          {t(area.titleKey)}
        </ButtonBase>
      </div>
      <div className={classes.scroll} ref={scrollRef}>
        {area.sections.map((section) => (
          <div key={section.key} className={classes.section}>
            {section.titleKey && (
              <span className={classes.heading} aria-hidden="true">
                {t(section.titleKey)}
              </span>
            )}
            <ul
              className={classes.list}
              aria-label={section.titleKey ? t(section.titleKey) : undefined}
            >
              {section.entries.map((entry) => {
                const Icon = entry.icon;
                const target = entry.href
                  ? { component: 'a', href: entry.href, target: '_blank', rel: 'noreferrer' }
                  : { component: Link, to: entry.path };
                return (
                  <li key={entry.key}>
                    <ButtonBase
                      {...target}
                      className={cx(classes.item, entry.selected && classes.selected)}
                      aria-current={entry.selected ? 'page' : undefined}
                      onPointerEnter={() => entry.path && prefetchRoute(entry.path)}
                      onFocus={() => entry.path && prefetchRoute(entry.path)}
                    >
                      {Icon && <Icon />}
                      <span className={classes.label}>{t(entry.titleKey)}</span>
                    </ButtonBase>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>
    </nav>
  );
};

export default AreaNav;
