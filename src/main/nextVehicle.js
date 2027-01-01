// The next or previous vehicle in the list's order (wrapping), or the first one.
export const nextVehicle = (devices, selectedId, step) => {
  if (!devices.length) return null;
  const index = devices.findIndex((device) => device.id === selectedId);
  if (index < 0) return devices[step > 0 ? 0 : devices.length - 1].id;
  return devices[(index + step + devices.length) % devices.length].id;
};
