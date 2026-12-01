import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Patch,
  Post,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { CurrentUser } from '../auth/current-user.decorator';
import type { AuthUserPayload } from '../auth/auth-user';
import { AccountDeletionService } from './account-deletion.service';
import { ChangePasswordDto } from './change-password.dto';
import { MeProfileService } from './me-profile.service';
import { PatchMeDto } from './patch-me.dto';
import { MeService } from './me.service';

@Controller()
export class MeController {
  constructor(
    private readonly meService: MeService,
    private readonly profile: MeProfileService,
    private readonly accountDeletion: AccountDeletionService,
  ) {}

  @Get('me')
  @UseGuards(JwtAuthGuard)
  getMe(@CurrentUser() user: AuthUserPayload) {
    return this.meService.getMe(user);
  }

  @Get('me/peladas')
  @UseGuards(JwtAuthGuard)
  listMyPeladas(@CurrentUser() user: AuthUserPayload) {
    return this.meService.listMyPeladas(user);
  }

  @Patch('me')
  @UseGuards(JwtAuthGuard)
  async patchMe(@CurrentUser() user: AuthUserPayload, @Body() body: PatchMeDto) {
    // Issue #235 — o telefone é gravado (com a trava do número) ANTES do nome:
    // se o número for de outra conta, nada muda — nem o nome (achado do Codex:
    // dois pedidos ao mesmo tempo passavam a checagem e o nome já tinha sido salvo).
    if (body.name !== undefined) {
      this.profile.normalizeName(body.name); // nome inválido: 400 antes de gravar o telefone
    }
    const me = await this.meService.patchMe(user, body);
    // Issue #226 — nome vai pro Keycloak e pros jogadores vinculados.
    if (body.name !== undefined) {
      await this.profile.updateName(user, body.name);
      return this.meService.getMe(user);
    }
    return me;
  }

  /** Issue #226 — foto da conta (multipart, campo `photo`). */
  @Post('me/photo')
  @UseGuards(JwtAuthGuard)
  @UseInterceptors(
    FileInterceptor('photo', { storage: memoryStorage(), limits: { fileSize: 5 * 1024 * 1024 } }),
  )
  updatePhoto(
    @CurrentUser() user: AuthUserPayload,
    @UploadedFile() photo: Express.Multer.File | undefined,
  ) {
    return this.profile.updatePhoto(user, photo);
  }

  /** Issue #226 — trocar senha (confere a atual antes). */
  @Post('me/password')
  @HttpCode(HttpStatus.NO_CONTENT)
  @UseGuards(JwtAuthGuard)
  changePassword(@CurrentUser() user: AuthUserPayload, @Body() body: ChangePasswordDto) {
    return this.profile.changePassword(user, body);
  }

  /**
   * Issue #280 — exclui a conta (banco + Keycloak). Peladas de que a pessoa é
   * dona passam para outro membro; sem ninguém, são apagadas.
   */
  @Delete('me')
  @HttpCode(HttpStatus.NO_CONTENT)
  @UseGuards(JwtAuthGuard)
  async deleteMe(@CurrentUser() user: AuthUserPayload): Promise<void> {
    await this.accountDeletion.deleteAccount(user);
  }
}
