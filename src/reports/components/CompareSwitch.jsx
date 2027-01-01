import { use } from 'react';
import { createPortal } from 'react-dom';
import { FormControlLabel, Switch } from '@mui/material';
import { useTranslation } from '../../common/components/LocalizationProvider';
import { ReportFilterOptionsContext } from './reportColumns';

// REP-09: "compare with the previous period" in a report's filter. It sits on the line under the
// fields, so the fields and the main action keep one row.
const CompareSwitch = ({ checked, onChange }) => {
  const t = useTranslation();
  const slot = use(ReportFilterOptionsContext);
  return (
    slot &&
    createPortal(
      <FormControlLabel
        sx={{ whiteSpace: 'nowrap', marginInline: 0.5 }}
        slotProps={{ typography: { variant: 'body2' } }}
        control={
          <Switch size="small" checked={checked} onChange={(e) => onChange(e.target.checked)} />
        }
        label={t('reportComparePrevious')}
      />,
      slot,
    )
  );
};

export default CompareSwitch;
