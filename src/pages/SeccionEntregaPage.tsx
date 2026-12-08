import React from 'react';
import { EvaluacionesAreaView } from '../components/secciones/EvaluacionesAreaView';
import { GestionMensualView } from '../components/secciones/GestionMensualView';
import { PersonalizadaView } from '../components/secciones/PersonalizadaView';
import { PlanificacionesView } from '../components/secciones/PlanificacionesView';
import { RevisionesView } from '../components/secciones/RevisionesView';
import { SeccionConfig } from '../types';

interface SeccionEntregaPageProps {
  seccion: SeccionConfig;
}

export const SeccionEntregaPage: React.FC<SeccionEntregaPageProps> = ({ seccion }) => {
  if (seccion.tipo === 'gestion') {
    return <GestionMensualView seccion={seccion} />;
  }
  if (seccion.tipo === 'planificaciones') {
    return <PlanificacionesView seccion={seccion} />;
  }
  if (seccion.tipo === 'evaluaciones') {
    return <EvaluacionesAreaView seccion={seccion} />;
  }
  if (seccion.tipo === 'revisiones') {
    return <RevisionesView seccion={seccion} />;
  }
  return <PersonalizadaView seccion={seccion} />;
};
