import { Type } from 'class-transformer';
import { ArrayMinSize, IsArray, IsInt, IsOptional, Min, ValidateNested } from 'class-validator';

export class PurchaseOrderItemDto {
  @IsInt()
  productId: number;

  @IsInt()
  @Min(1)
  qty: number;

  @IsInt()
  @Min(0)
  cost: number;
}

export class CreatePurchaseOrderDto {
  @IsInt()
  supplierId: number;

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
}

export class ReceivePurchaseOrderDto {
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ReceiveItemDto)
  items?: ReceiveItemDto[];
}
