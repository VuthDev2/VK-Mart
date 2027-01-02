import * as fs from 'node:fs';
import type { Response } from 'express';
import { BadRequestException, Body, Controller, Get, Param, Patch, Post, Put, Request, Res, UploadedFile, UseGuards, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { SettingsService, isAllowedLogoImage } from './settings.service';
import { UpdateSettingsDto } from './dto/update-settings.dto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';

@Controller('settings')
export class SettingsController {
  constructor(private svc: SettingsService) {}

  @Get()
  @UseGuards(JwtAuthGuard)
  get() {
    return this.svc.get();
  }

  @Put()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('OWNER')
  updatePut(@Body() body: UpdateSettingsDto, @Request() req: any) {
    return this.svc.update(body as any, req.user?.id ?? null);
  }

  @Patch()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('OWNER')
  updatePatch(@Body() body: UpdateSettingsDto, @Request() req: any) {
    return this.svc.update(body as any, req.user?.id ?? null);
  }

  @Post('test-print')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('OWNER')
  testPrint(@Body() body: { paperWidth?: string; mode?: string }, @Request() req: any) {
    return this.svc.testPrint(body, req.user?.id ?? null);
  }

  @Post('logo')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('OWNER')
  @UseInterceptors(FileInterceptor('image', {
    limits: { fileSize: 2 * 1024 * 1024, files: 1 },
    fileFilter: (_req, file, cb) =>
      cb(
        isAllowedLogoImage(file.mimetype) ? null : new BadRequestException('Logo must be a JPG, PNG or WebP file.'),
        isAllowedLogoImage(file.mimetype),
      ),
  }))
  uploadLogo(@UploadedFile() file: any, @Request() req: any) {
    return this.svc.uploadLogo(file, req.user?.id ?? null);
  }

  @Get('history')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('OWNER')
  history() {
    return this.svc.history();
  }

  @Get('backups')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('OWNER')
  listBackups() {
    return this.svc.listBackups();
  }

  @Post('backups')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('OWNER')
  createBackup(@Request() req: any) {
    return this.svc.createBackup(req.user?.id ?? null);
  }

  @Get('backups/:filename/download')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('OWNER')
  downloadBackup(@Param('filename') filename: string, @Res() res: Response) {
    const filePath = this.svc.getBackupFilePath(filename);
    res.setHeader('Content-Type', 'application/sql; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    fs.createReadStream(filePath).pipe(res);
  }
}
