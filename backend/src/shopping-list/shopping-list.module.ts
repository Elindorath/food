import { Module } from '@nestjs/common'

import { DrizzleModule } from '../database/drizzle.module.ts'

import { ShoppingListController } from './shopping-list.controller.ts'
import { ShoppingListRepository } from './shopping-list.repository.ts'
import { ShoppingListService } from './shopping-list.service.ts'

@Module({
  imports: [DrizzleModule],
  controllers: [ShoppingListController],
  providers: [ShoppingListRepository, ShoppingListService],
})
export class ShoppingListModule {}
