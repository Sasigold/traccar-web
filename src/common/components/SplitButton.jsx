import { useRef, useState } from 'react';
import { Button, ButtonGroup, Menu, MenuItem, Typography } from '@mui/material';
import ArrowDropDownIcon from '@mui/icons-material/ArrowDropDownRounded';
import { useTranslation } from './LocalizationProvider';

const SplitButton = ({
  fullWidth,
  variant,
  color,
  disabled,
  onClick,
  options,
  selected,
  setSelected,
}) => {
  const t = useTranslation();
  const anchorRef = useRef();
  const [menuAnchorEl, setMenuAnchorEl] = useState(null);

  return (
    <>
      <ButtonGroup fullWidth={fullWidth} variant={variant} color={color} ref={anchorRef}>
        <Button disabled={disabled} onClick={() => onClick(selected)}>
          <Typography variant="button" noWrap>
            {options[selected]}
          </Typography>
        </Button>
        {/* The arrow keeps the group's size, so both halves share one height and one line. */}
        <Button
          fullWidth={false}
          sx={{ flex: 'none', minWidth: 44, paddingInline: 0.5 }}
          aria-label={t('a11yMoreActions')}
          aria-haspopup="menu"
          aria-expanded={Boolean(menuAnchorEl)}
          onClick={() => setMenuAnchorEl(anchorRef.current)}
        >
          <ArrowDropDownIcon />
        </Button>
      </ButtonGroup>
      <Menu
        open={!!menuAnchorEl}
        anchorEl={menuAnchorEl}
        onClose={() => setMenuAnchorEl(null)}
        anchorOrigin={{
          vertical: 'bottom',
          horizontal: 'right',
        }}
      >
        {Object.entries(options).map(([key, value]) => (
          <MenuItem
            key={key}
            onClick={() => {
              setSelected(key);
              setMenuAnchorEl(null);
            }}
          >
            {value}
          </MenuItem>
        ))}
      </Menu>
    </>
  );
};

export default SplitButton;
