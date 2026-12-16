import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import dayjs from 'dayjs'
import type { Complex, Expense, Invoice, Sanction, Unit } from '../types'

// La capa demo persiste en AsyncStorage y siembra datos de ejemplo: en los tests
// usamos la base en memoria real (db.ts) pero sin almacenamiento ni semilla.
vi.mock('@react-native-async-storage/async-storage', () => ({
  default: { getItem: async () => null, setItem: async () => {}, removeItem: async () => {} },
}))
vi.mock('./seed', () => ({ seedDemoData: () => ({}) }))

import * as db from './db'
import {
  addPeriods,
  buildPeriodCsv,
  generateInvoices,
  isOverdue,
  markInvoicePaid,
  summarizePeriod,
  syncDelinquency,
  unitFee,
} from './billing'

const C = 'c1'
const NOW = new Date('2026-03-15T12:00:00').getTime()

const complex: Complex = {
  id: C,
  name: 'Conjunto Demo',
  address: 'Cra 1 # 2-3',
  city: 'Bogotá',
  towers: ['T1'],
  amenities: [],
  feeBase: 300_000,
  feeDueDay: 5,
  createdBy: 'admin',
  createdAt: 0,
}

const unit = (id: string, extra: Partial<Unit> = {}): Unit => ({
  id,
  tower: 'T1',
  number: id.toUpperCase(),
  label: `T1 - ${id.toUpperCase()}`,
  ownerIds: [`owner-${id}`],
  feeStatus: 'current',
  ...extra,
})

const fine = (id: string, unitId: string, amount: number, extra: Partial<Sanction> = {}): Sanction => ({
  id,
  unitId,
  apartmentNumber: unitId.toUpperCase(),
  type: 'fine',
  title: `Multa ${id}`,
  amount,
  status: 'pending',
  issuedBy: 'admin',
  createdAt: 0,
  ...extra,
})

const invoices = () => db.list<Invoice>(db.col(C, 'invoices'))
const units = () => db.list<Unit>(db.col(C, 'units'))
const sanctions = () => db.list<Sanction>(db.col(C, 'sanctions'))
const notifications = () => db.list<{ id: string; recipientId: string }>(db.col(C, 'notifications'))
const getUnit = (id: string) => db.find<Unit>(db.col(C, 'units'), id)!

function seed({
  unitRows = [unit('101'), unit('102')],
  sanctionRows = [] as Sanction[],
  expenseRows = [] as Expense[],
  complexRow = complex as Complex | null,
} = {}) {
  db.setAll('complexes', complexRow ? [complexRow] : [])
  db.setAll(db.col(C, 'units'), unitRows)
  db.setAll(db.col(C, 'sanctions'), sanctionRows)
  db.setAll(db.col(C, 'expenses'), expenseRows)
  db.setAll(db.col(C, 'invoices'), [])
  db.setAll(db.col(C, 'notifications'), [])
}

beforeAll(async () => {
  await db.ready()
})

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(NOW)
  seed()
})

afterEach(() => {
  vi.useRealTimers()
})

describe('cuotas', () => {
  it('unitFee usa el override de la unidad, luego la cuota base, luego 0', () => {
    expect(unitFee(complex, unit('a'))).toBe(300_000)
    expect(unitFee(complex, unit('a', { feeOverride: 450_000 }))).toBe(450_000)
    expect(unitFee(complex, unit('a', { feeOverride: 0 }))).toBe(0)
    expect(unitFee(undefined, unit('a'))).toBe(0)
  })

  it('addPeriods cruza años en ambos sentidos', () => {
    expect(addPeriods('2026-12', 1)).toBe('2027-01')
    expect(addPeriods('2026-01', -1)).toBe('2025-12')
  })

  it('genera una cuota por unidad con la cuota que le aplica', () => {
    seed({ unitRows: [unit('101'), unit('102', { feeOverride: 500_000 })] })

    expect(generateInvoices(C, '2026-03')).toBe(2)

    const byUnit = Object.fromEntries(invoices().map((i) => [i.unitId, i]))
    expect(byUnit['101'].total).toBe(300_000)
    expect(byUnit['102'].total).toBe(500_000)
    expect(byUnit['101']).toMatchObject({ period: '2026-03', status: 'pending', tower: 'T1', apartmentNumber: '101' })
    expect(byUnit['101'].items).toEqual([expect.objectContaining({ kind: 'fee', amount: 300_000 })])
  })

  it('vence al final del día de vencimiento del edificio', () => {
    generateInvoices(C, '2026-03')
    expect(invoices()[0].dueDate).toBe(dayjs('2026-03-05').endOf('day').valueOf())
  })

  it('usa el día 10 si el edificio no define día de vencimiento', () => {
    seed({ complexRow: { ...complex, feeDueDay: undefined } })
    generateInvoices(C, '2026-03')
    expect(invoices()[0].dueDate).toBe(dayjs('2026-03-10').endOf('day').valueOf())
  })

  it('no duplica la cuota de un periodo ya generado', () => {
    expect(generateInvoices(C, '2026-03')).toBe(2)
    expect(generateInvoices(C, '2026-03')).toBe(0)
    expect(invoices()).toHaveLength(2)
    // Un periodo distinto sí genera nuevas
    expect(generateInvoices(C, '2026-04')).toBe(2)
    expect(invoices()).toHaveLength(4)
  })

  it('notifica a propietarios y habitantes de cada unidad', () => {
    seed({ unitRows: [unit('101', { ownerIds: ['o1', 'o2'], tenantIds: ['t1'] })] })
    generateInvoices(C, '2026-03')
    expect(notifications().map((n) => n.recipientId).sort()).toEqual(['o1', 'o2', 't1'])
  })
})

