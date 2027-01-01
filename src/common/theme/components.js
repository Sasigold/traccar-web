import { alpha } from '@mui/material/styles';
import { brandColors, navy, radius, shadows } from './tokens';
import { focusRing } from './surfaces';
import { assistantFace } from './fonts';

const tokenShadows = (theme) => shadows[theme.palette.mode];

// True when the server has not overridden the brand primary color.
const brandPrimary = (theme) =>
  [brandColors.navy, brandColors.aqua].includes(theme.palette.primary.main);

const ctaStyles = (theme) => ({
  backgroundColor: theme.palette.cta.main,
  color: theme.palette.cta.contrastText,
  '&:hover': {
    backgroundColor: theme.palette.cta.hover,
  },
});

const STATUS_COLORS = ['success', 'warning', 'error', 'info'];

// A status label is a pale tint of its status color with a dot (or the label's own icon) in the
// full color. The words stay in the text color, so amber and aqua keep AA contrast.
const statusChip = (theme, color) => {
  const { main } = theme.palette[color];
  const tint = alpha(main, theme.palette.mode === 'dark' ? 0.18 : 0.12);
  return {
    backgroundColor: tint,
    color: theme.palette.text.primary,
    '&.MuiChip-clickable:hover, &.Mui-focusVisible': {
      backgroundColor: alpha(main, 0.24),
    },
    '& .MuiChip-icon, & .MuiChip-deleteIcon': {
      color: main,
    },
    '&:not(:has(> .MuiChip-icon))::before': {
      content: '""',
      width: 6,
      height: 6,
      flexShrink: 0,
      marginInlineStart: 8,
      borderRadius: '50%',
      backgroundColor: main,
    },
    '&:not(:has(> .MuiChip-icon)) .MuiChip-label': {
      paddingInlineStart: 6,
    },
  };
};

// MOB-01: what a phone control answers with. iOS dims what is pressed; Android ripples.
export const platformComponents = (platform) =>
  platform === 'ios'
    ? {
        MuiButtonBase: {
          defaultProps: { disableRipple: true },
          styleOverrides: {
            root: {
              '&:active': { opacity: 0.55 },
            },
          },
        },
      }
    : {};

// On a phone a menu is a sheet at the bottom of the screen, in reach of the thumb. The position
// MUI computes is an inline style, so it is overridden with !important.
const phoneMenuSheet = (theme) => ({
  [theme.breakpoints.down('sm')]: {
    top: 'auto !important',
    bottom: '0 !important',
    left: '0 !important',
    right: '0 !important',
    width: '100%',
    maxWidth: '100%',
    minWidth: '0 !important',
    maxHeight: '75dvh',
    transformOrigin: 'bottom center !important',
    borderRadius: `${radius.xl}px ${radius.xl}px 0 0`,
    paddingBottom: 'env(safe-area-inset-bottom, 0px)',
    boxShadow: tokenShadows(theme).xl,
    animation: `vf-menu-in ${theme.tokens.motion.duration.enter}ms ${theme.tokens.motion.easing.emphasized}`,
    '@keyframes vf-menu-in': {
      from: { opacity: 1, transform: 'translateY(100%)' },
      to: { opacity: 1, transform: 'none' },
    },
    '@media (prefers-reduced-motion: reduce)': { animation: 'none' },
  },
});

