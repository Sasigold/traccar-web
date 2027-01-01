import { useEffect, useRef, useState } from 'react';
import { Link as RouterLink, useLocation, useNavigate } from 'react-router-dom';
import { Breadcrumbs, IconButton, Link, Tooltip, Typography, useMediaQuery } from '@mui/material';
import { useTheme } from '@mui/material/styles';
import { makeStyles } from 'tss-react/mui';
import MenuOpenRoundedIcon from '@mui/icons-material/MenuOpenRounded';
import SearchRoundedIcon from '@mui/icons-material/SearchRounded';
import BackIcon from '../BackIcon';
import { useTranslation } from '../LocalizationProvider';
import { useConfirm } from '../confirm/ConfirmProvider';
import { goBack, useLeaveGuard } from '../confirm/unsavedChanges';
import useNavItems from './navItems';
import { useShell } from './ShellContext';
import SocketStatusPill from './SocketStatusPill';
import EnvironmentBadge from './EnvironmentBadge';

const crumbLinks = {
  settingsTitle: '/settings',
  reportTitle: '/reports',
  fleetTitle: '/fleet',
};

const useStyles = makeStyles()((theme) => ({
  root: {
    display: 'flex',
    alignItems: 'center',
    gap: theme.spacing(1.5),
    padding: theme.spacing(3, 3, 2),
    flexShrink: 0,
    [theme.breakpoints.down('md')]: {
      // MOB-01: one bar per screen, on the page's own surface; a line appears under it once the
      // page is scrolled.
      minHeight: `calc(${theme.dimensions.topBarHeightMobile}px + var(--header-inset, 0px))`,
      boxSizing: 'border-box',
      padding: theme.spacing(0.5, 1),
      paddingTop: `calc(${theme.spacing(0.5)} + var(--header-inset, 0px))`,
      gap: theme.spacing(0.5),
      borderBottom: '1px solid transparent',
      backgroundColor: theme.palette.background.default,
      transition: theme.transitions.create('border-color', { duration: 160 }),
      '& .MuiIconButton-root': {
        minWidth: 44,
        minHeight: 44,
        color: theme.palette.text.primary,
      },
    },
    '@media print': {
      padding: 0,
    },
  },
  scrolled: {
    [theme.breakpoints.down('md')]: {
      borderBottomColor: theme.palette.surface.border,
    },
  },
  // The page of a tab opens with a large title, which shrinks into the bar on scroll.
  large: {
    paddingInlineStart: theme.spacing(2),
    '& h1': {
      fontSize: '1.75rem',
      lineHeight: 1.3,
      paddingBlock: theme.spacing(0.75),
      transition: theme.transitions.create(['font-size', 'padding'], { duration: 180 }),
    },
  },
  centered: {
    textAlign: 'center',
    '& h1': { textAlign: 'center' },
  },
  // As wide as the back button, so a centered title is in the middle of the screen.
  balance: {
    width: 44,
    flexShrink: 0,
  },
  titles: {
    display: 'flex',
    flexDirection: 'column',
    gap: 2,
    minWidth: 0,
    flex: 1,
  },
  title: {
    fontWeight: 600,
    // A title that opens with a Latin word still starts where the page starts; the RTL plugin
    // turns this to the right.
    textAlign: 'left',
    letterSpacing: '-0.015em',
    lineHeight: 1.25,
    [theme.breakpoints.down('md')]: {
      fontSize: '1.0625rem',
    },
  },
  crumbs: {
    '& .MuiBreadcrumbs-separator': {
      marginInline: theme.spacing(0.75),
    },
  },
  crumb: {
    fontSize: '0.8125rem',
    fontWeight: 500,
    color: theme.palette.text.secondary,
  },
  actions: {
    display: 'flex',
    alignItems: 'center',
    gap: theme.spacing(1),
    flexShrink: 0,
    [theme.breakpoints.down('md')]: {
      flexShrink: 1,
      minWidth: 0,
      gap: theme.spacing(0.5),
      // In a phone's bar an action with an icon is its icon; the words stay for screen readers.
      '& .MuiButton-root:has(> .MuiButton-startIcon)': {
        width: 44,
        minWidth: 44,
        height: 44,
        padding: 0,
        fontSize: 0,
        borderRadius: theme.tokens.radius.pill,
        '&.MuiButton-outlined': {
          borderColor: 'transparent',
          backgroundColor: 'transparent',
        },
        '& .MuiButton-startIcon': {
          margin: 0,
          '& > *:nth-of-type(1)': { fontSize: 24 },
        },
        '& .MuiButton-endIcon': { display: 'none' },
      },
    },
    '@media print': {
      display: 'none',
    },
  },
}));

