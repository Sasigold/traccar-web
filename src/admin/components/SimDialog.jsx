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
import { useConfirm } from '../../common/components/confirm/ConfirmProvider';
import { keepOnBackdrop } from '../../common/util/formDialog';
import { simProviders } from '../simImport';

const useStyles = makeStyles()((theme) => ({
  form: {
    display: 'flex',
    flexDirection: 'column',
    gap: theme.spacing(2),
    paddingTop: theme.spacing(1),
  },
  spacer: {
    flex: 1,
  },
}));

// BIZ-05: one SIM card, added by hand or (with `sim`) edited and deleted. Unlike the import, an
// ICCID that is already listed is refused and not updated. The database marks a card active when it
// is put in a device, and in stock when it is taken out. `onSaved` gets the message to show.
const SimDialog = ({ sim, sims, devices, onClose, onSaved }) => {
  const { classes } = useStyles();
  const t = useTranslation();
  const [form, setForm] = useState(() => ({
    iccid: sim?.iccid ?? '',
    msisdn: sim?.msisdn ?? '',
    carrier: sim?.carrier ?? '',
    deviceId: sim?.traccar_device_id ? String(sim.traccar_device_id) : '',
  }));
  // Someone else listed the card, or filled the device, after this page was loaded.
  const [taken, setTaken] = useState(null);
  const [saving, setSaving] = useState(false);

  const others = useMemo(() => sims.filter((row) => row.iccid !== sim?.iccid), [sims, sim]);
  const freeDevices = useMemo(() => {
    const used = new Set(others.map((row) => row.traccar_device_id));
    return devices.filter((device) => !used.has(device.id));
  }, [others, devices]);

  const set = (key) => (value) => {
    setForm((current) => ({ ...current, [key]: value }));
    if (taken === key) setTaken(null);
  };

  const iccid = normalizeIccid(form.iccid);
  const msisdn = normalizeMsisdn(form.msisdn);
  const listed = (value) => others.some((row) => row.iccid === value);
  const valid =
    iccid && !fieldError('iccid', iccid) && !listed(iccid) && !fieldError('msisdn', msisdn);

  const save = useCatch(async () => {
    setSaving(true);
    try {
      const values = {
        iccid,
        msisdn: msisdn || null,
        carrier: form.carrier.trim() || null,
        traccar_device_id: form.deviceId ? Number(form.deviceId) : null,
      };
      const table = getFleetClient().from('sim_cards');
      unwrap(await (sim ? table.update(values).eq('iccid', sim.iccid) : table.insert(values)));
      onSaved(t(sim ? 'adminSimSaved' : 'adminSimAdded').replace('{0}', iccid));
    } catch (error) {
      if (error.kind !== 'duplicate') throw error;
      setTaken(/traccar_device_id/.test(error.detail) ? 'deviceId' : 'iccid');
    } finally {
      setSaving(false);
    }
  });

  const confirm = useConfirm();
  const remove = useCatch(async () => {
    const device = devices.find((item) => item.id === sim.traccar_device_id);
    if (
      !(await confirm({
        title: t('adminSimDeleteConfirm').replace('{0}', sim.iccid),
        message: device
          ? t('adminSimDeleteInDevice').replace('{0}', device.name)
          : t('adminSimDeleteConsequence'),
        confirmLabel: t('adminSimDelete'),
      }))
    ) {
      return;
    }
    setSaving(true);
    try {
      unwrap(await getFleetClient().from('sim_cards').delete().eq('iccid', sim.iccid));
      onSaved(t('adminSimDeleted').replace('{0}', sim.iccid));
    } finally {
      setSaving(false);
    }
  });

  return (
    <Dialog open onClose={keepOnBackdrop(onClose)} maxWidth="xs" fullWidth>
      <DialogTitle>{t(sim ? 'adminSimEdit' : 'adminSimAdd')}</DialogTitle>
      <DialogContent>
        <div className={classes.form}>
          <ValidatedField
            kind="iccid"
            required
            autoFocus={!sim}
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
        {sim && (
          <>
            <Button color="error" onClick={remove} disabled={saving}>
              {t('adminSimDelete')}
            </Button>
            <span className={classes.spacer} />
          </>
        )}
        <Button variant="outlined" color="inherit" onClick={onClose}>
          {t('sharedCancel')}
        </Button>
        <Button variant="contained" onClick={save} disabled={saving || !valid}>
          {t(sim ? 'sharedSave' : 'sharedAdd')}
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default SimDialog;
