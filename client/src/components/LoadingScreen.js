import React from 'react';
import { Box, CircularProgress } from '@mui/material';

const LoadingScreen = ({ label = 'Loading' }) => (
  <Box
    role="status"
    aria-label={label}
    sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '50vh' }}
  >
    <CircularProgress />
  </Box>
);

export default LoadingScreen;