describe('multas en la cuota', () => {
  it('suma las multas pendientes de la unidad y las marca como facturadas', () => {
    seed({
      sanctionRows: [
        fine('f1', '101', 50_000),
        fine('f2', '101', 20_000),
        fine('f3', '102', 99_000, { status: 'paid' }), // ya pagada
        fine('f4', '102', 77_000, { invoiceId: 'otra' }), // ya facturada
        { ...fine('w1', '101', 0), type: 'warning' as Sanction['type'], amount: undefined, status: undefined },
      ],
    })

    generateInvoices(C, '2026-03')

    const inv101 = invoices().find((i) => i.unitId === '101')!
    const inv102 = invoices().find((i) => i.unitId === '102')!
    expect(inv101.total).toBe(300_000 + 50_000 + 20_000)
    expect(inv101.items.filter((i) => i.kind === 'sanction').map((i) => i.sanctionId)).toEqual(['f1', 'f2'])
    expect(inv102.total).toBe(300_000)

    const s = Object.fromEntries(sanctions().map((x) => [x.id, x]))
    expect(s.f1.invoiceId).toBe(inv101.id)
    expect(s.f2.invoiceId).toBe(inv101.id)
    expect(s.f4.invoiceId).toBe('otra')
    expect(s.w1.invoiceId).toBeUndefined()
  })

  it('una multa facturada no se vuelve a cobrar en el periodo siguiente', () => {
    seed({ sanctionRows: [fine('f1', '101', 50_000)] })
    generateInvoices(C, '2026-03')
    generateInvoices(C, '2026-04')
    const april = invoices().find((i) => i.unitId === '101' && i.period === '2026-04')!
    expect(april.total).toBe(300_000)
  })

  it('pagar la cuota deja pagadas sus multas', () => {
    seed({ sanctionRows: [fine('f1', '101', 50_000)] })
    generateInvoices(C, '2026-03')
    const inv = invoices().find((i) => i.unitId === '101')!

    markInvoicePaid(C, inv, 'transfer')

    const paid = db.find<Invoice>(db.col(C, 'invoices'), inv.id)!
    expect(paid).toMatchObject({ status: 'paid', paymentMethod: 'transfer', paidAt: NOW })
    expect(sanctions()[0].status).toBe('paid')
  })
})

