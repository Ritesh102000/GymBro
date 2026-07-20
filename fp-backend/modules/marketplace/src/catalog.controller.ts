import { Controller, Get, Param, Query } from '@nestjs/common';
import { Public } from '@common/decorators/auth.decorators';
import { CatalogService } from './catalog.service';
import { CatalogQueryDto } from './dto/marketplace.dto';

@Public()
@Controller('catalog/trainers')
export class CatalogController {
  constructor(private readonly catalog: CatalogService) {}
  @Get() list(@Query() query: CatalogQueryDto): Promise<object> {
    return this.catalog.list(query);
  }
  @Get(':id') detail(@Param('id') id: string): Promise<object> {
    return this.catalog.detail(id);
  }
}
