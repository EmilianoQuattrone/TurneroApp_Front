import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { firstValueFrom, Observable, timeout } from 'rxjs';
import { AccionTurno, EstadoFilas, EstadoTurno, ServicioTurnos, TipoAtencion, TurnoActual, TurnoEnLista } from './servicio-turnos';

interface FilaVisible {
  actual: TurnoActual | null;
  cantidadEnEspera: number;
  proximos: TurnoEnLista[];
  cerrados: TurnoEnLista[];
}

const maximoProximosVisibles = 5;
const maximoCerradosVisibles = 6;

function ordenarPorCierre(primero: TurnoEnLista, segundo: TurnoEnLista): number {
  const cierrePrimero = primero.fechaCierre ? Date.parse(primero.fechaCierre) : 0;
  const cierreSegundo = segundo.fechaCierre ? Date.parse(segundo.fechaCierre) : 0;
  return cierreSegundo - cierrePrimero || segundo.id - primero.id;
}

function prepararFila(actual: TurnoActual | null, cantidadEnEspera: number, turnos: TurnoEnLista[]): FilaVisible {
  return {
    actual,
    cantidadEnEspera,
    proximos: turnos.filter(turno => turno.estado === 'enEspera').slice(0, maximoProximosVisibles),
    cerrados: turnos.filter(turno => turno.estado === 'finalizado' || turno.estado === 'ausente')
      .sort(ordenarPorCierre).slice(0, maximoCerradosVisibles),
  };
}

@Component({
  selector: 'app-panel-turnos',
  templateUrl: './panel-turnos.html',
  styleUrl: './panel-turnos.css',
})
export class PanelTurnos {
  private readonly servicioTurnos = inject(ServicioTurnos);
  private readonly formateadorFechaHora = new Intl.DateTimeFormat('es-AR', {
    dateStyle: 'full',
    timeStyle: 'short',
    hourCycle: 'h23',
    timeZone: 'America/Argentina/Buenos_Aires',
  });

  protected readonly estado = signal<EstadoFilas | null>(null);
  protected readonly filasVisibles = computed<Record<TipoAtencion, FilaVisible> | null>(() => {
    const estado = this.estado();
    return estado && {
      obraSocial: prepararFila(estado.obraSocial, estado.obraSocialEnEspera, estado.turnosObraSocial),
      particular: prepararFila(estado.particular, estado.particularEnEspera, estado.turnosParticulares),
    };
  });
  protected readonly enCurso = signal(false);
  protected readonly mensajeError = signal('');
  protected readonly codigoEmitido = signal('');
  protected readonly ahora = signal(new Date());
  protected readonly fechaHora = computed(() => {
    const partes = this.formateadorFechaHora.formatToParts(this.ahora());
    const hora = Number(partes.find(parte => parte.type === 'hour')?.value);
    const fechaConHora = partes.map(parte => parte.value).join('');
    return fechaConHora + (hora < 12 ? ' AM' : ' PM');
  });

  protected readonly etiquetasEstado: Record<EstadoTurno, string> = {
    enEspera: 'En espera',
    llamado: 'Llamado',
    finalizado: 'Finalizado',
    ausente: 'Ausente',
  };

  protected readonly cajas = [
    { tipo: 'obraSocial', titulo: 'Con obra social', nombre: 'Caja 1' },
    { tipo: 'particular', titulo: 'Particular', nombre: 'Caja 4' },
  ] as const;

  constructor() {
    void this.actualizar();
    const consultaPeriodica = setInterval(() => {
      if (!this.mensajeError()) void this.actualizar();
    }, 15000);
    const reloj = setInterval(() => this.ahora.set(new Date()), 1000);
    inject(DestroyRef).onDestroy(() => {
      clearInterval(consultaPeriodica);
      clearInterval(reloj);
    });
  }

  protected actualizar() {
    return this.ejecutar(() => this.servicioTurnos.consultarEstadoAsync(), 'No se pudo consultar la fila.');
  }

  protected emitir(tipo: TipoAtencion) {
    this.codigoEmitido.set('');
    return this.ejecutar(() => this.servicioTurnos.emitirAsync(tipo), 'No se pudo confirmar la emisión. Consultá la fila antes de volver a emitir.');
  }

  protected procesar(tipo: TipoAtencion, accion: AccionTurno) {
    const idTurnoActual = this.estado()?.[tipo]?.id ?? null;
    return this.ejecutar(() => this.servicioTurnos.procesarAsync(tipo, accion, { idTurnoActual }), 'No se pudo confirmar la operación.');
  }

  // Evita enviar otra operación hasta recibir el estado resultante de la anterior.
  private async ejecutar(solicitud: () => Observable<EstadoFilas>, aviso: string) {
    if (this.enCurso()) return;

    this.enCurso.set(true);
    this.mensajeError.set('');
    try {
      const resultado = await firstValueFrom(solicitud().pipe(timeout(8000)));
      if (resultado.fechaJornada !== this.estado()?.fechaJornada) this.codigoEmitido.set('');
      this.estado.set(resultado);
      if (resultado.emitido) this.codigoEmitido.set(resultado.emitido.codigo);
    } catch (error) {
      this.mensajeError.set(error instanceof HttpErrorResponse && error.status === 409
        ? error.error?.title ?? 'Volvé a consultar el turno antes de continuar.'
        : aviso);
    } finally {
      this.enCurso.set(false);
    }
  }
}
