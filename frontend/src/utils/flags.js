export function getReadingFlags(reading) {
  if (!reading) return [];

  const flags = [];

  const systolic = Number(reading.systolic);
  const diastolic = Number(reading.diastolic);
  const hasSystolic = Number.isFinite(systolic);
  const hasDiastolic = Number.isFinite(diastolic);

  // High BP: systolic >= 140 or diastolic >= 90
  if ((hasSystolic && systolic >= 140) || (hasDiastolic && diastolic >= 90)) {
    flags.push({ key: 'high-bp', label: 'High BP' });
  }

  // Low BP: below 90/60 (systolic < 90 or diastolic < 60)
  if ((hasSystolic && systolic < 90) || (hasDiastolic && diastolic < 60)) {
    flags.push({ key: 'low-bp', label: 'Low BP' });
  }

  const heartRate = Number(reading.heart_rate);
  if (Number.isFinite(heartRate)) {
    // Fast pulse: above 100
    if (heartRate > 100) {
      flags.push({ key: 'fast-pulse', label: 'Fast pulse' });
    }
    // Slow pulse: below 50
    if (heartRate < 50) {
      flags.push({ key: 'slow-pulse', label: 'Slow pulse' });
    }
  }

  if (reading.glucose_mg_dl !== undefined && reading.glucose_mg_dl !== null && reading.glucose_mg_dl !== '') {
    const glucose = Number(reading.glucose_mg_dl);
    if (Number.isFinite(glucose)) {
      // High glucose: above 180
      if (glucose > 180) {
        flags.push({ key: 'high-glucose', label: 'High glucose' });
      }
      // Low glucose: below 70
      if (glucose < 70) {
        flags.push({ key: 'low-glucose', label: 'Low glucose' });
      }
    }
  }

  return flags;
}
