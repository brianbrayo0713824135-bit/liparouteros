function classify(device, catalogue) {
  if (
    !device?.manufacturer ||
    !device.model ||
    !device.hardware_revision ||
    !device.cpu_arch ||
    !device.openwrt_target
  ) {
    return {
      matched: false,
      reason: 'Exact manufacturer, model, hardware revision, CPU architecture and OpenWrt target are required.',
    };
  }

  const match = (catalogue.devices || []).find((entry) =>
    entry.manufacturer.toLowerCase() === device.manufacturer.toLowerCase() &&
    entry.model.toLowerCase() === device.model.toLowerCase() &&
    entry.hardware_revision === device.hardware_revision &&
    entry.cpu_arch === device.cpu_arch &&
    entry.openwrt_target === device.openwrt_target
  );
  if (!match) {
    return { matched: false, reason: 'No exact catalogue match for this manufacturer/model/revision/architecture/target.' };
  }
  if (match.verification_status !== 'verified') {
    return { matched: false, reason: `Device is ${match.verification_status}, not verified. Firmware cannot be selected.` };
  }
  return { matched: true, device: match };
}

module.exports = { classify };
