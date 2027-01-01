import { useTheme } from '@mui/material';
import ArrowBackIcon from '@mui/icons-material/ArrowBackRounded';
import ArrowForwardIcon from '@mui/icons-material/ArrowForwardRounded';
import ArrowBackIosNewRoundedIcon from '@mui/icons-material/ArrowBackIosNewRounded';
import ArrowForwardIosRoundedIcon from '@mui/icons-material/ArrowForwardIosRounded';

// An arrow, or the chevron an iPhone uses (MOB-01).
const BackIcon = () => {
  const theme = useTheme();
  const rtl = theme.direction === 'rtl';
  if (theme.platform === 'ios') {
    return rtl ? <ArrowForwardIosRoundedIcon /> : <ArrowBackIosNewRoundedIcon />;
  }
  return rtl ? <ArrowForwardIcon /> : <ArrowBackIcon />;
};

export default BackIcon;
