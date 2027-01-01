import { useState } from 'react';
import { Drawer, useMediaQuery } from '@mui/material';
import { useTheme } from '@mui/material/styles';
import { makeStyles } from 'tss-react/mui';
import { useSearchParams } from 'react-router-dom';
import PageHeader from './shell/PageHeader';
import { useTranslation } from './LocalizationProvider';
import useFeatures from '../util/useFeatures';

const useStyles = makeStyles()((theme) => ({
  root: {
    height: '100%',
    minHeight: 0,
    display: 'flex',
    [theme.breakpoints.down('md')]: {
      flexDirection: 'column',
    },
    '@media print': {
      height: 'auto',
      display: 'block',
    },
  },
  main: {
    flex: 1,
    minWidth: 0,
    minHeight: 0,
    display: 'flex',
    flexDirection: 'column',
  },
  content: {
    flex: 1,
    minHeight: 0,
    position: 'relative',
    overflowY: 'auto',
    display: 'flex',
    flexDirection: 'column',
    '@media print': {
      overflow: 'visible',
    },
  },
  // BRD-06: on a phone the section menu is navigation, so it is a navy surface like the rail,
  // with the current item as an aqua pill with ink text.
  mobileDrawer: {
    width: 300,
    maxWidth: '85vw',
    paddingTop: `calc(${theme.spacing(1)} + env(safe-area-inset-top, 0px))`,
    paddingBottom: `calc(${theme.spacing(1)} + env(safe-area-inset-bottom, 0px))`,
    paddingInline: theme.spacing(1),
    backgroundColor: theme.palette.chrome.background,
    backgroundImage: 'none',
    color: theme.palette.chrome.text,
    '& .MuiListSubheader-root': {
      backgroundColor: 'transparent',
      color: theme.palette.chrome.text,
    },
    '& .MuiDivider-root': {
      borderColor: theme.palette.chrome.border,
    },
    '& .MuiListItemButton-root': {
      color: theme.palette.chrome.text,
      borderRadius: 999,
      '& .MuiListItemIcon-root, & .MuiSvgIcon-root': { color: 'inherit' },
      '& .MuiListItemText-primary, & .MuiListItemText-secondary': { color: 'inherit' },
      '&:hover': {
        backgroundColor: theme.palette.chrome.backgroundHover,
        color: theme.palette.chrome.textStrong,
      },
      '&.Mui-selected, &.Mui-selected:hover': {
        backgroundColor: theme.palette.chrome.activeBackground,
        color: theme.palette.chrome.activeText,
      },
      '&.Mui-focusVisible': {
        outline: `2px solid ${theme.palette.chrome.activeBackground}`,
        outlineOffset: 2,
      },
    },
  },
}));

// Standard non-map page: a page header and a scrolling content area. On the desktop the area's
// pages are in the rail; on phones, and where the rail is turned off (ui.disableTabs), the area's
// menu opens as a drawer from the header (or with ?menu=true).
const PageLayout = ({ menu, breadcrumbs, title, description, actions, backTo, children }) => {
  const t = useTranslation();
  const { classes } = useStyles();
  const theme = useTheme();

  const desktop = useMediaQuery(theme.breakpoints.up('md'));

  const { disableTabs } = useFeatures();
  const menuInDrawer = Boolean(menu) && (!desktop || disableTabs);

  const [searchParams] = useSearchParams();
  const [openDrawer, setOpenDrawer] = useState(() => menuInDrawer && searchParams.has('menu'));

  return (
    <div className={classes.root}>
      {menuInDrawer && (
        <Drawer
          anchor="left"
          open={openDrawer}
          onClose={() => setOpenDrawer(false)}
          slotProps={{ paper: { className: classes.mobileDrawer, 'aria-label': t('shellMenu') } }}
        >
          {menu}
        </Drawer>
      )}
      <div className={classes.main}>
        <PageHeader
          breadcrumbs={breadcrumbs}
          title={title}
          description={description}
          actions={actions}
          backTo={backTo}
          onOpenMenu={menuInDrawer ? () => setOpenDrawer(true) : undefined}
        />
        <div className={classes.content}>{children}</div>
      </div>
    </div>
  );
};

export default PageLayout;