export default {
  MuiUseMediaQuery: {
    defaultProps: {
      noSsr: true,
    },
  },
  MuiCssBaseline: {
    styleOverrides: (theme) => ({
      '@font-face': assistantFace,
      html: {
        colorScheme: theme.palette.mode,
      },
      body: {
        backgroundColor: theme.palette.background.default,
        WebkitFontSmoothing: 'antialiased',
        MozOsxFontSmoothing: 'grayscale',
        textRendering: 'optimizeLegibility',
      },
      '*': {
        scrollbarWidth: 'thin',
        scrollbarColor: `${alpha(theme.palette.text.primary, 0.18)} transparent`,
      },
      '*::-webkit-scrollbar': { width: 10, height: 10 },
      '*::-webkit-scrollbar-thumb': {
        backgroundColor: alpha(theme.palette.text.primary, 0.18),
        borderRadius: radius.pill,
        border: '2px solid transparent',
        backgroundClip: 'content-box',
      },
      '*::-webkit-scrollbar-thumb:hover': {
        backgroundColor: alpha(theme.palette.text.primary, 0.3),
      },
      '*::-webkit-scrollbar-track': { background: 'transparent' },
      // Every focusable element shows the same ring when reached by keyboard. ":root" lifts it
      // above components that reset the outline (MUI ButtonBase sets outline: 0).
      ':root :focus-visible': {
        outline: `2px solid ${theme.palette.focus}`,
        outlineOffset: 2,
      },
      // Text fields draw the ring on their outlined frame instead (MuiOutlinedInput).
      ':root .MuiInputBase-input:focus-visible': {
        outline: 'none',
      },
      // Names and values that may be Latin (vehicle names, plates, emails) take their direction
      // from their own text, so a long Latin name is cut at its end ("Delivery V…"), not at its
      // start ("…very Van"); alignment still follows the page.
      '.MuiTypography-noWrap, .MuiListItemText-primary, .MuiListItemText-secondary, .MuiSelect-select, .MuiChip-label, .MuiInputBase-input':
        {
          unicodeBidi: 'plaintext',
        },
      // MOB-01: 16px in a phone's fields; below that iOS zooms the page when a field is opened.
      '@media (max-width: 899.95px) and (pointer: coarse)': {
        '.MuiInputBase-input': {
          fontSize: '1rem',
        },
      },
      // The title a new screen moves the focus to is not a control: no ring around it.
      ':root #main-content h1[tabindex="-1"]:focus-visible': {
        outline: 'none',
      },
      // The app's frame is not text: a long press does not select it or open a link preview.
      '.app-tabs, .app-topbar, .app-page-header, [data-grabber]': {
        userSelect: 'none',
        WebkitTouchCallout: 'none',
      },
      // Addresses, passwords and phone numbers are always typed left to right.
      'input[type="email"], input[type="password"], input[type="url"], input[type="tel"]': {
        direction: 'ltr',
      },
      '::selection': {
        backgroundColor: alpha(brandColors.aqua, 0.35),
      },
      'html.theme-switching *': {
        transition: 'background-color 200ms ease, color 200ms ease, border-color 200ms ease',
      },
      '@media (prefers-reduced-motion: reduce)': {
        '*, *::before, *::after': {
          animationDuration: '0.01ms !important',
          animationIterationCount: '1 !important',
          transitionDuration: '0.01ms !important',
        },
      },
      '@media print': {
        body: { backgroundColor: brandColors.white },
      },
    }),
  },
  MuiPaper: {
    styleOverrides: {
      root: ({ theme }) => ({
        backgroundImage: 'none',
        border: `1px solid ${theme.palette.surface.border}`,
      }),
      rounded: { borderRadius: radius.md },
      elevation0: { boxShadow: 'none' },
      elevation1: ({ theme }) => ({ boxShadow: tokenShadows(theme).sm }),
      elevation2: ({ theme }) => ({ boxShadow: tokenShadows(theme).md }),
      elevation3: ({ theme }) => ({ boxShadow: tokenShadows(theme).lg }),
      elevation4: ({ theme }) => ({ boxShadow: tokenShadows(theme).xl }),
    },
  },
  MuiCard: {
    styleOverrides: {
      root: {
        borderRadius: radius.lg,
      },
    },
  },
  MuiDialog: {
    styleOverrides: {
      // ADM-29: on a phone a form dialog is a bottom sheet.
      container: ({ theme }) => ({
        [theme.breakpoints.down('sm')]: {
          '&:has(> .MuiDialog-paperFullWidth)': {
            alignItems: 'flex-end',
          },
        },
      }),
      paper: ({ theme }) => ({
        borderRadius: radius.lg,
        boxShadow: tokenShadows(theme).xl,
        backgroundImage: 'none',
        // ADM-24, ADM-29: on a phone a form dialog (fullWidth) is a bottom sheet across the
        // screen, as tall as it needs up to the top, its buttons kept in view; short
        // confirmations stay as cards.
        [theme.breakpoints.down('sm')]: {
          '&.MuiDialog-paperFullWidth': {
            margin: 0,
            width: '100%',
            maxWidth: '100%',
            maxHeight: 'calc(100dvh - 24px)',
            borderRadius: `${radius.xl}px ${radius.xl}px 0 0`,
          },
          '&.MuiDialog-paperFullWidth > .MuiDialogActions-root': {
            position: 'sticky',
            bottom: 0,
            zIndex: 1,
            backgroundColor: theme.palette.background.paper,
            borderTop: `1px solid ${theme.palette.surface.border}`,
            paddingBottom: 'calc(8px + env(safe-area-inset-bottom, 0px))',
          },
        },
      }),
    },
  },
  MuiBackdrop: {
    styleOverrides: {
      root: {
        backgroundColor: alpha(brandColors.ink, 0.5),
        backdropFilter: 'blur(6px)',
        '&.MuiBackdrop-invisible': {
          backgroundColor: 'transparent',
          backdropFilter: 'none',
        },
      },
    },
  },
  MuiDialogTitle: {
    styleOverrides: {
      root: ({ theme }) => ({
        fontWeight: 600,
        fontSize: '1.125rem',
        padding: theme.spacing(2.5, 3, 1.5),
      }),
    },
  },
  MuiDialogContent: {
    styleOverrides: {
      root: ({ theme }) => ({
        padding: theme.spacing(1, 3, 2),
      }),
    },
  },
  MuiDialogActions: {
    styleOverrides: {
      root: ({ theme }) => ({
        padding: theme.spacing(1.5, 3, 2.5),
        gap: theme.spacing(1),
      }),
    },
  },
  MuiOutlinedInput: {
    styleOverrides: {
      root: ({ theme }) => ({
        backgroundColor: theme.palette.background.paper,
        borderRadius: radius.sm,
        transition: 'box-shadow 160ms ease, border-color 160ms ease',
        '& .MuiOutlinedInput-notchedOutline': {
          borderColor: theme.palette.surface.borderStrong,
        },
        '&:hover .MuiOutlinedInput-notchedOutline': {
          borderColor: alpha(theme.palette.primary.main, 0.4),
        },
        '&.Mui-focused': {
          boxShadow: focusRing(theme),
        },
        '&.Mui-focused .MuiOutlinedInput-notchedOutline': {
          borderWidth: 1,
          borderColor: theme.palette.primary.main,
        },
        '&.Mui-disabled': {
          backgroundColor: theme.palette.surface.sunken,
        },
      }),
    },
  },
  MuiInputLabel: {
    styleOverrides: {
      root: {
        fontWeight: 500,
      },
    },
  },
  MuiFormControl: {
    defaultProps: {
      size: 'small',
    },
  },
  MuiTextField: {
    defaultProps: {
      size: 'small',
    },
  },
  MuiFormHelperText: {
    styleOverrides: {
      // Help text explains a disabled field too, so it keeps readable secondary contrast.
      root: ({ theme }) => ({
        marginInline: 2,
        '&.Mui-disabled': {
          color: theme.palette.text.secondary,
        },
      }),
    },
  },
  MuiButton: {
    defaultProps: {
      disableElevation: true,
    },
    styleOverrides: {
      root: ({ theme }) => ({
        borderRadius: radius.sm,
        fontWeight: 600,
        letterSpacing: 0,
        paddingInline: theme.spacing(2),
        transition: 'background-color 160ms ease, box-shadow 160ms ease, transform 160ms ease',
        '&:active': {
          transform: 'translateY(1px)',
        },
      }),
      sizeSmall: {
        height: 34,
        fontSize: '0.8125rem',
      },
      sizeMedium: ({ theme }) => ({
        height: 40,
        [theme.breakpoints.down('sm')]: {
          height: 44,
          borderRadius: radius.md,
        },
      }),
      sizeLarge: {
        height: 48,
        fontSize: '0.9375rem',
      },
      // Main actions are aqua with ink type in both modes (brand book page 06/17).
      // MUI 9 no longer resolves the compound `containedPrimary`/`containedSecondary` keys, so the
      // color is read from ownerState here instead.
      contained: ({ theme, ownerState }) => {
        const color = ownerState?.color ?? 'primary';
        if (color === 'primary') {
          return {
            ...(brandPrimary(theme) && ctaStyles(theme)),
            // A disabled main action stays in the brand's own tint instead of a neutral gray.
            '&.Mui-disabled': {
              backgroundColor: theme.palette.surface.tint,
              color: theme.palette.surface.textDisabled,
            },
          };
        }
        if (color === 'secondary') {
          return { color: theme.palette.secondary.contrastText };
        }
        return {};
      },
      outlined: ({ theme }) => ({
        borderColor: theme.palette.surface.borderStrong,
        backgroundColor: theme.palette.background.paper,
        '&:hover': {
          borderColor: alpha(theme.palette.primary.main, 0.5),
          backgroundColor: alpha(theme.palette.primary.main, 0.06),
        },
      }),
      text: ({ theme }) => ({
        '&:hover': {
          backgroundColor: alpha(theme.palette.primary.main, 0.08),
        },
      }),
    },
  },
  MuiIconButton: {
    styleOverrides: {
      root: ({ theme }) => ({
        borderRadius: radius.sm,
        transition: 'background-color 160ms ease, color 160ms ease',
        '&:hover': {
          backgroundColor: alpha(theme.palette.text.primary, 0.06),
        },
      }),
    },
  },
  MuiFab: {
    styleOverrides: {
      root: ({ theme }) => ({
        ...ctaStyles(theme),
        boxShadow: tokenShadows(theme).lg,
      }),
    },
  },
  MuiListItemButton: {
    styleOverrides: {
      root: ({ theme }) => ({
        position: 'relative',
        borderRadius: radius.sm,
        marginInline: theme.spacing(1),
        paddingInline: theme.spacing(1.5),
        width: 'auto',
        transition: 'background-color 140ms ease',
        '&:hover': {
          backgroundColor: alpha(theme.palette.text.primary, 0.05),
        },
        '&.Mui-selected': {
          backgroundColor: theme.palette.surface.tint,
          color: theme.palette.primary.main,
          '& .MuiListItemIcon-root': {
            color: theme.palette.primary.main,
          },
          '& .MuiListItemText-primary': {
            fontWeight: 600,
          },
          // Direction A: the selected item is an ice tile with filled-weight text, no side bar.
          '&:hover': {
            backgroundColor: theme.palette.surface.tint,
          },
        },
      }),
    },
  },
  MuiListItemIcon: {
    styleOverrides: {
      root: ({ theme }) => ({
        minWidth: 40,
        color: theme.palette.text.secondary,
      }),
    },
  },
  MuiListSubheader: {
    styleOverrides: {
      root: ({ theme }) => ({
        backgroundColor: 'transparent',
        color: theme.palette.text.secondary,
        fontSize: '0.75rem',
        fontWeight: 600,
        lineHeight: '32px',
        marginTop: theme.spacing(0.25),
        paddingInline: theme.spacing(2.5),
      }),
    },
  },
  MuiTabs: {
    styleOverrides: {
      indicator: {
        height: 2,
        borderRadius: 2,
      },
    },
  },
  MuiTab: {
    styleOverrides: {
      root: ({ theme }) => ({
        textTransform: 'none',
        fontWeight: 600,
        minHeight: 44,
        paddingInline: theme.spacing(2),
        '&.Mui-selected': {
          color: theme.palette.primary.main,
        },
      }),
    },
  },
  MuiChip: {
    styleOverrides: {
      root: ({ theme, ownerState }) => ({
        fontWeight: 600,
        borderRadius: radius.sm,
        // A chip that can be pressed is a filter: a quiet outline, filled navy when chosen.
        '&.MuiChip-clickable': {
          height: 30,
          fontWeight: 500,
          transition: 'background-color 140ms ease, border-color 140ms ease, color 140ms ease',
        },
        '&.MuiChip-clickable.MuiChip-outlined': {
          borderColor: theme.palette.surface.borderStrong,
          backgroundColor: theme.palette.background.paper,
          '&:hover': {
            borderColor: alpha(theme.palette.primary.main, 0.5),
            backgroundColor: theme.palette.surface.tint,
          },
        },
        // One look for a status everywhere, whichever variant the page asked for.
        ...(STATUS_COLORS.includes(ownerState?.color) && {
          borderColor: 'transparent',
          ...statusChip(theme, ownerState.color),
        }),
      }),
    },
  },
  MuiBadge: {
    styleOverrides: {
      badge: {
        fontWeight: 700,
      },
    },
  },
  MuiAvatar: {
    styleOverrides: {
      root: ({ theme }) => ({
        backgroundColor: theme.palette.mode === 'dark' ? brandColors.aqua : brandColors.navy,
        color: theme.palette.mode === 'dark' ? brandColors.ink : brandColors.aqua,
        fontWeight: 600,
        borderRadius: radius.sm,
      }),
    },
  },
  MuiDrawer: {
    styleOverrides: {
      paper: ({ theme }) => ({
        borderInlineEnd: `1px solid ${theme.palette.surface.border}`,
        backgroundColor: theme.palette.background.paper,
        backgroundImage: 'none',
      }),
    },
  },
  MuiAppBar: {
    defaultProps: {
      elevation: 0,
    },
    styleOverrides: {
      root: ({ theme }) => ({
        backgroundColor: theme.palette.background.paper,
        color: theme.palette.text.primary,
        borderBottom: `1px solid ${theme.palette.surface.border}`,
      }),
    },
  },
  MuiBottomNavigation: {
    styleOverrides: {
      root: ({ theme }) => ({
        backgroundColor: theme.palette.background.paper,
        borderTop: `1px solid ${theme.palette.surface.border}`,
      }),
    },
  },
  MuiBottomNavigationAction: {
    styleOverrides: {
      root: ({ theme }) => ({
        color: theme.palette.text.secondary,
        '&.Mui-selected': {
          color: theme.palette.primary.main,
        },
      }),
      label: {
        fontWeight: 600,
      },
    },
  },
  MuiTableContainer: {
    // Tables scroll sideways on phones; a focusable container lets keyboard users scroll them.
    defaultProps: {
      tabIndex: 0,
    },
    styleOverrides: {
      root: {
        borderRadius: 'inherit',
      },
    },
  },
  MuiTableHead: {
    styleOverrides: {
      root: ({ theme }) => ({
        '& .MuiTableCell-head': {
          fontSize: '0.75rem',
          fontWeight: 600,
          letterSpacing: theme.direction === 'rtl' ? 0 : '0.02em',
          color: theme.palette.surface.textSecondaryOnTint,
          backgroundColor: theme.palette.surface.sunken,
          borderBottomColor: theme.palette.surface.border,
          whiteSpace: 'nowrap',
        },
      }),
    },
  },
  MuiTableRow: {
    styleOverrides: {
      root: ({ theme }) => ({
        transition: 'background-color 120ms ease',
        '&.MuiTableRow-hover:hover, tbody &:hover': {
          backgroundColor: alpha(theme.palette.primary.main, 0.04),
        },
      }),
    },
  },
  MuiTableCell: {
    styleOverrides: {
      root: ({ theme }) => ({
        borderBottomColor: theme.palette.surface.border,
        fontSize: '0.875rem',
        // BRD-04: figures line up in columns.
        fontVariantNumeric: 'tabular-nums',
        // Figures sit on the right of their cell in both directions (the owner's decision,
        // 2026-12-30): in Hebrew that is where the text starts. The RTL plugin would turn MUI's
        // "right" into the left, so it is written as "left" here and flipped back to the right.
        // A left-to-right cell (a code, coordinates) stays under its header the same way.
        ...(theme.direction === 'rtl' && {
          '&.MuiTableCell-alignRight': {
            textAlign: 'left',
            flexDirection: 'row',
          },
          '&[dir="ltr"]': {
            textAlign: 'left',
          },
        }),
        // A link in a cell reads as the row's name; the line under it appears on hover or focus.
        '& a.MuiLink-root': {
          textDecorationColor: 'transparent',
          '&:hover, &:focus-visible': {
            textDecorationColor: 'currentColor',
          },
        },
        '@media print': {
          color: theme.palette.alwaysDark.main,
        },
      }),
    },
  },
  MuiSkeleton: {
    styleOverrides: {
      root: ({ theme }) => ({
        backgroundColor: alpha(theme.palette.text.primary, 0.08),
        borderRadius: radius.sm,
      }),
    },
  },
  MuiSwitch: {
    styleOverrides: {
      root: {
        padding: 8,
      },
      track: ({ theme }) => ({
        borderRadius: radius.pill,
        backgroundColor: alpha(theme.palette.text.primary, 0.25),
        opacity: 1,
      }),
      thumb: {
        boxShadow: `0 1px 2px ${alpha(brandColors.ink, 0.2)}`,
      },
      switchBase: ({ theme }) =>
        brandPrimary(theme)
          ? {
              '&.Mui-checked': {
                color: brandColors.ink,
              },
              '&.Mui-checked + .MuiSwitch-track': {
                backgroundColor: theme.palette.cta.main,
                opacity: 1,
              },
            }
          : {},
    },
  },
  MuiCheckbox: {
    styleOverrides: {
      root: ({ theme }) => ({
        color: theme.palette.text.secondary,
        '& .MuiSvgIcon-root': {
          borderRadius: 6,
        },
      }),
    },
  },
  MuiSnackbar: {
    defaultProps: {
      anchorOrigin: {
        vertical: 'bottom',
        horizontal: 'center',
      },
    },
    styleOverrides: {
      root: ({ theme }) => ({
        [theme.breakpoints.down('md')]: {
          bottom: 'calc(16px + var(--shell-bottom, 0px))',
        },
      }),
    },
  },
  MuiAlert: {
    styleOverrides: {
      root: {
        borderRadius: radius.sm,
        fontWeight: 500,
      },
      filled: ({ theme }) => ({
        boxShadow: tokenShadows(theme).lg,
      }),
    },
  },
  MuiTooltip: {
    defaultProps: {
      enterDelay: 400,
      enterNextDelay: 400,
      arrow: true,
    },
    styleOverrides: {
      tooltip: ({ theme }) => ({
        backgroundColor: theme.palette.mode === 'dark' ? navy[700] : brandColors.ink,
        borderRadius: radius.sm,
        fontSize: '0.75rem',
        fontWeight: 500,
        padding: theme.spacing(0.75, 1.25),
      }),
      arrow: ({ theme }) => ({
        color: theme.palette.mode === 'dark' ? navy[700] : brandColors.ink,
      }),
    },
  },
  MuiMenu: {
    styleOverrides: {
      root: ({ theme }) => ({
        [theme.breakpoints.down('sm')]: {
          '& > .MuiBackdrop-root.MuiBackdrop-invisible': {
            backgroundColor: alpha(brandColors.ink, 0.5),
          },
        },
      }),
      paper: ({ theme }) => ({
        borderRadius: radius.md,
        border: `1px solid ${theme.palette.surface.border}`,
        boxShadow: tokenShadows(theme).lg,
        backgroundImage: 'none',
        ...phoneMenuSheet(theme),
      }),
      list: ({ theme }) => ({
        padding: 4,
        [theme.breakpoints.down('sm')]: {
          width: '100% !important',
          padding: `${theme.spacing(1)} !important`,
        },
      }),
    },
  },
  MuiPopover: {
    styleOverrides: {
      paper: ({ theme }) => ({
        borderRadius: radius.md,
        border: `1px solid ${theme.palette.surface.border}`,
        boxShadow: tokenShadows(theme).lg,
        backgroundImage: 'none',
      }),
    },
  },
  MuiMenuItem: {
    styleOverrides: {
      root: ({ theme }) => ({
        borderRadius: radius.sm,
        margin: '2px 4px',
        minHeight: 36,
        fontSize: '0.875rem',
        [theme.breakpoints.down('sm')]: {
          minHeight: 52,
          fontSize: '1rem',
          paddingInline: theme.spacing(1.5),
          borderRadius: radius.md,
        },
        '&.Mui-selected': {
          backgroundColor: theme.palette.surface.tint,
          '&:hover': {
            backgroundColor: theme.palette.surface.tint,
          },
        },
      }),
    },
  },
  MuiAutocomplete: {
    styleOverrides: {
      paper: ({ theme }) => ({
        borderRadius: radius.md,
        border: `1px solid ${theme.palette.surface.border}`,
        boxShadow: tokenShadows(theme).lg,
      }),
      option: {
        borderRadius: radius.sm,
        margin: '2px 4px',
      },
    },
  },
  MuiDivider: {
    styleOverrides: {
      root: ({ theme }) => ({
        borderColor: theme.palette.surface.border,
      }),
    },
  },
  MuiAccordion: {
    defaultProps: {
      disableGutters: true,
      elevation: 0,
    },
    styleOverrides: {
      root: ({ theme }) => ({
        borderRadius: radius.lg,
        border: `1px solid ${theme.palette.surface.border}`,
        marginBottom: theme.spacing(1.5),
        '&::before': { display: 'none' },
        '&.Mui-expanded': { margin: `0 0 ${theme.spacing(1.5)}` },
      }),
    },
  },
  MuiSlider: {
    styleOverrides: {
      root: {
        height: 4,
      },
      thumb: ({ theme }) => ({
        width: 16,
        height: 16,
        boxShadow: `0 0 0 2px ${theme.palette.background.paper}`,
        '&:hover, &.Mui-focusVisible': {
          boxShadow: `0 0 0 6px ${alpha(theme.palette.primary.main, 0.18)}`,
        },
      }),
      rail: {
        opacity: 0.3,
      },
    },
  },
  MuiLinearProgress: {
    styleOverrides: {
      root: {
        borderRadius: radius.pill,
      },
    },
  },
};
