import { ConflictException, Injectable } from '@nestjs/common';
import type { User } from '@prisma/client';
import type { AuthUserPayload } from '../auth/auth-user';
import { PrismaService } from '../prisma/prisma.service';
import { PatchMeDto } from './patch-me.dto';

export type MeResponse = {
  id: string;
  keycloakSub: string;
  email: string | null;
  phone: string | null;
  /** Issue #226 — nome da conta (cai pro nome do IdP enquanto não for editado). */
  name: string | null;
  photoUrl: string | null;
};

export type MyPeladaSummary = {
  id: string;
  name: string;
  photoUrl: string | null;
  defaultWeekday: number | null;
  defaultLocation: string | null;
  role: string;
};

@Injectable()
export class MeService {
  constructor(private readonly prisma: PrismaService) {}

  async getOrCreateUser(auth: AuthUserPayload): Promise<User> {
    return this.prisma.user.upsert({
      where: { keycloakSub: auth.sub },
      create: {
        keycloakSub: auth.sub,
        email: auth.email ?? null,
      },
      update: {
        ...(auth.email ? { email: auth.email } : {}),
      },
    });
  }

  async getMe(auth: AuthUserPayload): Promise<MeResponse> {
    const user = await this.getOrCreateUser(auth);
    return this.toResponse(user, auth);
  }

  async patchMe(auth: AuthUserPayload, dto: PatchMeDto): Promise<MeResponse> {
    const existing = await this.prisma.user.findUnique({
      where: { keycloakSub: auth.sub },
    });
    if (!existing) {
      await this.getOrCreateUser(auth);
    }

    if (dto.phone === undefined) {
      const user = await this.prisma.user.findUniqueOrThrow({ where: { keycloakSub: auth.sub } });
      return this.toResponse(user, auth);
    }
    // Tirar o telefone (null/vazio) continua permitido, sem checagem (achado do Codex).
    if (dto.phone === null || normalizePhone(dto.phone) === '') {
      const user = await this.prisma.user.update({
        where: { keycloakSub: auth.sub },
        data: { phone: null },
      });
      return this.toResponse(user, auth);
    }
    const phone = dto.phone;
    // Issue #235 — telefone único: checagem e gravação na mesma transação, com
    // trava pelo número (dois cadastros ao mesmo tempo não passam os dois).
    const user = await this.prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`phone:${normalizePhone(phone)}`}))`;
      await this.assertPhoneAvailable(auth, phone, tx);
      return tx.user.update({
        where: { keycloakSub: auth.sub },
        data: { phone },
      });
    });
    return this.toResponse(user, auth);
  }

  /**
   * Issue #235 — um telefone só pode estar em uma conta. Compara só os dígitos
   * ("(11) 99999-0000" = "11999990000"). Manter o próprio número sempre pode.
   */
  async assertPhoneAvailable(
    auth: AuthUserPayload,
    phone: string | null,
    db: Pick<PrismaService, '$queryRaw' | 'user'> = this.prisma,
  ): Promise<void> {
    const digits = phone == null ? '' : normalizePhone(phone);
    if (!digits) {
      return;
    }
    const me = await db.user.findUnique({ where: { keycloakSub: auth.sub } });
    if (me?.phone && normalizePhone(me.phone) === digits) {
      return;
    }
    const taken = await db.$queryRaw<Array<{ id: string }>>`
      SELECT id FROM users
      WHERE regexp_replace(coalesce(phone, ''), '[^0-9]', '', 'g') = ${digits}
        AND keycloak_sub <> ${auth.sub}
      LIMIT 1`;
    if (taken.length > 0) {
      throw new ConflictException(PHONE_TAKEN_MESSAGE);
    }
  }

  /**
   * Peladas do usuário autenticado (C1 — restaura a pelada ativa ao abrir
   * em outro aparelho/sessão em vez de depender só do sessionStorage).
   * Organizador primeiro, depois ordem de entrada.
   */
  async listMyPeladas(auth: AuthUserPayload): Promise<MyPeladaSummary[]> {
    const user = await this.getOrCreateUser(auth);
    const memberships = await this.prisma.peladaMember.findMany({
      where: { userId: user.id },
      include: { pelada: true },
      orderBy: { joinedAt: 'asc' },
    });
    return memberships
      .map((m) => ({
        id: m.pelada.id,
        name: m.pelada.name,
        photoUrl: m.pelada.photoUrl,
        defaultWeekday: m.pelada.defaultWeekday,
        defaultLocation: m.pelada.defaultLocation,
        role: m.role as string,
      }))
      .sort((a, b) => (a.role === b.role ? 0 : a.role === 'ORGANIZADOR' ? -1 : 1));
  }

  toResponse(user: User, auth?: AuthUserPayload): MeResponse {
    return {
      id: user.id,
      keycloakSub: user.keycloakSub,
      email: user.email,
      phone: user.phone,
      name: user.name ?? auth?.name ?? null,
      photoUrl: user.photoUrl ?? null,
    };
  }
}

/** Issue #235 — só os dígitos do telefone (pra comparar números iguais escritos diferente). */
export function normalizePhone(phone: string): string {
  return phone.replace(/\D/g, '');
}

export const PHONE_TAKEN_MESSAGE =
  'Este telefone já está cadastrado em outra conta. Use outro número ou entre na conta que já usa esse telefone.';
