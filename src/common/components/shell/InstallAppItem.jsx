import { useState } from 'react';
import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Typography,
} from '@mui/material';
import { makeStyles } from 'tss-react/mui';
import InstallMobileRoundedIcon from '@mui/icons-material/InstallMobileRounded';
import IosShareRoundedIcon from '@mui/icons-material/IosShareRounded';
import AddBoxRoundedIcon from '@mui/icons-material/AddBoxRounded';
import CheckCircleRoundedIcon from '@mui/icons-material/CheckCircleRounded';
import { BrandAppIcon } from '../brand/BrandLogo';
import { useTranslation } from '../LocalizationProvider';
import { promptInstall, useInstallMode } from '../../util/installApp';

const useStyles = makeStyles()((theme) => ({
  intro: {
    display: 'flex',
    alignItems: 'center',
    gap: theme.spacing(2),
    marginBottom: theme.spacing(2),
  },
  steps: {
    margin: 0,
    padding: 0,
    listStyle: 'none',
    display: 'flex',
    flexDirection: 'column',
    gap: theme.spacing(1),
  },
  step: {
    display: 'flex',
    alignItems: 'center',
    gap: theme.spacing(1.5),
    padding: theme.spacing(1.5),
    borderRadius: theme.tokens.radius.md,
    backgroundColor: theme.palette.surface.tint,
    color: theme.palette.text.primary,
    '& .MuiSvgIcon-root': { color: theme.palette.primary.main },
  },
}));

const STEPS = [
  { key: 'installStepShare', icon: IosShareRoundedIcon },
  { key: 'installStepAdd', icon: AddBoxRoundedIcon },
  { key: 'installStepDone', icon: CheckCircleRoundedIcon },
];

// MOB-02: "Install the app" in "More": the browser's own dialog on Android, and the three steps
// on an iPhone. Not shown once the app runs from the home screen.
const InstallAppItem = ({ className }) => {
  const { classes } = useStyles();
  const t = useTranslation();
  const mode = useInstallMode();
  const [open, setOpen] = useState(false);

  if (!mode) return null;
  return (
    <>
      <ListItemButton
        className={className}
        onClick={() => (mode === 'prompt' ? promptInstall() : setOpen(true))}
      >
        <ListItemIcon>
          <InstallMobileRoundedIcon />
        </ListItemIcon>
        <ListItemText primary={t('installApp')} secondary={t('installAppHint')} />
      </ListItemButton>
      <Dialog open={open} onClose={() => setOpen(false)} fullWidth maxWidth="xs">
        <DialogTitle>{t('installApp')}</DialogTitle>
        <DialogContent>
          <div className={classes.intro}>
            <BrandAppIcon size={56} />
            <Typography variant="body2" color="textSecondary">
              {t('installIntro')}
            </Typography>
          </div>
          <ol className={classes.steps}>
            {STEPS.map(({ key, icon: Icon }) => (
              <li key={key} className={classes.step}>
                <Icon />
                <span>{t(key)}</span>
              </li>
            ))}
          </ol>
        </DialogContent>
        <DialogActions>
          <Button variant="contained" onClick={() => setOpen(false)}>
            {t('installGotIt')}
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
};

export default InstallAppItem;
