import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useSelector } from 'react-redux';
import {
  ButtonBase,
  Collapse,
  IconButton,
  ListItemText,
  Menu,
  MenuItem,
  Tooltip,
} from '@mui/material';
import { makeStyles } from 'tss-react/mui';
import KeyboardDoubleArrowLeftRoundedIcon from '@mui/icons-material/KeyboardDoubleArrowLeftRounded';
import KeyboardDoubleArrowRightRoundedIcon from '@mui/icons-material/KeyboardDoubleArrowRightRounded';
import ExpandMoreRoundedIcon from '@mui/icons-material/ExpandMoreRounded';
import BackIcon from '../BackIcon';
import BrandLogo, { BrandSymbol } from '../brand/BrandLogo';
import { useTranslation } from '../LocalizationProvider';
import useRail from './railModel';
import { useShell } from './ShellContext';
import { prefetchRoute } from '../../util/prefetchRoute';

const useStyles = makeStyles()((theme, { collapsed }) => ({
  root: {
    gridRow: '1 / -1',
    width: collapsed ? theme.dimensions.railWidthCollapsed : theme.dimensions.railWidth,
    display: 'flex',
    flexDirection: 'column',
    minHeight: 0,
    // Navy navigation with an aqua active item (brand book page 14), in both modes.
    backgroundColor: theme.palette.chrome.background,
    color: theme.palette.chrome.text,
    borderInlineEnd: `1px solid ${theme.palette.chrome.border}`,
    transition: theme.transitions.create('width', {
      duration: theme.tokens.motion.duration.enter,
      easing: theme.tokens.motion.easing.emphasized,
    }),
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
    justifyContent: collapsed ? 'center' : 'flex-start',
    paddingInline: collapsed ? 0 : theme.spacing(2.5),
  },
  logoImage: {
    maxHeight: 30,
    maxWidth: 180,
  },
  scroll: {
    flex: 1,
    minHeight: 0,
    overflowY: 'auto',
    overflowX: 'hidden',
    padding: theme.spacing(1, collapsed ? 1.5 : 1.25, 2),
    scrollbarColor: `${theme.palette.chrome.border} transparent`,
  },
  list: {
    listStyle: 'none',
    margin: 0,
    padding: 0,
    display: 'flex',
    flexDirection: 'column',
    gap: 1,
  },
  section: {
    '& + &': {
      marginTop: collapsed ? theme.spacing(1) : theme.spacing(2),
      ...(collapsed && {
        paddingTop: theme.spacing(1),
        borderTop: `1px solid ${theme.palette.chrome.border}`,
      }),
    },
  },
  heading: {
    display: 'block',
    margin: 0,
    padding: theme.spacing(0, 1.25, 0.5),
    fontSize: '0.75rem',
    fontWeight: 600,
    lineHeight: '20px',
    color: theme.palette.chrome.text,
  },
  item: {
    display: 'flex',
    justifyContent: collapsed ? 'center' : 'flex-start',
    width: '100%',
    height: collapsed ? 40 : 34,
    gap: theme.spacing(1.25),
    paddingInline: collapsed ? 0 : theme.spacing(1.25),
    borderRadius: theme.tokens.radius.sm,
    color: theme.palette.chrome.text,
    fontFamily: theme.typography.fontFamily,
    fontSize: '0.875rem',
    fontWeight: 500,
    textAlign: 'start',
    textDecoration: 'none',
    transition: theme.transitions.create(['background-color', 'color'], {
      duration: theme.tokens.motion.duration.fast,
    }),
    '& svg': {
      flexShrink: 0,
      fontSize: collapsed ? 20 : 18,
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
  // A group that holds the open page, seen from outside (folded rail or folded group).
  holds: {
    color: theme.palette.chrome.textStrong,
    fontWeight: 600,
    ...(collapsed && { backgroundColor: theme.palette.chrome.backgroundHover }),
  },
  label: {
    flex: 1,
    minWidth: 0,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  chevron: {
    transition: theme.transitions.create('transform', {
      duration: theme.tokens.motion.duration.base,
    }),
  },
  chevronOpen: {
    transform: 'rotate(180deg)',
  },
  nested: {
    // The open group's pages hang from a hairline under the group's icon.
    position: 'relative',
    marginInlineStart: theme.spacing(2.25),
    paddingInlineStart: theme.spacing(1.25),
    paddingBlock: theme.spacing(0.25),
    borderInlineStart: `1px solid ${theme.palette.chrome.borderStrong}`,
    '& a': {
      height: 32,
      fontSize: '0.8125rem',
    },
  },
  back: {
    marginBottom: theme.spacing(1.5),
  },
  areaTitle: {
    margin: 0,
    padding: theme.spacing(0, 1.25, 1.5),
    fontSize: '1.0625rem',
    fontWeight: 600,
    color: theme.palette.chrome.textStrong,
  },
  footer: {
    flexShrink: 0,
    padding: theme.spacing(1, collapsed ? 1.5 : 1.25),
    display: 'flex',
    flexDirection: 'column',
    gap: 1,
    borderTop: `1px solid ${theme.palette.chrome.border}`,
  },
  collapse: {
    alignSelf: collapsed ? 'center' : 'flex-end',
    color: theme.palette.chrome.text,
    '&:hover': {
      backgroundColor: theme.palette.chrome.backgroundHover,
      color: theme.palette.chrome.textStrong,
    },
  },
}));

const RailLink = ({ item, classes, cx, collapsed, placement, onClick }) => {
  const t = useTranslation();
  const Icon = item.icon;
  const target = item.href
    ? { component: 'a', href: item.href, target: '_blank', rel: 'noreferrer' }
    : { component: Link, to: item.path };
  const button = (
    <ButtonBase
      {...target}
      onClick={onClick}
      className={cx(classes.item, item.selected && classes.selected)}
      aria-current={item.selected ? 'page' : undefined}
      aria-label={collapsed ? t(item.titleKey) : undefined}
      // LIV-16: the screen starts loading on hover or focus.
      onPointerEnter={() => item.path && prefetchRoute(item.path)}
      onFocus={() => item.path && prefetchRoute(item.path)}
    >
      {Icon && <Icon />}
      {!collapsed && <span className={classes.label}>{t(item.titleKey)}</span>}
    </ButtonBase>
  );
  return collapsed ? (
    <Tooltip title={t(item.titleKey)} placement={placement}>
      {button}
    </Tooltip>
  ) : (
    button
  );
};

// A group of pages: unfolds in place, or as a menu beside the folded rail.
const RailGroup = ({ group, open, onToggle, classes, cx, collapsed, placement }) => {
  const t = useTranslation();
  const [anchor, setAnchor] = useState(null);
  const Icon = group.icon;

  if (collapsed) {
    return (
      <>
        <Tooltip title={anchor ? '' : t(group.titleKey)} placement={placement}>
          <ButtonBase
            className={cx(classes.item, group.selected && classes.holds)}
            aria-label={t(group.titleKey)}
            aria-haspopup="menu"
            aria-expanded={Boolean(anchor)}
            onClick={(event) => setAnchor(event.currentTarget)}
          >
            <Icon />
          </ButtonBase>
        </Tooltip>
        <Menu
          anchorEl={anchor}
          open={Boolean(anchor)}
          onClose={() => setAnchor(null)}
          // The RTL plugin does not reach these, so the menu opens towards the page by hand.
          anchorOrigin={{ vertical: 'top', horizontal: placement }}
          transformOrigin={{
            vertical: 'top',
            horizontal: placement === 'left' ? 'right' : 'left',
          }}
        >
          {group.items.map((item) => (
            <MenuItem
              key={item.key}
              component={Link}
              to={item.path}
              selected={item.selected}
              onClick={() => setAnchor(null)}
            >
              <ListItemText>{t(item.titleKey)}</ListItemText>
            </MenuItem>
          ))}
        </Menu>
      </>
    );
  }

  return (
    <>
      <ButtonBase
        className={cx(classes.item, group.selected && classes.holds)}
        aria-expanded={open}
        onClick={onToggle}
      >
        <Icon />
        <span className={classes.label}>{t(group.titleKey)}</span>
        <ExpandMoreRoundedIcon className={cx(classes.chevron, open && classes.chevronOpen)} />
      </ButtonBase>
      <Collapse in={open} timeout={180} unmountOnExit>
        <ul className={cx(classes.list, classes.nested)} aria-label={t(group.titleKey)}>
          {group.items.map((item) => (
            <li key={item.key}>
              <RailLink item={{ ...item, icon: null }} classes={classes} cx={cx} />
            </li>
          ))}
        </ul>
      </Collapse>
    </>
  );
};

const NavRail = () => {
  const { railCollapsed: collapsed, toggleRail } = useShell();
  const { classes, cx, theme } = useStyles({ collapsed });
  const t = useTranslation();
  const { main, footer, area } = useRail();
  const scrollRef = useRef(null);

  const logo = useSelector((state) => state.session.server.attributes?.logo);

  // One group open at a time, the one of the open page until another is chosen.
  const holding = main
    .flatMap((section) => section.entries)
    .find((entry) => entry.type === 'group' && entry.selected)?.key;
  const [opened, setOpened] = useState(holding ?? null);
  const [shownFor, setShownFor] = useState(holding);
  if (holding !== shownFor) {
    setShownFor(holding);
    setOpened(holding ?? null);
  }

  // "Back" shows the main menu without leaving the open settings page.
  const [leftArea, setLeftArea] = useState(null);
  const areaKey = area?.key ?? null;
  if (leftArea && leftArea !== areaKey) {
    setLeftArea(null);
  }
  const drilled = area && leftArea !== areaKey ? area : null;

  // The open page is in view after a reload or a jump from the search window.
  const current = [...main.flatMap((s) => s.entries), ...(drilled?.sections ?? [])]
    .flatMap((entry) => entry.items ?? entry.entries ?? [entry])
    .find((item) => item.selected)?.key;
  // Groups that arrive later (the fleet's permissions) push the page down.
  const entryCount = main.reduce((sum, section) => sum + section.entries.length, 0);
  useEffect(() => {
    const timer = setTimeout(() => {
      const box = scrollRef.current;
      const page = box?.querySelector('[aria-current="page"]');
      if (!page) return;
      const { top, bottom } = page.getBoundingClientRect();
      const frame = box.getBoundingClientRect();
      if (top < frame.top || bottom > frame.bottom - 16) {
        page.scrollIntoView({ block: 'center' });
      }
    }, theme.tokens.motion.duration.slow);
    return () => clearTimeout(timer);
  }, [current, entryCount, theme]);

  const rtl = theme.direction === 'rtl';
  const placement = rtl ? 'left' : 'right';
  const CollapseIcon =
    collapsed === rtl ? KeyboardDoubleArrowLeftRoundedIcon : KeyboardDoubleArrowRightRoundedIcon;
  const shared = { classes, cx, collapsed, placement };

  const renderSection = (section) => (
    <div key={section.key} className={classes.section}>
      {section.titleKey && !collapsed && (
        <span className={classes.heading} id={`rail-${section.key}`}>
          {t(section.titleKey)}
        </span>
      )}
      <ul className={classes.list} aria-label={section.titleKey ? t(section.titleKey) : undefined}>
        {section.entries.map((entry) => (
          <li key={entry.key}>
            {entry.type === 'group' ? (
              <RailGroup
                {...shared}
                group={entry}
                open={opened === entry.key}
                onToggle={() => setOpened(opened === entry.key ? null : entry.key)}
              />
            ) : (
              <RailLink {...shared} item={entry} />
            )}
          </li>
        ))}
      </ul>
    </div>
  );

  return (
    <nav className={`${classes.root} app-rail`} aria-label={t('shellNavigation')}>
      <div className={classes.brand}>
        {collapsed ? (
          <BrandSymbol size={28} color={theme.palette.brand.aqua} title="viper fleet" />
        ) : logo ? (
          <img className={classes.logoImage} src={logo} alt="" />
        ) : (
          <BrandLogo variant="reverse" height={30} />
        )}
      </div>
      <div className={classes.scroll} ref={scrollRef}>
        {drilled ? (
          <>
            <Tooltip title={collapsed ? t('shellBackToMenu') : ''} placement={placement}>
              <ButtonBase
                className={cx(classes.item, classes.back)}
                aria-label={t('shellBackToMenu')}
                onClick={() => setLeftArea(drilled.key)}
              >
                <BackIcon />
                {!collapsed && <span className={classes.label}>{t('shellBackToMenu')}</span>}
              </ButtonBase>
            </Tooltip>
            {!collapsed && (
              <ButtonBase component={Link} to={drilled.path} className={classes.areaTitle}>
                {t(drilled.titleKey)}
              </ButtonBase>
            )}
            {drilled.sections.map(renderSection)}
          </>
        ) : (
          main.map(renderSection)
        )}
      </div>
      <div className={classes.footer}>
        {!drilled &&
          footer.map((item) => (
            // Choosing the area again brings its pages back, also from one of its pages.
            <RailLink key={item.key} {...shared} item={item} onClick={() => setLeftArea(null)} />
          ))}
        <Tooltip
          title={collapsed ? t('shellExpandMenu') : t('shellCollapseMenu')}
          placement={placement}
        >
          <IconButton className={classes.collapse} onClick={toggleRail} size="small">
            <CollapseIcon fontSize="small" />
          </IconButton>
        </Tooltip>
      </div>
    </nav>
  );
};

export default NavRail;
