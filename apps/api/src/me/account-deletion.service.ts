import { Injectable, Logger } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import type { AuthUserPayload } from '../auth/auth-user';
import { PrismaService } from '../prisma/prisma.service';
import { KeycloakAdminClient } from '../register/keycloak-admin.client';
import { PhotoStorageService } from '../storage/photo-storage.service';

/** O que aconteceu com cada pelada de que a pessoa era dona. */
export type OwnedPeladaOutcome =
  | { peladaId: string; action: 'transferred'; newOwnerUserId: string }
  | { peladaId: string; action: 'deleted' };

type MemberCandidate = { userId: string; role: string; joinedAt: Date };

/**
 * Issue #280 — escolhe quem herda a pelada: outro organizador primeiro, senão
 * outro membro; o mais antigo na pelada ganha. `null` = ninguém (apaga a pelada).
 */
export function pickSuccessor(members: MemberCandidate[], leavingUserId: string): string | null {
  const others = members
    .filter((m) => m.userId !== leavingUserId)
    .sort((a, b) => {
      const ra = a.role === 'ORGANIZADOR' ? 0 : 1;
      const rb = b.role === 'ORGANIZADOR' ? 0 : 1;
      return ra - rb || a.joinedAt.getTime() - b.joinedAt.getTime();
    });
  return others[0]?.userId ?? null;
}

/**
 * Issue #280 — "Excluir minha conta" (exigência da Google Play e da App Store).
 *
 * Tudo no banco roda numa transação, e a conta só é apagada no Keycloak no fim
 * dela: se o Keycloak recusar, a transação volta e nada se perde.
 */
@Injectable()
export class AccountDeletionService {
  private readonly logger = new Logger(AccountDeletionService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly keycloak: KeycloakAdminClient,
    private readonly photos: PhotoStorageService,
  ) {}

  async deleteAccount(auth: AuthUserPayload): Promise<OwnedPeladaOutcome[]> {
    let deletedUserId: string | null = null;
    const outcomes = await this.prisma.$transaction(
      async (tx) => {
        const user = await tx.user.findUnique({ where: { keycloakSub: auth.sub } });
        const result: OwnedPeladaOutcome[] = [];
        if (user) {
          deletedUserId = user.id;
          result.push(...(await this.handOverOwnedPeladas(tx, user.id)));
          if (user.photoUrl) {
            // A foto da conta era replicada nos jogadores vinculados: sai junto.
            await tx.player.updateMany({
              where: { userId: user.id, photoUrl: user.photoUrl },
              data: { photoUrl: null },
            });
          }
          await tx.peladaInvite.updateMany({
            where: { usedByUserId: user.id },
            data: { usedByUserId: null },
          });
          // Vínculos (PeladaMember) caem em cascata; jogadores ficam sem userId.
          await tx.user.delete({ where: { id: user.id } });
        }
        await this.keycloak.deleteUser(auth.sub);
        return result;
      },
      { timeout: 20_000 },
    );
    if (deletedUserId) {
      await this.photos.deleteUserPhotos(deletedUserId).catch((err: unknown) => {
        this.logger.warn(`Fotos da conta ${deletedUserId} não apagadas: ${String(err)}`);
      });
    }
    return outcomes;
  }

  private async handOverOwnedPeladas(
    tx: Prisma.TransactionClient,
    userId: string,
  ): Promise<OwnedPeladaOutcome[]> {
    const owned = await tx.pelada.findMany({
      where: { ownerId: userId },
      select: { id: true, members: { select: { userId: true, role: true, joinedAt: true } } },
    });
    const outcomes: OwnedPeladaOutcome[] = [];
    for (const pelada of owned) {
      const successor = pickSuccessor(pelada.members, userId);
      if (successor) {
        await tx.pelada.update({ where: { id: pelada.id }, data: { ownerId: successor } });
        await tx.peladaMember.update({
          where: { peladaId_userId: { peladaId: pelada.id, userId: successor } },
          data: { role: 'ORGANIZADOR' },
        });
        outcomes.push({ peladaId: pelada.id, action: 'transferred', newOwnerUserId: successor });
      } else {
        await tx.pelada.delete({ where: { id: pelada.id } });
        outcomes.push({ peladaId: pelada.id, action: 'deleted' });
      }
    }
    return outcomes;
  }
}
