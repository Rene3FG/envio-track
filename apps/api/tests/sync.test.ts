import request from 'supertest';
import { createApp } from '../src/app';
import { prisma } from '../src/config/prisma';
import jwt from 'jsonwebtoken';
import { env } from '../src/config/env';

jest.mock('../src/config/prisma', () => {
  const mockClient = {
    package: {
      findUnique: jest.fn(),
      update: jest.fn(),
    },
    packageEvent: {
      findUnique: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
    },
    $transaction: jest.fn(),
  };

  mockClient.$transaction.mockImplementation(async (callback: (tx: typeof mockClient) => unknown) =>
    callback(mockClient),
  );

  return { prisma: mockClient };
});

describe('POST /api/sync', () => {
  const app = createApp();
  const repToken = jwt.sign(
    { id: 'rep-1', email: 'rep@envio.test', rol: 'REPARTIDOR' },
    env.JWT_SECRET,
    { expiresIn: '15m' },
  );

  const baseEvent = {
    clientEventId: '11111111-1111-1111-1111-111111111111',
    packageId: '22222222-2222-2222-2222-222222222222',
    tipo: 'ENTREGADO' as const,
    ocurridoEn: '2026-10-30T15:00:00.000Z',
    lat: 17.06,
    lng: -96.72,
    motivo: null,
    fotoUrl: '/uploads/x.jpg',
  };

  beforeEach(() => {
    jest.clearAllMocks();
    (prisma.$transaction as jest.Mock).mockImplementation(
      async (callback: (tx: typeof prisma) => unknown) => callback(prisma),
    );
  });

  it('responde 403 si ADMIN intenta sincronizar', async () => {
    const adminToken = jwt.sign(
      { id: 'admin', email: 'a@t.com', rol: 'ADMIN' },
      env.JWT_SECRET,
      { expiresIn: '15m' },
    );
    await request(app)
      .post('/api/sync')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ events: [baseEvent] })
      .expect(403);
  });

  it('marca DUPLICATE si clientEventId ya existe', async () => {
    (prisma.packageEvent.findUnique as jest.Mock).mockResolvedValue({
      requiereRevision: false,
      package: { estado: 'ENTREGADO' },
    });

    const res = await request(app)
      .post('/api/sync')
      .set('Authorization', `Bearer ${repToken}`)
      .send({ events: [baseEvent] })
      .expect(200);

    expect(res.body.results[0]).toMatchObject({
      status: 'DUPLICATE',
      clientEventId: baseEvent.clientEventId,
    });
  });

  it('acepta ENTREGADO cuando el chofer tuvo el paquete asignado', async () => {
    (prisma.packageEvent.findUnique as jest.Mock).mockResolvedValue(null);
    (prisma.package.findUnique as jest.Mock).mockResolvedValue({
      id: '22222222-2222-2222-2222-222222222222',
      estado: 'EN_RUTA',
      repartidorId: 'rep-1',
    });
    (prisma.packageEvent.findFirst as jest.Mock).mockResolvedValue({ id: 'evt-asig' });
    (prisma.packageEvent.create as jest.Mock).mockResolvedValue({});
    (prisma.package.update as jest.Mock).mockResolvedValue({});

    const res = await request(app)
      .post('/api/sync')
      .set('Authorization', `Bearer ${repToken}`)
      .send({ events: [baseEvent] })
      .expect(200);

    expect(res.body.results[0]).toMatchObject({
      status: 'ACCEPTED',
      packageEstado: 'ENTREGADO',
    });
    expect(prisma.packageEvent.create).toHaveBeenCalled();
  });

  it('rechaza paquete que nunca perteneció al chofer', async () => {
    (prisma.packageEvent.findUnique as jest.Mock).mockResolvedValue(null);
    (prisma.package.findUnique as jest.Mock)
      .mockResolvedValueOnce({
        id: '22222222-2222-2222-2222-222222222222',
        estado: 'ASIGNADO',
        repartidorId: 'other',
      })
      .mockResolvedValueOnce({
        repartidorId: 'other',
      });
    (prisma.packageEvent.findFirst as jest.Mock).mockResolvedValue(null);

    const res = await request(app)
      .post('/api/sync')
      .set('Authorization', `Bearer ${repToken}`)
      .send({ events: [baseEvent] })
      .expect(200);

    expect(res.body.results[0]).toMatchObject({
      status: 'REJECTED',
      reason: 'NOT_YOUR_PACKAGE',
    });
  });
});