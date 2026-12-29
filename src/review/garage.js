// Garage: every vehicle model, for reviewing them.

import { startShowroom } from './showroom.js';
import { vehicles, vehicleTemplate } from '../models/vehicles.js';

startShowroom({
  title: 'Garage',
  storageKey: 'rd3d-garage-review',
  vehicleTools: true,
  entries: (data) => vehicles.map((e) => ({
    ...e,
    entry: e,
    variants: e.variants.map(({ label }, i) => ({ label, frame: data.objectType(e.id).frame + (e.frames ? 0 : i) })),
  })),
  build(data, { entry }, variant) {
    const template = vehicleTemplate(entry, variant);
    const model = template.instance();
    return { root: model.root, model, facts: `${template.triangles} triangles` };
  },
});
