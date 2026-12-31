import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Button, ListItemIcon, ListItemText, Menu, MenuItem } from '@mui/material';
import AddRoundedIcon from '@mui/icons-material/AddRounded';
import { useTranslation } from '../LocalizationProvider';
import useCreateActions from './useCreateActions';

// What people open most often, from any screen: one menu, only with what the user may create.
const QuickCreate = () => {
  const t = useTranslation();
  const [anchor, setAnchor] = useState(null);
  const items = useCreateActions();

  if (!items.length) {
    return null;
  }
  return (
    <>
      <Button
        size="small"
        variant="outlined"
        startIcon={<AddRoundedIcon />}
        aria-haspopup="menu"
        aria-expanded={Boolean(anchor)}
        onClick={(event) => setAnchor(event.currentTarget)}
      >
        {t('shellCreate')}
      </Button>
      <Menu anchorEl={anchor} open={Boolean(anchor)} onClose={() => setAnchor(null)}>
        {items.map(({ key, titleKey, path, icon: Icon }) => (
          <MenuItem key={key} component={Link} to={path} onClick={() => setAnchor(null)}>
            <ListItemIcon>
              <Icon fontSize="small" />
            </ListItemIcon>
            <ListItemText>{t(titleKey)}</ListItemText>
          </MenuItem>
        ))}
      </Menu>
    </>
  );
};

export default QuickCreate;
