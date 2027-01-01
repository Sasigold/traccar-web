import { Link, useLocation } from 'react-router-dom';
import { ButtonBase } from '@mui/material';
import { makeStyles } from 'tss-react/mui';
import { BrandSymbol } from '../brand/BrandLogo';
import { useTranslation } from '../LocalizationProvider';
import { useRail } from './railModel';
import { prefetchRoute } from '../../util/prefetchRoute';

const useStyles = makeStyles()((theme) => ({
  root: {
    gridRow: '1 / -1',
    width: theme.dimensions.railWidth,
    display: 'flex',
    flexDirection: 'column',
    minHeight: 0,
    // Navy navigation with an aqua active item (brand book page 14), in both modes.
    backgroundColor: theme.palette.chrome.background,
    color: theme.palette.chrome.text,
    overflow: 'hidden',
    zIndex: theme.layers.rail,
    '@media print': {
      display: 'none',
    },
  },
  brand: {
    height: theme.dimensions.topBarHeight,
    flexShrink: 0,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  list: {
    listStyle: 'none',
    margin: 0,
    padding: theme.spacing(1, 1),
    display: 'flex',
    flexDirection: 'column',
    gap: theme.spacing(0.5),
  },
  scroll: {
    flex: 1,
    minHeight: 0,
    overflowY: 'auto',
    scrollbarWidth: 'none',
  },
  // An icon over its name: the main areas are read, not guessed.
  item: {
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'center',
    width: '100%',
    height: 56,
    gap: 3,
    borderRadius: theme.tokens.radius.md,
    color: theme.palette.chrome.text,
    fontFamily: theme.typography.fontFamily,
    fontSize: '0.75rem',
    fontWeight: 500,
    lineHeight: '16px',
    textDecoration: 'none',
    transition: theme.transitions.create(['background-color', 'color'], {
      duration: theme.tokens.motion.duration.fast,
    }),
    '& svg': {
      fontSize: 22,
    },
    '&:hover': {
      backgroundColor: theme.palette.chrome.backgroundHover,
      color: theme.palette.chrome.textStrong,
    },
    '&:focus-visible': {
      outline: `2px solid ${theme.palette.chrome.activeBackground}`,
      outlineOffset: -2,
    },
  },
  selected: {
    '&, &:hover': {
      backgroundColor: theme.palette.chrome.activeBackground,
      color: theme.palette.chrome.activeText,
      fontWeight: 600,
    },
    '&:focus-visible': {
      outlineColor: theme.palette.chrome.activeText,
    },
  },
}));

// The narrow main navigation of the desktop. The pages of each area are in AreaNav beside it.
const NavRail = () => {
  const { classes, cx, theme } = useStyles();
  const t = useTranslation();
  const { pathname } = useLocation();
  const { main, footer } = useRail();

  const renderItem = (item) => {
    const Icon = item.icon;
    const selected = item.match(pathname);
    return (
      <li key={item.key}>
        <ButtonBase
          component={Link}
          to={item.path}
          className={cx(classes.item, selected && classes.selected)}
          // The full name, where the rail shows a shorter one.
          aria-label={item.shortTitleKey === item.titleKey ? undefined : t(item.titleKey)}
          aria-current={selected ? 'page' : undefined}
          // LIV-16: the screen starts loading on hover or focus.
          onPointerEnter={() => prefetchRoute(item.path)}
          onFocus={() => prefetchRoute(item.path)}
        >
          <Icon />
          <span>{t(item.shortTitleKey)}</span>
        </ButtonBase>
      </li>
    );
  };

  return (
    <nav className={`${classes.root} app-rail`} aria-label={t('shellNavigation')}>
      <div className={classes.brand}>
        <BrandSymbol size={30} color={theme.palette.brand.aqua} title="viper fleet" />
      </div>
      <div className={classes.scroll}>
        <ul className={classes.list}>{main.map(renderItem)}</ul>
      </div>
      <ul className={classes.list}>{footer.map(renderItem)}</ul>
    </nav>
  );
};

export default NavRail;
