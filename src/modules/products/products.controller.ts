import { Controller, Get, Param, Query } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { ProductsService } from './products.service';
import { QueryProductsDto } from './dto/query-products.dto';

@ApiTags('Products')
@Controller('products')
export class ProductsController {
  constructor(private readonly productsService: ProductsService) { }

  @Get()
  @ApiOperation({
    summary: 'Get list of products with filtering, search and pagination',
  })
  @ApiResponse({ status: 200, description: 'List of products' })
  async findAll(@Query() query: QueryProductsDto) {
    return this.productsService.findAll(query);
  }

  @Get('categories')
  @ApiOperation({ summary: 'Get list of distinct product categories' })
  async getCategories() {
    return this.productsService.getCategories();
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get product detail by ID' })
  async findOne(@Param('id') id: string) {
    return this.productsService.findById(id);
  }

  @Get(':id/history')
  @ApiOperation({
    summary: 'Get time-series snapshots history of a specific product',
  })
  async getHistory(
    @Param('id') id: string,
    @Query('limit') limit?: number,
  ) {
    return this.productsService.getProductHistory(id, limit ? Number(limit) : 50);
  }
}
