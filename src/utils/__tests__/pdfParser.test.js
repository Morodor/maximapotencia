import { describe, it, expect } from 'vitest';
import * as XLSX from 'xlsx';
import { parseTrainingPlanText } from '../pdfPlanParser';
import { parseExcelOrCsvPlan } from '../excelPlanParser';
import { DEFAULT_EXERCISES_DATA } from '../../data/defaultExercises';

const ALL_CATALOG_NAMES = Object.values(DEFAULT_EXERCISES_DATA)
  .flatMap(list => list.map(e => e.name));

describe('Parser de Planes PDF Tabulares (Plan de Peaking 6 Semanas)', () => {
  it('parsea filas __TABLEROW__ de múltiples semanas sin descartar filas que empiezan con Lunes/Miércoles/Viernes', () => {
    const sample = [
      'PLAN DE PEAKING — 6 SEMANAS (CAMPEONATO NACIONAL 2027)',
      'Resumen Metodológico y Reglas',
      '● Transferencia directa a vóleibol',
      'Calendario Completo (18 Sesiones de Pesas)',
      '● Semana 1 (Ene 4–8, 2027): Base específica',
      '---PAGE---',
      'SEMANA 1 (4 al 8 de enero de 2027) — Base y Volumen Controlado',
      '__TABLEROW__|Lunes PM (Media-Alta)|1|Snatch desde tacos (sobre rodilla) · 4 × 3 · 72% 1RM Snatch · >1.35 m/s · Cero rebote lumbar',
      '__TABLEROW__|Lunes PM (Media-Alta)|2|Push Jerk / Jerk Drive (desde rack) · 4 × 3 · 75% 1RM Envión · >1.10 m/s',
      '__TABLEROW__|Miércoles PM (Media-Baja)|2|Power Clean desde tacos · 3 × 3 · 72% 1RM Clin · >1.20 m/s',
      '__TABLEROW__|Viernes AM (Día Fuerte)|2|Power Clean + Push Jerk · 4 × (2 + 1) · 78% 1RM Clin · >1.15 m/s',
      '---PAGE---',
      'SEMANA 4 (25 al 29 de enero de 2027) — Pico Neural (Peaking Controlado)',
      '__TABLEROW__|Miércoles PM (Media-Baja)|4|Overcoming Isometrics (punto contacto clin) · 3 rondas × (3 × 5 s) · Máx. intención vs. rack',
      '__TABLEROW__|Viernes AM (Día Fuerte)|1|Overcoming Isometrics Sentadilla 90° · 3 rondas × (3 × 4 s) · Máx. intención vs. rack',
      '---PAGE---',
      'SEMANA 5 (1 al 5 de febrero de 2027) — Descarga / Asimilación (~50% Volumen)',
      '__TABLEROW__|Lunes PM (Descarga)|1|Snatch desde tacos · 3 × 2 · 70% 1RM Snatch · Rápido y técnico'
    ].join('\n');

    const res = parseTrainingPlanText(sample, ALL_CATALOG_NAMES);
    expect(res.mesocycles.length).toBe(3);

    const sem1 = res.mesocycles[0];
    expect(sem1.name).toContain('SEMANA 1');
    expect(sem1.weeks).toBe(1);
    expect(sem1.items.length).toBe(4);
    expect(sem1.items[0].day).toBe('Lunes PM');
    expect(sem1.items[0].exercise).toBe('Arranque desde Bloques (Block Snatch)');
    expect(sem1.items[0].sets).toBe(4);
    expect(sem1.items[0].reps).toBe('3');
    expect(sem1.items[0].pct1rm).toBe(72);
    expect(sem1.items[0].vbtTarget).toBe('>1.35 m/s');

    const pcPj = sem1.items.find(it => it.day === 'Viernes AM');
    expect(pcPj.exercise).toBe('Cargada de Potencia + Push Jerk (Power Clean + Push Jerk)');
    expect(pcPj.sets).toBe(4);
    expect(pcPj.reps).toBe('(2 + 1)');

    const sem4 = res.mesocycles[1];
    expect(sem4.items.length).toBe(2);
    expect(sem4.items[0].exercise).toBe('Tirón Isométrico en Medio Muslo (IMTP)');
    expect(sem4.items[0].sets).toBe(3);
    expect(sem4.items[0].reps).toBe('3 × 5 s');
    expect(sem4.items[1].exercise).toBe('Sentadilla Isométrica Máxima contra Rack 90° (Overcoming Isometric Squat)');
  });

  it('también parsea texto pegado directamente desde una tabla de Word o PDF', () => {
    const pasted = [
      'SEMANA 1 (4 al 8 de enero de 2027) — Base',
      'Lunes PM (Media-Alta) 1 Snatch desde tacos (sobre rodilla) 4 × 3 72% 1RM Snatch >1.35 m/s',
      'Miércoles PM (Media-Baja) 2 Power Clean desde tacos 3 × 3 72% 1RM Clin >1.20 m/s'
    ].join('\n');

    const res = parseTrainingPlanText(pasted, ALL_CATALOG_NAMES);
    expect(res.mesocycles.length).toBe(1);
    expect(res.mesocycles[0].items.length).toBe(2);
    expect(res.mesocycles[0].items[0].day).toBe('Lunes PM');
    expect(res.mesocycles[0].items[1].day).toBe('Miércoles PM');
  });
});

