import { makeStyles } from 'tss-react/mui';
import { useTranslation } from '../common/components/LocalizationProvider';
import PageLayout from '../common/components/PageLayout';
import SettingsMenu from '../settings/components/SettingsMenu';
import SectionDirectory from '../settings/components/SectionDirectory';
import { useFleetSections } from '../settings/components/settingsSections';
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
    maxWidth: 1440,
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
    [theme.breakpoints.down('xl')]: {
      gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
    },
    [theme.breakpoints.down('sm')]: {
      gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
    },
    '& > div': {
      display: 'contents',
    },
  },
}));

// Top-level "Fleet" destination: the fleet menu's groups under what needs attention (ADM-02).
const FleetHubPage = () => {
  const { classes } = useStyles();
  const t = useTranslation();
  const sections = useFleetSections();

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
        <BenchmarkCard />
        <SectionDirectory id="fleet-hub" sections={sections} />
        <FleetSyncCard />
      </div>
    </PageLayout>
  );
};

export default FleetHubPage;
