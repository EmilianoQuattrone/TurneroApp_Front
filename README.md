# TurneroApp · Frontend

Panel web en Angular para el mostrador de una farmacia. Muestra la fecha y hora de Buenos Aires y consume los turnos guardados por la API de TurneroApp.

## Ejecutar en local

1. Configurá y arrancá el [backend](https://github.com/EmilianoQuattrone/TurneroApp_Back/tree/Test) en `http://127.0.0.1:5080`. Confirmá que [el chequeo de salud](http://127.0.0.1:5080/health) devuelva `Healthy`.
2. Desde la raíz del frontend, con Node.js 24 y npm, ejecutá:

   ```powershell
   npm ci
   npm start
   ```

3. Abrí [el panel de caja](http://127.0.0.1:4200). El proxy de desarrollo reenvía `/api/` al backend local. Si cambiás el puerto de la API, actualizá `proxy.conf.json` y reiniciá Angular.

Para generar la compilación de producción, ejecutá `npm run build`.

## Usar el panel

- **Emitir turno** agrega un turno a Obra social o Particular. Con la caja libre, la API llama al primero en espera y aparecen las acciones de atención. Si la caja está ocupada, el nuevo turno espera.
- **Llamar** vuelve a llamar al turno actual. El máximo es **tres llamados en total**. Al llegar al tercero, el turno queda ausente y la caja llama al próximo si lo hay.
- **Marcar ausente** y **Finalizar** cierran el turno con el estado elegido. **Siguiente turno** marca como ausente al turno actual si todavía sigue llamado. Las tres acciones hacen avanzar la caja cuando hay alguien en espera.
- Cada caja muestra hasta **5 próximos turnos**. El contador incluye a todos los que esperan y el próximo entra en la lista cuando se libera un lugar.
- **Finalizados y ausentes** muestra hasta **6 cierres recientes por caja**, del más nuevo al más antiguo. Los registros anteriores siguen en la base hasta que corresponda limpiarlos.

## Recorrido de prueba

1. Con la Caja 1 libre y sin espera, emití dos turnos de Obra social. El primero debe aparecer directamente como **Turno actual** y el segundo como **En espera**.
2. Pulsá **Llamar** dos veces sobre el primero. En el segundo clic se alcanza el tercer llamado total: el turno queda **Ausente** y el segundo pasa a la caja.
3. Emití un turno Particular con la Caja 4 libre y verificá que aparezca como activo en su propia caja. Pulsá **Finalizar** y comprobá que quede en el historial.
4. Recargá el navegador o reiniciá la API. Los turnos de la jornada se vuelven a consultar desde la base.
