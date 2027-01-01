import { Typography } from '@mui/material';
import { makeStyles } from 'tss-react/mui';
import { useTranslation } from '../../common/components/LocalizationProvider';
import { SettingsList } from './SettingsList';

const useStyles = makeStyles()((theme) => ({
  // Sections of different lengths pack into columns, read from top to bottom.
  root: {
    columns: '320px 3',
    columnGap: theme.spacing(2),
    '& > section': {
      breakInside: 'avoid',
      paddingBottom: theme.spacing(3),
    },
  },
  title: {
    color: theme.palette.text.secondary,
    fontWeight: 600,
    marginBottom: theme.spacing(1),
    paddingInline: theme.spacing(0.5),
  },
}));

// The pages of an area (fleet, reports, settings) by section: one card of rows for each.
const SectionDirectory = ({ id, sections, linkOf = (item) => item.path }) => {
  const { classes } = useStyles();
  const t = useTranslation();
  return (
    <div className={classes.root}>
      {sections.map((section) => (
        <section key={section.id} aria-labelledby={`${id}-${section.id}`}>
          <Typography
            variant="body2"
            component="h2"
            id={`${id}-${section.id}`}
            className={classes.title}
          >
            {t(section.titleKey)}
          </Typography>
          <SettingsList
            label={t(section.titleKey)}
            items={section.items.map((item) => ({
              id: item.id,
              icon: item.icon,
              title: t(item.titleKey),
              description: t(item.descriptionKey),
              to: item.href ? undefined : linkOf(item),
              href: item.href,
            }))}
          />
        </section>
      ))}
    </div>
  );
};

export default SectionDirectory;
