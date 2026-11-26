import { createTheme, responsiveFontSizes } from '@mui/material/styles';
import { palette, fonts, radii, shadows as shadowTokens, transitions } from './tokens';

// "Outdoor journal" theme: forest green / sunset orange on sand,
// serif headings (Fraunces), Inter for everything else.

const headingStyle = {
  fontFamily: fonts.heading,
  letterSpacing: '-0.015em',
};

const base = createTheme({
  palette: {
    primary: { ...palette.forest, contrastText: '#FFFFFF' },
    // White on #E07A3F is ~3:1, which fails WCAG AA for button text, so the
    // orange uses dark ink text instead (~6:1).
    secondary: { ...palette.sunset, contrastText: palette.ink },
    success: { main: '#4C8C4A' },
    warning: { main: '#D9A441' },
    error: { main: '#C2483D' },
    info: { main: '#3D7A9E' },
    background: { default: palette.sand, paper: palette.paper },
    text: { primary: palette.ink, secondary: palette.inkMuted },
    divider: 'rgba(31, 42, 38, 0.12)',
    // Make MUI pick white vs dark text on success/warning/error/info only
    // when it meets AA (default threshold is 3).
    contrastThreshold: 4.5,
  },
  typography: {
    fontFamily: fonts.body,
    h1: { ...headingStyle, fontWeight: 700 },
    h2: { ...headingStyle, fontWeight: 700 },
    h3: { ...headingStyle, fontWeight: 600 },
    h4: { ...headingStyle, fontWeight: 600 },
    button: { textTransform: 'none', fontWeight: 600 },
  },
  shape: { borderRadius: radii.base },
});

// Only the low elevation levels are softened; higher levels (menus,
// dialogs) keep MUI's defaults.
const shadows = [...base.shadows];
shadows[1] = shadowTokens.soft;
shadows[2] = shadowTokens.soft;
shadows[3] = '0 3px 10px rgba(31, 42, 38, 0.07), 0 12px 32px rgba(31, 42, 38, 0.08)';
shadows[4] = shadowTokens.raised;

const theme = createTheme(base, {
  shadows,
  components: {
    MuiButton: {
      defaultProps: { disableElevation: true },
      styleOverrides: {
        root: { padding: '10px 20px' },
        contained: { borderRadius: radii.pill },
      },
    },
    MuiCard: {
      styleOverrides: {
        root: {
          borderRadius: radii.card,
          boxShadow: shadowTokens.soft,
          overflow: 'hidden',
          transition: `transform ${transitions.hover}, box-shadow ${transitions.hover}`,
          '&:hover': {
            transform: 'translateY(-4px)',
            boxShadow: shadowTokens.raised,
          },
          '@media (prefers-reduced-motion: reduce)': {
            transition: `box-shadow ${transitions.hover}`,
            '&:hover': { transform: 'none' },
          },
        },
      },
    },
    MuiAppBar: {
      defaultProps: { elevation: 0, color: 'inherit' },
      styleOverrides: {
        root: {
          backgroundColor: base.palette.background.paper,
          color: base.palette.text.primary,
          borderBottom: `1px solid ${base.palette.divider}`,
        },
      },
    },
    MuiTextField: {
      defaultProps: { variant: 'outlined' },
    },
    MuiOutlinedInput: {
      styleOverrides: {
        root: { borderRadius: radii.field },
      },
    },
    MuiChip: {
      styleOverrides: {
        root: { borderRadius: radii.pill, fontWeight: 500 },
      },
    },
  },
});

export default responsiveFontSizes(theme);
