import { Controller, Get, Post, Put, Delete, Body, Param, ParseIntPipe, Query, UseGuards, UploadedFile, UseInterceptors, BadRequestException, Request } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ProductsService, MAX_PRODUCT_IMAGE_BYTES, isAllowedProductImage } from './products.service';
import { BulkProductsDto, CreateProductDto, ImportProductsDto, UpdateProductDto } from './dto/product.dto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';

@Controller('products')
@UseGuards(JwtAuthGuard)
export class ProductsController {
  constructor(private svc: ProductsService) {}
  @Get() findAll(@Query() q: any) { return this.svc.findAll(q); }
  @Get('page') findPage(@Query() q: any) { return this.svc.findPage(q); }
  @Get('low-stock') lowStock() { return this.svc.lowStock(); }
  @Get('barcode/:bc') byBarcode(@Param('bc') bc: string) { return this.svc.findByBarcode(bc); }
  @Get(':id/units') listUnits(@Param('id', ParseIntPipe) id: number) { return this.svc.listUnits(id); }
  @Post(':id/units') @UseGuards(RolesGuard) @Roles('MANAGER', 'OWNER') addUnit(@Param('id', ParseIntPipe) id: number, @Body() body: any) { return this.svc.addUnit(id, body); }
  @Delete('units/:unitId') @UseGuards(RolesGuard) @Roles('MANAGER', 'OWNER') removeUnit(@Param('unitId', ParseIntPipe) unitId: number) { return this.svc.removeUnit(unitId); }
  @Get(':id') findOne(@Param('id', ParseIntPipe) id: number) { return this.svc.findOne(id); }
  @Post() @UseGuards(RolesGuard) @Roles('MANAGER', 'OWNER') create(@Body() body: CreateProductDto, @Request() req: any) { return this.svc.create(body, req.user?.id ?? null); }
  @Put(':id') @UseGuards(RolesGuard) @Roles('MANAGER', 'OWNER') update(@Param('id', ParseIntPipe) id: number, @Body() body: UpdateProductDto, @Request() req: any) { return this.svc.update(id, body, req.user?.id ?? null); }
  @Delete(':id') @UseGuards(RolesGuard) @Roles('MANAGER', 'OWNER') deactivate(@Param('id', ParseIntPipe) id: number, @Request() req: any) { return this.svc.deactivate(id, req.user?.id ?? null); }
  @Post('import') @UseGuards(RolesGuard) @Roles('MANAGER', 'OWNER') importCsv(@Body() body: ImportProductsDto) { return this.svc.importCsv(body.rows); }
  @Post('bulk') @UseGuards(RolesGuard) @Roles('MANAGER', 'OWNER') bulk(@Body() body: BulkProductsDto, @Request() req: any) { return this.svc.bulkAction(body, req.user?.id ?? null); }
  @Post(':id/image')
  @UseGuards(RolesGuard) @Roles('MANAGER', 'OWNER')
  @UseInterceptors(FileInterceptor('image', {
    limits: { fileSize: MAX_PRODUCT_IMAGE_BYTES, files: 1 },
    fileFilter: (_req, file, cb) => cb(isAllowedProductImage(file.mimetype) ? null : new BadRequestException('Image must be a JPG, PNG or WebP file.'), isAllowedProductImage(file.mimetype)),
  }))
  uploadImage(@Param('id', ParseIntPipe) id: number, @UploadedFile() file: any, @Request() req: any) { return this.svc.uploadImage(id, file, req.user?.id ?? null); }
}
