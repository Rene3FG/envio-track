import { PackageStatus, EventType } from '@prisma/client';
import type { SyncEventDto, SyncResult } from '@envio/shared';
import { prisma } from '../../config/prisma';

function statusRank(estado: PackageStatus): number {
  const order: PackageStatus[] = ['REGISTRADO', 'ASIGNADO', 'EN_RUTA', 'FALLIDO', 'ENTREGADO'];
  return order.indexOf(estado);
}

function estadoFromEventTipo(tipo: EventType): PackageStatus | null {
  if (tipo === 'EN_RUTA') return 'EN_RUTA';
  if (tipo === 'ENTREGADO') return 'ENTREGADO';
  if (tipo === 'INTENTO_FALLIDO') return 'FALLIDO';
  return null;
}

export class SyncService {
  private async driverEverAssigned(packageId: string, repartidorId: string): Promise<boolean> {
    const pkg = await prisma.package.findUnique({
      where: { id: packageId },
      select: { repartidorId: true },
    });
    if (!pkg) return false;
    if (pkg.repartidorId === repartidorId) return true;

    const assigned = await prisma.packageEvent.findFirst({
      where: {
        packageId,
        tipo: 'ASIGNADO',
        repartidorId,
      },
      select: { id: true },
    });
    return assigned !== null;
  }

  private async resolvePackageEstado(
    current: PackageStatus,
    tipo: EventType,
    ocurridoEn: Date,
    packageId: string,
  ): Promise<PackageStatus> {
    if (tipo === 'ENTREGADO') return 'ENTREGADO';

    const latestEntregado = await prisma.packageEvent.findFirst({
      where: { packageId, tipo: 'ENTREGADO' },
      orderBy: { ocurridoEn: 'desc' },
      select: { ocurridoEn: true },
    });

    if (latestEntregado && latestEntregado.ocurridoEn >= ocurridoEn) {
      return current === 'ENTREGADO' ? 'ENTREGADO' : current;
    }

    if (current === 'ENTREGADO') return 'ENTREGADO';

    const next = estadoFromEventTipo(tipo);
    if (!next) return current;
    return statusRank(next) >= statusRank(current) ? next : current;
  }

  async syncEvents(repartidorId: string, events: SyncEventDto[]): Promise<SyncResult[]> {
    const sorted = [...events].sort(
      (a, b) => new Date(a.ocurridoEn).getTime() - new Date(b.ocurridoEn).getTime(),
    );

    const results: SyncResult[] = [];

    for (const ev of sorted) {
      const duplicate = await prisma.packageEvent.findUnique({
        where: { clientEventId: ev.clientEventId },
        include: { package: { select: { estado: true } } },
      });

      if (duplicate) {
        results.push({
          clientEventId: ev.clientEventId,
          status: 'DUPLICATE',
          requiereRevision: duplicate.requiereRevision,
          packageEstado: duplicate.package.estado,
          reason: null,
        });
        continue;
      }

      const pkg = await prisma.package.findUnique({ where: { id: ev.packageId } });
      if (!pkg) {
        results.push({
          clientEventId: ev.clientEventId,
          status: 'REJECTED',
          requiereRevision: false,
          packageEstado: 'REGISTRADO',
          reason: 'PACKAGE_NOT_FOUND',
        });
        continue;
      }

      if (ev.tipo === 'INTENTO_FALLIDO' && (!ev.motivo || ev.motivo.trim().length === 0)) {
        results.push({
          clientEventId: ev.clientEventId,
          status: 'REJECTED',
          requiereRevision: false,
          packageEstado: pkg.estado,
          reason: 'MOTIVO_REQUIRED',
        });
        continue;
      }

      const everAssigned = await this.driverEverAssigned(ev.packageId, repartidorId);
      if (!everAssigned) {
        results.push({
          clientEventId: ev.clientEventId,
          status: 'REJECTED',
          requiereRevision: false,
          packageEstado: pkg.estado,
          reason: 'NOT_YOUR_PACKAGE',
        });
        continue;
      }

      const ocurridoEn = new Date(ev.ocurridoEn);
      let requiereRevision = false;
      if (ev.tipo === 'ENTREGADO') {
        if (pkg.estado === 'ENTREGADO') requiereRevision = true;
        if (pkg.repartidorId !== repartidorId) requiereRevision = true;
      }

      const newEstado = await this.resolvePackageEstado(pkg.estado, ev.tipo, ocurridoEn, ev.packageId);

      await prisma.$transaction(async (tx) => {
        await tx.packageEvent.create({
          data: {
            packageId: ev.packageId,
            tipo: ev.tipo,
            userId: repartidorId,
            repartidorId: null,
            motivo: ev.motivo,
            lat: ev.lat,
            lng: ev.lng,
            fotoUrl: ev.fotoUrl,
            clientEventId: ev.clientEventId,
            requiereRevision,
            ocurridoEn,
          },
        });

        await tx.package.update({
          where: { id: ev.packageId },
          data: { estado: newEstado },
        });
      });

      results.push({
        clientEventId: ev.clientEventId,
        status: 'ACCEPTED',
        requiereRevision,
        packageEstado: newEstado,
        reason: null,
      });
    }

    return results;
  }
}