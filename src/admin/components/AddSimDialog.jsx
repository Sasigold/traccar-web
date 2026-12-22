import { useMemo, useState } from 'react';
import {
  Autocomplete,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  TextField,
} from '@mui/material';
import { makeStyles } from 'tss-react/mui';
import { useTranslation } from '../../common/components/LocalizationProvider';
import ValidatedField from '../../common/components/ValidatedField';
import VehicleSelect from '../../common/components/VehicleSelect';
import { useCatch } from '../../reactHelper';
import { getFleetClient, unwrap } from '../../common/fleet/client';
import { fieldError, normalizeIccid, normalizeMsisdn } from '../../common/util/israeliFields';
import { keepOnBackdrop } from '../../common/util/formDialog';
import { simProviders } from '../simImport';

const useStyles = makeStyles()((theme) => ({
  form: {
    display: 'flex',
    flexDirection: 'column',
    gap: theme.spacing(2),
    paddingTop: theme.spacing(1),
  },
}));

// BIZ-05: one SIM card typed by hand. Unlike the import, a card that is already listed is refused
// and not updated. The database marks it active when it is in a device, else it is in stock.
const AddSimDialog = ({ sims, devices, onClose, onAdded }) => {
  const { classes } = useStyles();
  const t = useTranslation();
  const [form, setForm] = useState({ iccid: '', msisdn: '', carrier: '', deviceId: '' });
  // Someone else listed the card, or filled the device, after this page was loaded.
  const [taken, setTaken] = useState(null);
  const [saving, setSaving] = useState(false);

  const freeDevices = useMemo(() => {
    const used = new Set(sims.map((sim) => sim.traccar_device_id));
    return devices.filter((device) => !used.has(device.id));
  }, [sims, devices]);

  const set = (key) => (value) => {
    setForm((current) => ({ ...current, [key]: value }));
    if (taken === key) setTaken(null);
  };

  const iccid = normalizeIccid(form.iccid);
  const msisdn = normalizeMsisdn(form.msisdn);
  const listed = (value) => sims.some((sim) => sim.iccid === value);
  const valid =
    iccid && !fieldError('iccid', iccid) && !listed(iccid) && !fieldError('msisdn', msisdn);

  const save = useCatch(async () => {
    setSaving(true);
    try {
      unwrap(
        await getFleetClient()
          .from('sim_cards')
          .insert({
            iccid,
            msisdn: msisdn || null,
            carrier: form.carrier.trim() || null,
            traccar_device_id: form.deviceId ? Number(form.deviceId) : null,
          }),
      );
      onAdded(iccid);
    } catch (error) {
      if (error.kind !== 'duplicate') throw error;
      setTaken(/traccar_device_id/.test(error.detail) ? 'deviceId' : 'iccid');
    } finally {
      setSaving(false);
    }
  });

  return (
    <Dialog open onClose={keepOnBackdrop(onClose)} maxWidth="xs" fullWidth>
      <DialogTitle>{t('adminSimAdd')}</DialogTitle>
      <DialogContent>
        <div className={classes.form}>
          <ValidatedField
            kind="iccid"
            required
            autoFocus
            label={t('adminIccid')}
            value={form.iccid}
            onChange={set('iccid')}
            duplicateOf={(value) => listed(value) && value}
            error={taken === 'iccid'}
            helperText={taken === 'iccid' ? t('validationDuplicate').replace('{0}', iccid) : null}
          />
          <ValidatedField
            kind="msisdn"
            label={t('sharedPhone')}
            value={form.msisdn}
            onChange={set('msisdn')}
          />
          <Autocomplete
            freeSolo
            disableClearable
            options={simProviders}
            inputValue={form.carrier}
            onInputChange={(_, value) => set('carrier')(value)}
            renderInput={(params) => <TextField {...params} label={t('adminSimCarrier')} />}
          />
          <VehicleSelect
            label={t('adminDevice')}
            devices={freeDevices}
            value={form.deviceId}
            onChange={set('deviceId')}
            error={taken === 'deviceId'}
            helperText={t(taken === 'deviceId' ? 'adminSimDeviceTaken' : 'adminSimDeviceHelp')}
          />
        </div>
      </DialogContent>
      <DialogActions>
        <Button variant="outlined" color="inherit" onClick={onClose}>
          {t('sharedCancel')}
        </Button>
        <Button variant="contained" onClick={save} disabled={saving || !valid}>
          {t('sharedAdd')}
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default AddSimDialog;
