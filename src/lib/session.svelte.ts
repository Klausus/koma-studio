// Estado de guardado del cómic abierto: lo último guardado (para saber si hay cambios), dónde se
// guardó (Ctrl+S vuelve a guardar ahí sin preguntar) y la copia local.
import type { SaveKind, Target } from './save.ts';

export class Session {
  /** JSON de lo último guardado (o del koma.json original); undefined si nunca se ha guardado. */
  saved = $state<string>();
  savedAt = $state<number>();
  target = $state.raw<Target>();
  kind = $state<SaveKind>('cbz');
  /** Hora de la última copia local, si la hay. */
  backupAt = $state<number>();

  constructor(public key: string, saved?: string) {
    this.saved = saved;
  }
}
