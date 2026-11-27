import { provideHttpClient } from '@angular/common/http';
import { bootstrapApplication } from '@angular/platform-browser';
import { PanelTurnos } from './app/turnos/panel-turnos';

bootstrapApplication(PanelTurnos, { providers: [provideHttpClient()] })
  .catch((error: unknown) => console.error(error));
