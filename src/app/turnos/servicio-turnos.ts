import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { map } from 'rxjs';

export type TipoAtencion = 'obraSocial' | 'particular';
export type AccionTurno = 'siguiente' | 'rellamar' | 'finalizar' | 'marcarAusente';
export type EstadoTurno = 'enEspera' | 'llamado' | 'finalizado' | 'ausente';

export interface TurnoEnLista {
  id: number;
  codigo: string;
  estado: EstadoTurno;
  fechaCierre: string | null;
}

export interface TurnoActual {
  numero: number;
  codigo: string;
  id: number;
  cantidadLlamados: number;
}

export interface EstadoFilas {
  obraSocial: TurnoActual | null;
  particular: TurnoActual | null;
  fechaJornada: string;
  obraSocialEnEspera: number;
  particularEnEspera: number;
  turnosObraSocial: TurnoEnLista[];
  turnosParticulares: TurnoEnLista[];
  maximoLlamados: number;
  emitido: TurnoActual | null;
}

interface RespuestaTurnoActual {
  numero: number;
  codigo: string;
  id: number;
  callCount: number;
}

interface RespuestaTurnoEnLista {
  id: number;
  code: string;
  status: 'Waiting' | 'Called' | 'Completed' | 'Absent';
  fechaCierre?: string | null;
}

interface RespuestaEstadoFilas {
  obraSocial: RespuestaTurnoActual | null;
  particular: RespuestaTurnoActual | null;
  businessDate: string;
  insuredWaiting: number;
  selfPayWaiting: number;
  insuredTickets: RespuestaTurnoEnLista[];
  selfPayTickets: RespuestaTurnoEnLista[];
  maxCallCount: number;
  issued: RespuestaTurnoActual | null;
}

interface SolicitudAccionTurno {
  idTurnoActual: number | null;
}

const rutaPorTipo: Record<TipoAtencion, string> = {
  obraSocial: 'obra-social',
  particular: 'particular',
};

const rutaPorAccion: Record<AccionTurno, string> = {
  siguiente: 'siguiente',
  rellamar: 'recall',
  finalizar: 'complete',
  marcarAusente: 'absent',
};

const estadosDeApi: Record<RespuestaTurnoEnLista['status'], EstadoTurno> = {
  Waiting: 'enEspera',
  Called: 'llamado',
  Completed: 'finalizado',
  Absent: 'ausente',
};

function convertirTurnoActual(respuesta: RespuestaTurnoActual | null): TurnoActual | null {
  return respuesta && {
    numero: respuesta.numero,
    codigo: respuesta.codigo,
    id: respuesta.id,
    cantidadLlamados: respuesta.callCount,
  };
}

function convertirTurnoEnLista(turno: RespuestaTurnoEnLista): TurnoEnLista {
  return {
    id: turno.id,
    codigo: turno.code,
    estado: estadosDeApi[turno.status],
    fechaCierre: turno.fechaCierre ?? null,
  };
}

// Adapta las claves JSON existentes a los mismos nombres que usa el backend.
function convertirEstado(respuesta: RespuestaEstadoFilas): EstadoFilas {
  return {
    obraSocial: convertirTurnoActual(respuesta.obraSocial),
    particular: convertirTurnoActual(respuesta.particular),
    fechaJornada: respuesta.businessDate,
    obraSocialEnEspera: respuesta.insuredWaiting,
    particularEnEspera: respuesta.selfPayWaiting,
    turnosObraSocial: respuesta.insuredTickets.map(convertirTurnoEnLista),
    turnosParticulares: respuesta.selfPayTickets.map(convertirTurnoEnLista),
    maximoLlamados: respuesta.maxCallCount,
    emitido: convertirTurnoActual(respuesta.issued),
  };
}

@Injectable({ providedIn: 'root' })
export class ServicioTurnos {
  private readonly clienteHttp = inject(HttpClient);
  private readonly url = '/api/turnos';

  consultarEstadoAsync() {
    return this.clienteHttp.get<RespuestaEstadoFilas>(this.url).pipe(map(convertirEstado));
  }

  emitirAsync(tipo: TipoAtencion) {
    return this.clienteHttp.post<RespuestaEstadoFilas>(`${this.url}/${rutaPorTipo[tipo]}/issue`, null)
      .pipe(map(convertirEstado));
  }

  procesarAsync(tipo: TipoAtencion, accion: AccionTurno, solicitud: SolicitudAccionTurno) {
    return this.clienteHttp.post<RespuestaEstadoFilas>(
      `${this.url}/${rutaPorTipo[tipo]}/${rutaPorAccion[accion]}`, { currentTicketId: solicitud.idTurnoActual },
    ).pipe(map(convertirEstado));
  }
}