const PageHeader = ({ breadcrumbs, title, description, actions, onOpenMenu, backTo, back }) => {
  const { classes, cx } = useStyles();
  const theme = useTheme();
  const navigate = useNavigate();
  const t = useTranslation();
  // ADM-05: unsaved changes are asked about before leaving.
  const leave = useLeaveGuard(useConfirm(), t);

  const desktop = useMediaQuery(theme.breakpoints.up('md'));
  // LIV-09: a tab's own page has no way back; the arrow is for pages deeper in.
  const location = useLocation();
  const { openPalette } = useShell();
  const destination = useNavItems().some((item) => item.path === location.pathname);

  const crumbs = breadcrumbs || [];
  const resolvedTitle = title ?? (crumbs.length ? t(crumbs[crumbs.length - 1]) : '');
  // LIV-16: the browser tab says which screen this is.
  useEffect(() => {
    if (typeof resolvedTitle === 'string' && resolvedTitle) {
      document.title = `${resolvedTitle} · viper fleet`;
    }
  }, [resolvedTitle]);
  const parents = crumbs.slice(0, -1);

  // MOB-01: what scrolls under the header, on phones. The shrinking title gives its height back
  // to the page, so it only folds when there is clearly more to scroll, and opens at the top.
  const rootRef = useRef(null);
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const page = rootRef.current?.parentElement;
    if (desktop || !page) return undefined;
    const onScroll = ({ target }) => {
      if (target.clientHeight < page.clientHeight / 2) return;
      const room = target.scrollHeight - target.clientHeight;
      setScrolled((current) =>
        current ? target.scrollTop > 2 : target.scrollTop > 24 && room > 120,
      );
    };
    page.addEventListener('scroll', onScroll, { capture: true, passive: true });
    return () => page.removeEventListener('scroll', onScroll, { capture: true });
  }, [desktop]);

  const withBack = (!desktop && !destination) || back;
  const large = !desktop && destination && !back && !scrolled;
  const centered = !desktop && theme.platform === 'ios' && !actions && (withBack || scrolled);
  const searchable = !desktop && destination;

  return (
    <header
      ref={rootRef}
      className={cx(
        classes.root,
        large && classes.large,
        scrolled && classes.scrolled,
        'app-page-header',
      )}
    >
      {withBack && (
        <IconButton
          edge={desktop ? 'start' : undefined}
          onClick={() => leave(() => (backTo != null ? navigate(backTo) : goBack(navigate)))}
          aria-label={t('a11yBack')}
        >
          <BackIcon />
        </IconButton>
      )}
      {centered && !withBack && <span className={classes.balance} />}
      <div className={cx(classes.titles, centered && classes.centered)}>
        {desktop && parents.length > 0 && (
          <Breadcrumbs className={classes.crumbs} aria-label={t('a11yBreadcrumb')}>
            {parents.map((crumb) =>
              crumbLinks[crumb] ? (
                <Link
                  key={crumb}
                  component={RouterLink}
                  to={crumbLinks[crumb]}
                  underline="hover"
                  className={classes.crumb}
                >
                  {t(crumb)}
                </Link>
              ) : (
                <Typography key={crumb} className={classes.crumb}>
                  {t(crumb)}
                </Typography>
              ),
            )}
          </Breadcrumbs>
        )}
        <Typography
          id="page-title"
          variant={desktop ? 'h3' : 'h6'}
          component="h1"
          className={classes.title}
          noWrap
        >
          {resolvedTitle}
        </Typography>
        {desktop && description && (
          <Typography variant="body2" color="textSecondary">
            {description}
          </Typography>
        )}
      </div>
      {!desktop && <EnvironmentBadge />}
      {!desktop && <SocketStatusPill issuesOnly />}
      {actions && <div className={classes.actions}>{actions}</div>}
      {searchable && (
        <IconButton onClick={openPalette} aria-label={t('shellCommandPalette')}>
          <SearchRoundedIcon />
        </IconButton>
      )}
      {centered && withBack && !onOpenMenu && <span className={classes.balance} />}
      {onOpenMenu && (
        <Tooltip title={t('shellOpenMenu')}>
          <IconButton
            edge={desktop ? 'end' : undefined}
            onClick={onOpenMenu}
            aria-label={t('shellOpenMenu')}
          >
            <MenuOpenRoundedIcon />
          </IconButton>
        </Tooltip>
      )}
    </header>
  );
};

export default PageHeader;
