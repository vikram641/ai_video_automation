import React from 'react';
import {ObjectMeta, ObjectProps} from '../../kit';
import {LocalModel} from '../../kit/LocalModel';
export const meta: ObjectMeta = {name: 'orbital_satellite', kind: 'hero', description: 'Orbital satellite with blue solar cell arrays, gold instrument bus and antenna; not a crewed space station'};
export default function OrbitalSatellite({t}: ObjectProps) {
  return <group position={[0, 1.5, 0]} rotation={[0, 0.25 + t * 0.12, 0]}><LocalModel file="orbital_satellite.glb" size={3.6} clip="AntennaSweep" time={t}/></group>;
}
