import { useTheme } from '@mui/material/styles';
import useMediaQuery from '@mui/material/useMediaQuery';
import { makeStyles } from 'tss-react/mui';
import { useTranslation } from '../common/components/LocalizationProvider';
import PageLayout from '../common/components/PageLayout';
import SettingsMenu from '../settings/components/SettingsMenu';
import SectionDirectory from '../settings/components/SectionDirectory';
import { useFleetSections } from '../settings/components/settingsSections';
import { useShell } from '../common/components/shell/ShellContext';
import ExpiryAttention from './components/ExpiryAttention';
import FleetNow from './components/FleetNow';
import ExpiryTiles from './components/ExpiryTiles';
import FleetSyncCard from './components/FleetSyncCard';
import FleetKpis from './components/FleetKpis';
import BenchmarkCard from './components/BenchmarkCard';
import FleetSetupCard from './components/FleetSetupCard';

const useStyles = makeStyles()((theme) => ({
  root: {
    padding: theme.spacing(1, 3, 4),
    display: 'flex',
    flexDirection: 'column',
    gap: theme.spacing(3),
    maxWidth: 1680,
    width: '100%',
    [theme.breakpoints.down('md')]: {
      padding: theme.spacing(2, 2, 4),
    },
  },
  // One row of figures: the tiles of both components share this grid.
  figures: {
    display: 'grid',
    gridTemplateColumns: 'repeat(6, minmax(0, 1fr))',
    gap: theme.spacing(1.5),
    [theme.breakpoints.down('lg')]: {
      gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
    },
    [theme.breakpoints.down('sm')]: {
      gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
    },
    '& > div': {
      display: 'contents',
    },
  },
  overview: {
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 9fr) minmax(300px, 5fr)',
    gap: theme.spacing(2),
    alignItems: 'start',
    [theme.breakpoints.down('lg')]: {
      gridTemplateColumns: 'minmax(0, 1fr)',
    },
  },
}));

// Top-level "Fleet" destination: the fleet menu's groups under what needs attention (ADM-02).
const FleetHubPage = () => {
  const { classes } = useStyles();
  const t = useTranslation();
  const sections = useFleetSections();
  const theme = useTheme();
  const desktop = useMediaQuery(theme.breakpoints.up('md'));
  const { hasAreaNav, areaNavOpen } = useShell();

  return (
    <PageLayout
      menu={<SettingsMenu />}
      breadcrumbs={['fleetTitle']}
      description={t('fleetHubDescription')}
    >
      <div className={classes.root}>
        <FleetSetupCard />
        <div className={classes.figures}>
          <ExpiryTiles />
          <FleetKpis />
        </div>
        <div className={classes.overview}>
          {desktop && <FleetNow />}
          <ExpiryAttention limit={6} title={t('fleetExpiriesPage')} />
        </div>
        <BenchmarkCard />
        {/* The same pages stand in the menu beside the page when it is open. */}
        {!(hasAreaNav && areaNavOpen) && <SectionDirectory id="fleet-hub" sections={sections} />}
        <FleetSyncCard />
      </div>
    </PageLayout>
  );
};

export default FleetHubPage;
