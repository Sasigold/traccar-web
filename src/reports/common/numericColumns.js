// BRD-04: the report columns that hold figures. They line up on the right of the cell in both
// directions: the theme keeps MUI's "right" on the right in RTL (MuiTableCell in components.js).
export const NUMERIC_COLUMNS = new Set([
  'distance',
  'averageSpeed',
  'maxSpeed',
  'duration',
  'spentFuel',
  'startOdometer',
  'endOdometer',
  'engineHours',
  'odometer',
  'startHours',
  'endHours',
  // REP-14: the summary's own figures.
  'activeDays',
  'fuelPer100',
  'idlePercent',
  // Times are figures too, and read best lined up.
  'startTime',
  'endTime',
]);

export const alignOf = (key) => (NUMERIC_COLUMNS.has(key) ? 'right' : undefined);