describe('mora', () => {
  it('isOverdue solo aplica a cuotas pendientes con vencimiento pasado', () => {
    const base = { status: 'pending', dueDate: NOW - 1 } as Invoice
    expect(isOverdue(base)).toBe(true)
    expect(isOverdue({ ...base, dueDate: NOW + 1 })).toBe(false)
    expect(isOverdue({ ...base, status: 'paid' })).toBe(false)
  })

  it('una cuota del periodo actual aún no vencida no genera mora', () => {
    vi.setSystemTime(new Date('2026-03-01T08:00:00'))
    generateInvoices(C, '2026-03')
    expect(units().every((u) => u.feeStatus === 'current')).toBe(true)
  })

  it('marca morosa la unidad con cuotas vencidas y describe la más antigua', () => {
    generateInvoices(C, '2026-01')
    generateInvoices(C, '2026-02')
    // Ya es 15 de marzo: enero y febrero vencieron sin pagar
    const u = getUnit('101')
    expect(u.feeStatus).toBe('delinquent')
    expect(u.feePeriod).toBe('2026-01')
    expect(u.feeNotes).toBe('2 cuotas vencidas sin pagar')
  })

  it('usa singular con una sola cuota vencida', () => {
    generateInvoices(C, '2026-02')
    expect(getUnit('101').feeNotes).toBe('1 cuota vencida sin pagar')
  })

  it('la mora se limpia al pagar todas las cuotas vencidas', () => {
    generateInvoices(C, '2026-01')
    generateInvoices(C, '2026-02')
    const mine = invoices().filter((i) => i.unitId === '101')

    markInvoicePaid(C, mine[0], 'cash')
    expect(getUnit('101')).toMatchObject({
      feeStatus: 'delinquent',
      feePeriod: '2026-02',
      feeNotes: '1 cuota vencida sin pagar',
    })

    markInvoicePaid(C, mine[1], 'cash')
    const u = getUnit('101')
    expect(u.feeStatus).toBe('current')
    expect(u.feePeriod).toBeUndefined()
    expect(u.feeNotes).toBeUndefined()
    // La otra unidad sigue morosa
    expect(getUnit('102').feeStatus).toBe('delinquent')
  })

  it('una unidad marcada morosa a mano sin cuotas vencidas vuelve a estar al día', () => {
    seed({ unitRows: [unit('101', { feeStatus: 'delinquent', feeNotes: 'manual' })] })
    syncDelinquency(C)
    expect(getUnit('101')).toMatchObject({ feeStatus: 'current', feeNotes: undefined })
  })
})

describe('resumen del periodo y gastos', () => {
  const expense = (id: string, category: Expense['category'], amount: number, date: string): Expense => ({
    id,
    category,
    provider: `Proveedor ${id}`,
    amount,
    date: new Date(date).getTime(),
    createdAt: 0,
  })

  it('calcula facturado, recaudado, % de recaudo, gastos por categoría y saldo', () => {
    seed({
      unitRows: [unit('101'), unit('102'), unit('103')],
      expenseRows: [
        expense('e1', 'security', 400_000, '2026-02-03T10:00:00'),
        expense('e2', 'cleaning', 150_000, '2026-02-20T10:00:00'),
        expense('e3', 'security', 100_000, '2026-02-28T10:00:00'),
        expense('e4', 'utilities', 999_000, '2026-03-01T10:00:00'), // otro periodo
      ],
    })
    generateInvoices(C, '2026-02')
    markInvoicePaid(C, invoices()[0], 'transfer')

    const s = summarizePeriod(C, '2026-02')
    expect(s).toMatchObject({
      period: '2026-02',
      invoiced: 900_000,
      collected: 300_000,
      collectionRate: 33,
      invoiceCount: 3,
      paidCount: 1,
      overdueCount: 2,
      expenses: 650_000,
      balance: 300_000 - 650_000,
    })
    expect(s.expensesByCategory).toEqual([
      { category: 'security', amount: 500_000 },
      { category: 'cleaning', amount: 150_000 },
    ])
  })

  it('un periodo vacío no divide por cero', () => {
    const s = summarizePeriod(C, '2025-01')
    expect(s).toMatchObject({ invoiced: 0, collected: 0, collectionRate: 0, expenses: 0, balance: 0 })
    expect(s.expensesByCategory).toEqual([])
  })
})

describe('exportación CSV', () => {
  it('incluye cuotas, multas y gastos (negativos) separados por punto y coma', () => {
    seed({
      unitRows: [unit('101')],
      sanctionRows: [fine('f1', '101', 50_000, { title: 'Ruido; "fiesta"' })],
      expenseRows: [
        {
          id: 'e1',
          category: 'maintenance',
          provider: 'Ascensores SAS',
          amount: 200_000,
          date: new Date('2026-03-10T10:00:00').getTime(),
          createdAt: 0,
        },
      ],
    })
    generateInvoices(C, '2026-03')

    const lines = buildPeriodCsv(C, '2026-03').split('\n')
    expect(lines[0]).toBe('Tipo;Fecha;Concepto;Unidad / Proveedor;Detalle;Valor;Estado')
    expect(lines).toHaveLength(4)
    expect(lines[1]).toMatch(/^Ingreso;2026-03-05;Cuota administración;T1 101;.*;300000;Vencida$/)
    // Celda con ; y comillas queda escapada
    expect(lines[2]).toBe('Ingreso;2026-03-05;Multa;T1 101;"Ruido; ""fiesta""";50000;Vencida')
    expect(lines[3]).toBe('Gasto;2026-03-10;maintenance;Ascensores SAS;;-200000;Pagado')
  })
})
