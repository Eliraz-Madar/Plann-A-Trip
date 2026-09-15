import { useEffect, useMemo, useRef, useState } from 'react';
import { calculateTotalDistance, calculateMinimumDays } from '../services/routeService';

const initialNotification = {
  open: false,
  message: '',
  originalDays: 0,
  adjustedDays: 0,
  totalDistance: 0,
  originalWasSingleDay: false,
};

/**
 * Derives an "effective" formData that enforces the minimum number of days a
 * cycling trip needs (based on the shared calculateMinimumDays), and tracks a
 * dismissible notification describing that adjustment.
 *
 * This is the single source of truth for the day-adjustment calculation --
 * it is NOT re-derived in handleSubmit/handleSaveTrip, which avoids the
 * previous race where the same adjustment was computed (and could disagree)
 * in three separate places.
 */
export default function useDayAdjustment(route, formData) {
  const [notification, setNotification] = useState(initialNotification);
  const notifiedRouteRef = useRef(null);

  const totalDistance = useMemo(
    () => (route.length > 0 ? calculateTotalDistance(route) : 0),
    [route]
  );

  const minDaysNeeded = useMemo(
    () => (route.length > 0
      ? calculateMinimumDays(totalDistance, formData.tripType, formData.maxDistancePerDay)
      : 1),
    [route, totalDistance, formData.tripType, formData.maxDistancePerDay]
  );

  const needsAdjustment = minDaysNeeded > formData.numberOfDays;

  const adjustedFormData = useMemo(
    () => (needsAdjustment
      ? { ...formData, numberOfDays: minDaysNeeded, isMultiDay: minDaysNeeded > 1 }
      : formData),
    [needsAdjustment, formData, minDaysNeeded]
  );

  useEffect(() => {
    if (route.length === 0 || !needsAdjustment) return;
    // Only notify once per newly-planned route, so editing an unrelated field
    // doesn't re-open a notification the user already dismissed.
    if (notifiedRouteRef.current === route) return;

    notifiedRouteRef.current = route;
    const originalDays = formData.numberOfDays;

    setNotification({
      open: true,
      message: `Trip duration adjusted from ${originalDays} day${originalDays > 1 ? 's' : ''} to ${minDaysNeeded} days`,
      originalDays,
      adjustedDays: minDaysNeeded,
      totalDistance: Math.round(totalDistance * 10) / 10,
      originalWasSingleDay: !formData.isMultiDay,
    });
  }, [route, needsAdjustment, minDaysNeeded, totalDistance, formData.numberOfDays, formData.isMultiDay]);

  const dismissNotification = () => setNotification(prev => ({ ...prev, open: false }));

  return { adjustedFormData, notification, dismissNotification };
}