describe('Parser de Plantilla Excel v3 (Esquema MD, Progresión, RPE, Descanso)', () => {
  it('detecta Esquema=Progresion con porcentajes separados por coma y Esquema=MD', async () => {
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet([
      {
        Mesociclo: 'Semana 1 — Base',
        Semana: 1,
        Dia_Sesion: 'Lunes PM',
        Fecha: '2027-01-04',
        Esquema: 'Progresion',
        Ejercicio: 'Sentadilla con Pausa (Pause Squat)',
        Series: 4,
        Reps: '5,4,3,3',
        Pct_1RM: '65,72,78,82',
        RPE: '8',
        VBT: '0.60-0.75 m/s',
        Descanso_Seg: 180,
        Notas: 'Pausa 1 s'
      },
      {
        Mesociclo: 'Semana 1 — Base',
        Semana: 1,
        Dia_Sesion: 'Viernes AM',
        Fecha: '2027-01-08',
        Esquema: 'MD',
        Ejercicio: 'Cargada de Potencia (Power Clean)',
        Series: 1,
        Reps: 'MD',
        Pct_1RM: '100',
        VBT: '>1.20 m/s',
        Descanso_Seg: 180,
        Notas: 'Máximo diario técnico'
      }
    ]);
    XLSX.utils.book_append_sheet(wb, ws, 'Planificacion');
    const buf = XLSX.write(wb, { type: 'array', bookType: 'xlsx' });
    const fakeFile = { name: 'Plan_v3.xlsx', arrayBuffer: async () => buf };

    const res = await parseExcelOrCsvPlan(fakeFile, ALL_CATALOG_NAMES);
    expect(res.mesocycles.length).toBe(1);
    const [progItem, mdItem] = res.mesocycles[0].items;
    expect(progItem.setScheme).toBe('progression');
    expect(progItem.setDetails.length).toBe(4);
    expect(progItem.setDetails[0]).toMatchObject({ reps: '5', mode: 'pct', value: '65' });
    expect(progItem.setDetails[3]).toMatchObject({ reps: '3', mode: 'pct', value: '82' });
    expect(progItem.restSeconds).toBe(180);
    expect(progItem.notes).toContain('RPE 8');
    expect(progItem.notes).toContain('Descanso 180s');

    expect(mdItem.setScheme).toBe('daily_max');
    expect(mdItem.date).toBe('2027-01-08');
  });
});
