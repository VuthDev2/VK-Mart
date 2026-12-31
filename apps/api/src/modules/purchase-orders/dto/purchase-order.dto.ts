import { Type } from 'class-transformer';
import { ArrayMinSize, IsArray, IsInt, IsOptional, IsString, MaxLength, Min, ValidateNested } from 'class-validator';

export class PurchaseOrderItemDto {
  @IsInt()
  productId: number;

  @IsInt()
  @Min(1)
  qty: number;

  @IsInt()
  @Min(0)
  cost: number;

  @IsOptional()
  @IsString()
  @MaxLength(60)
  batchNo?: string;

  @IsOptional()
  @IsString()
  expiryDate?: string;
}

export class CreatePurchaseOrderDto {
  @IsInt()
  supplierId: number;

  @IsOptional()
  @IsString()
  dueDate?: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  invoiceNo?: string;

  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => PurchaseOrderItemDto)
  items: PurchaseOrderItemDto[];
}

export class ReceiveItemDto {
  @IsInt()
  itemId: number;

  @IsInt()
  @Min(0)
  qtyReceived: number;

  @IsOptional()
  @IsString()
  @MaxLength(60)
  batchNo?: string;

  @IsOptional()
  @IsString()
  expiryDate?: string;
}

export class ReceivePurchaseOrderDto {
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ReceiveItemDto)
  items?: ReceiveItemDto[];
}
